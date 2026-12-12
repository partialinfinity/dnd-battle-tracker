// The app's Worker: static assets, plus the sharing relay (ADR 0001). One
// Durable Object per Battle ID forwards the Dungeon Master's Shared Battle to
// its Players and stores nothing about it.

import { Server, routePartykitRequest } from 'partyserver';
import type { Connection, ConnectionContext, WSMessage } from 'partyserver';
import { isBattleId, verifySecret } from '../src/sharing/battleId';
import {
  LIMITS,
  RELAY_PREFIX,
  RELAY_PROTOCOL,
  SECRET_PROTOCOL_PREFIX,
} from '../src/sharing/protocol';
import type { RelayToDungeonMasterMessage, RelayToPlayerMessage } from '../src/sharing/protocol';

export type Env = {
  ASSETS: Fetcher;
  BATTLES: DurableObjectNamespace<BattleRelay>;
  CONNECT_LIMITER?: RateLimit;
};

// The Worker tells the Durable Object who connected. A client can't set it:
// the Worker always overwrites it.
const ROLE_HEADER = 'x-battle-role';
type Role = 'dungeon-master' | 'player';

type DungeonMasterState = { windowStart: number; messages: number };

const send = (
  connection: Connection,
  message: RelayToDungeonMasterMessage | RelayToPlayerMessage,
) => connection.send(JSON.stringify(message));

function messageBytes(message: WSMessage): number {
  if (typeof message === 'string') return new TextEncoder().encode(message).byteLength;
  return message.byteLength;
}

export class BattleRelay extends Server<Env> {
  static options = { hibernate: true };

  getConnectionTags(_: Connection, { request }: ConnectionContext): string[] {
    const role: Role =
      request.headers.get(ROLE_HEADER) === 'dungeon-master' ? 'dungeon-master' : 'player';
    return [role];
  }

  // Answer with the relay's subprotocol, which every client offers: a browser
  // drops a WebSocket whose server picks none of the ones it offered.
  async fetch(request: Request): Promise<Response> {
    const response = await super.fetch(request);
    if (response.status !== 101 || !response.webSocket) return response;
    const offered = request.headers.get('Sec-WebSocket-Protocol') ?? '';
    if (!offered.split(',').some((protocol) => protocol.trim() === RELAY_PROTOCOL)) return response;
    return new Response(null, {
      status: 101,
      webSocket: response.webSocket,
      headers: { 'Sec-WebSocket-Protocol': RELAY_PROTOCOL },
    });
  }

  onConnect(connection: Connection): void {
    if ([...this.ctx.getWebSockets()].length > LIMITS.maxConnections) {
      connection.close(1013, 'Too many connections');
      return;
    }

    if (connection.tags.includes('dungeon-master')) {
      for (const other of this.getConnections('dungeon-master')) {
        if (other.id === connection.id) continue;
        send(other, { type: 'moved' });
        other.close(4001, 'Moved to another tab');
      }
      connection.setState({ windowStart: 0, messages: 0 } satisfies DungeonMasterState);
      // Players already waiting need the Battle as it is now.
      if (this.hasPlayers()) send(connection, { type: 'snapshot-request' });
      return;
    }

    const dungeonMaster = this.dungeonMaster();
    if (dungeonMaster) send(dungeonMaster, { type: 'snapshot-request' });
    else send(connection, { type: 'dungeon-master-away' });
  }

  onMessage(connection: Connection, message: WSMessage): void {
    if (!connection.tags.includes('dungeon-master')) {
      connection.close(1008, 'Players send nothing');
      return;
    }

    if (messageBytes(message) > LIMITS.maxMessageBytes) {
      connection.close(1009, 'Message too big');
      return;
    }

    const now = Date.now();
    const state = connection.state as DungeonMasterState | null;
    const inWindow = state && now - state.windowStart < 1000;
    const rate = inWindow
      ? { windowStart: state.windowStart, messages: state.messages + 1 }
      : { windowStart: now, messages: 1 };
    if (rate.messages > LIMITS.maxMessagesPerSecond) {
      connection.close(1008, 'Too many messages');
      return;
    }
    connection.setState(rate);

    for (const player of this.getConnections('player')) player.send(message);
  }

  async onClose(connection: Connection): Promise<void> {
    if (connection.tags.includes('dungeon-master') && !this.dungeonMaster(connection.id)) {
      for (const player of this.getConnections('player')) {
        send(player, { type: 'dungeon-master-away' });
      }
    }
    // PartyServer writes the Battle ID to storage: leave nothing behind.
    if (!this.hasOpenConnections(connection.id)) await this.ctx.storage.deleteAll();
  }

  onError(connection: Connection): void {
    connection.close(1011, 'Error');
  }

  private dungeonMaster(except?: string): Connection | undefined {
    for (const dungeonMaster of this.getConnections('dungeon-master')) {
      if (dungeonMaster.id !== except) return dungeonMaster;
    }
    return undefined;
  }

  private hasPlayers(): boolean {
    return !this.getConnections('player')[Symbol.iterator]().next().done;
  }

  private hasOpenConnections(except: string): boolean {
    for (const connection of this.getConnections()) {
      if (connection.id !== except) return true;
    }
    return false;
  }
}

function secretFrom(request: Request): string | null {
  const offered = request.headers.get('Sec-WebSocket-Protocol') ?? '';
  const secretProtocol = offered
    .split(',')
    .map((protocol) => protocol.trim())
    .find((protocol) => protocol.startsWith(SECRET_PROTOCOL_PREFIX));
  return secretProtocol ? secretProtocol.slice(SECRET_PROTOCOL_PREFIX.length) : null;
}

const refuse = (status: number, reason: string) => new Response(reason, { status });

// Everything a connection must pass before a Durable Object wakes. The secret
// is never logged.
async function beforeConnect(request: Request, battleId: string, env: Env) {
  if (!isBattleId(battleId)) return refuse(400, 'Not a Battle ID');

  const origin = request.headers.get('Origin');
  if (!origin || new URL(origin).host !== new URL(request.url).host) {
    return refuse(403, 'Wrong origin');
  }

  if (env.CONNECT_LIMITER) {
    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const { success } = await env.CONNECT_LIMITER.limit({ key: `${ip}:${battleId}` });
    if (!success) return refuse(429, 'Too many connections');
  }

  const secret = secretFrom(request);
  let role: Role = 'player';
  if (secret !== null) {
    if (!(await verifySecret(secret, battleId))) return refuse(403, 'Wrong secret');
    role = 'dungeon-master';
  }

  const forwarded = new Request(request);
  forwarded.headers.set(ROLE_HEADER, role);
  return forwarded;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const relayed = await routePartykitRequest(request, env, {
      prefix: RELAY_PREFIX,
      onBeforeConnect: (req, { name }) => beforeConnect(req, name, env),
      // The relay answers only WebSockets.
      onBeforeRequest: () => refuse(426, 'Upgrade to a WebSocket'),
    });
    if (relayed) return relayed;
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
