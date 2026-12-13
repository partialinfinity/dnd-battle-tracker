// The app's Worker: static assets, plus the sharing relay (ADRs 0001 and
// 0003). One Durable Object per Battle ID forwards the Dungeon Master's sealed
// messages to its Players. It can't read them, and stores nothing about them.

import { Server, routePartykitRequest } from 'partyserver';
import type { Connection, ConnectionContext, WSMessage } from 'partyserver';
import { isBattleId, verifyProof } from '../src/sharing/battleId';
import {
  LIMITS,
  PROOF_PROTOCOL_PREFIX,
  RELAY_PREFIX,
  RELAY_PROTOCOL,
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

const refuse = (status: number, reason: string) => new Response(reason, { status });

function offeredProtocols(request: Request): string[] {
  const offered = request.headers.get('Sec-WebSocket-Protocol') ?? '';
  return offered.split(',').map((protocol) => protocol.trim());
}

const send = (
  connection: Connection,
  message: RelayToDungeonMasterMessage | RelayToPlayerMessage,
) => connection.send(JSON.stringify(message));

export class BattleRelay extends Server<Env> {
  static options = { hibernate: true };

  getConnectionTags(_: Connection, { request }: ConnectionContext): string[] {
    const role: Role =
      request.headers.get(ROLE_HEADER) === 'dungeon-master' ? 'dungeon-master' : 'player';
    return [role];
  }

  // Answer with the relay's subprotocol, which every client offers: a browser
  // drops a WebSocket whose server picks none of the ones it offered.
  // Refuse a connection past the cap before accepting it.
  async fetch(request: Request): Promise<Response> {
    if (this.ctx.getWebSockets().length >= LIMITS.maxConnections) {
      return refuse(503, 'Too many connections');
    }
    const response = await super.fetch(request);
    if (response.status !== 101 || !response.webSocket) return response;
    if (!offeredProtocols(request).includes(RELAY_PROTOCOL)) return response;
    return new Response(null, {
      status: 101,
      webSocket: response.webSocket,
      headers: { 'Sec-WebSocket-Protocol': RELAY_PROTOCOL },
    });
  }

  onConnect(connection: Connection): void {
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

    // Only sealed bytes: a Battle in plaintext never passes through.
    if (typeof message === 'string') {
      connection.close(1003, 'Sealed messages only');
      return;
    }

    if (message.byteLength > LIMITS.maxMessageBytes) {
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

function proofFrom(request: Request): string | null {
  const proofProtocol = offeredProtocols(request).find((protocol) =>
    protocol.startsWith(PROOF_PROTOCOL_PREFIX),
  );
  return proofProtocol ? proofProtocol.slice(PROOF_PROTOCOL_PREFIX.length) : null;
}

function sameHost(origin: string | null, url: string): boolean {
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(url).host;
  } catch {
    // A malformed Origin, such as the null Origin.
    return false;
  }
}

// Everything a connection must pass before a Durable Object wakes. The proof
// is never logged. It lets its holder publish, but not read or forge a Battle.
async function beforeConnect(request: Request, battleId: string, env: Env) {
  if (!isBattleId(battleId)) return refuse(400, 'Not a Battle ID');

  if (!sameHost(request.headers.get('Origin'), request.url)) return refuse(403, 'Wrong origin');

  if (env.CONNECT_LIMITER) {
    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const { success } = await env.CONNECT_LIMITER.limit({ key: `${ip}:${battleId}` });
    if (!success) return refuse(429, 'Too many connections');
  }

  const proof = proofFrom(request);
  let role: Role = 'player';
  if (proof !== null) {
    if (!(await verifyProof(proof, battleId))) return refuse(403, 'Wrong proof');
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
