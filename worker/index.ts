// The app's Worker: static assets, plus the sharing relay (ADRs 0001, 0003
// and 0004). One Durable Object per Battle ID forwards the Dungeon Master's
// sealed messages to its Players, and each Player's to the Dungeon Master
// alone. It can't read them, and stores nothing about them.

import { Server, routePartykitRequest } from 'partyserver';
import type { Connection, ConnectionContext, WSMessage } from 'partyserver';
import { isBattleId, verifyProof } from '../src/sharing/battleId';
import { addressKey, isLoopback } from './addressKey';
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
  ADDRESS_LIMITER?: RateLimit;
};

// The Worker tells the Durable Object who connected. A client can't set it:
// the Worker always overwrites it.
const ROLE_HEADER = 'x-battle-role';
type Role = 'dungeon-master' | 'player';
const roleOf = (request: Request): Role =>
  request.headers.get(ROLE_HEADER) === 'dungeon-master' ? 'dungeon-master' : 'player';
// The same goes for where a connection comes from: a hash of its address
// (an IPv6 address's /64), so the Durable Object never holds the address.
const ADDRESS_HASH_HEADER = 'x-battle-address-hash';
const addressHashOf = (request: Request) => request.headers.get(ADDRESS_HASH_HEADER) ?? '';
const addressTag = (addressHash: string) => `address:${addressHash}`;

// Each connection's sending rate, in its state so it survives hibernation.
type RateState = { windowStart: number; messages: number };

/** Counts a message against the connection's rate: false once it goes over. */
function withinRate(connection: Connection): boolean {
  const now = Date.now();
  const state = connection.state as RateState | null;
  const inWindow = state && now - state.windowStart < 1000;
  const rate = inWindow
    ? { windowStart: state.windowStart, messages: state.messages + 1 }
    : { windowStart: now, messages: 1 };
  if (rate.messages > LIMITS.maxMessagesPerSecond) return false;
  connection.setState(rate);
  return true;
}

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
    const role = roleOf(request);
    if (role === 'dungeon-master') return [role];
    return [role, addressTag(addressHashOf(request))];
  }

  // Answer with the relay's subprotocol, which every client offers: a browser
  // drops a WebSocket whose server picks none of the ones it offered.
  // Refuse a Player past the caps before accepting them. The Dungeon Master
  // is never refused, so Players holding every slot can't lock them out.
  async fetch(request: Request): Promise<Response> {
    if (roleOf(request) === 'player') {
      const refusal = this.refusePlayer(addressHashOf(request), 0);
      if (refusal) return refusal;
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
      // Players already waiting need the Battle as it is now.
      if (this.hasPlayers()) send(connection, { type: 'snapshot-request' });
      return;
    }

    // Counted again now it is accepted, for connects that were let in together.
    const addressHash = connection.tags.find((tag) => tag.startsWith('address:'));
    if (this.refusePlayer(addressHash?.slice('address:'.length) ?? '', 1)) {
      connection.close(1013, 'Too many connections');
      return;
    }

    const dungeonMaster = this.dungeonMaster();
    if (dungeonMaster) send(dungeonMaster, { type: 'snapshot-request' });
    else send(connection, { type: 'dungeon-master-away' });
  }

  // Text frames come from the relay only. Each side sends sealed bytes: a
  // Battle, a hello or an intent in plaintext never passes through.
  onMessage(connection: Connection, message: WSMessage): void {
    const fromDungeonMaster = connection.tags.includes('dungeon-master');
    if (typeof message === 'string') {
      connection.close(1003, 'Sealed messages only');
      return;
    }

    const maxBytes = fromDungeonMaster ? LIMITS.maxMessageBytes : LIMITS.maxPlayerMessageBytes;
    if (message.byteLength > maxBytes) {
      connection.close(1009, 'Message too big');
      return;
    }

    if (!withinRate(connection)) {
      connection.close(1008, 'Too many messages');
      return;
    }

    if (fromDungeonMaster) {
      for (const player of this.getConnections('player')) player.send(message);
      return;
    }

    // A Player's frame goes to the Dungeon Master alone, and nowhere if they
    // are away: nothing queues.
    const dungeonMaster = this.dungeonMaster();
    if (dungeonMaster) dungeonMaster.send(message);
    else send(connection, { type: 'dungeon-master-away' });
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

  /** A refusal once Players are at a cap, not counting the `accepted` just let in. */
  private refusePlayer(addressHash: string, accepted: 0 | 1): Response | undefined {
    const players = this.ctx.getWebSockets('player').length - accepted;
    if (players >= LIMITS.maxPlayerConnections) {
      return refuse(503, 'Too many connections');
    }
    const fromAddress = this.ctx.getWebSockets(addressTag(addressHash)).length - accepted;
    if (fromAddress >= LIMITS.maxPlayerConnectionsPerAddress) {
      return refuse(429, 'Too many connections from this address');
    }
    return undefined;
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

  const proof = proofFrom(request);
  let role: Role = 'player';
  if (proof !== null) {
    if (!(await verifyProof(proof, battleId))) return refuse(403, 'Wrong proof');
    role = 'dungeon-master';
  }

  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  // Across every Battle ID, so a new Battle ID doesn't mean a fresh allowance.
  // The Dungeon Master's connects count apart, so Players' can't use theirs
  // up. Anyone can make a proof for a Battle ID of their own, so they count.
  // Loopback is left out: every browser in the e2e suite shares it.
  if (env.ADDRESS_LIMITER && !isLoopback(ip)) {
    const { success } = await env.ADDRESS_LIMITER.limit({ key: `${role}:${addressKey(ip)}` });
    if (!success) return refuse(429, 'Too many connections');
  }
  if (env.CONNECT_LIMITER) {
    const { success } = await env.CONNECT_LIMITER.limit({ key: `${role}:${ip}:${battleId}` });
    if (!success) return refuse(429, 'Too many connections');
  }

  // PartyServer takes a connection's id, and so its first tag, from `_pk`.
  // Tags decide a connection's role, so the client never chooses it: without
  // `_pk`, PartyServer makes an id of its own.
  const url = new URL(request.url);
  url.searchParams.delete('_pk');
  const forwarded = new Request(url, request);
  forwarded.headers.set(ROLE_HEADER, role);
  forwarded.headers.set(ADDRESS_HASH_HEADER, await hashAddress(addressKey(ip), battleId));
  return forwarded;
}

// Salted with the Battle ID, so the same address hashes differently in each
// Battle. Truncated: it only has to tell the addresses at one Battle apart.
async function hashAddress(ip: string, battleId: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${battleId}:${ip}`);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest.subarray(0, 12), (byte) => byte.toString(16).padStart(2, '0')).join('');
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
