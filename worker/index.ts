// The app's Worker: static assets, plus the sharing relay (ADRs 0001, 0003
// and 0004). One Durable Object per Battle ID forwards the Dungeon Master's
// sealed messages to its Players, and each Player's to the Dungeon Master
// alone. It can't read them, and stores nothing about them: it is a plain
// Durable Object on the hibernation WebSocket API, and never touches storage
// (ADR 0010). The clients use PartySocket.

import { DurableObject } from 'cloudflare:workers';
import { isBattleId, verifyProof } from '../src/sharing/battleId';
import { addressKey, isLoopback } from './addressKey';
import {
  LIMITS,
  PROOF_PROTOCOL_PREFIX,
  RELAY_PARTY,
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

// Each connection's own id and sending rate, in its attachment so they
// survive hibernation. The relay makes the id: the client has no say in it.
type Attachment = { id: string; windowStart: number; messages: number };
const attachmentOf = (ws: WebSocket) => ws.deserializeAttachment() as Attachment;
const idOf = (ws: WebSocket) => attachmentOf(ws).id;

/** Counts a message against the connection's rate: false once it goes over. */
function withinRate(ws: WebSocket): boolean {
  const now = Date.now();
  const state = attachmentOf(ws);
  const inWindow = now - state.windowStart < 1000;
  const rate = inWindow
    ? { ...state, messages: state.messages + 1 }
    : { ...state, windowStart: now, messages: 1 };
  if (rate.messages > LIMITS.maxMessagesPerSecond) return false;
  ws.serializeAttachment(rate);
  return true;
}

const refuse = (status: number, reason: string) => new Response(reason, { status });

function offeredProtocols(request: Request): string[] {
  const offered = request.headers.get('Sec-WebSocket-Protocol') ?? '';
  return offered.split(',').map((protocol) => protocol.trim());
}

const send = (ws: WebSocket, message: RelayToDungeonMasterMessage | RelayToPlayerMessage) =>
  ws.send(JSON.stringify(message));

// 1005, 1006 and 1015 mean no Close frame came: there is no handshake to finish.
const isReservedCloseCode = (code: number) => code === 1005 || code === 1006 || code === 1015;

/** Finishes the close handshake the peer started, if there is one to finish. */
function closeQuietly(ws: WebSocket, code: number, reason: string) {
  if (isReservedCloseCode(code)) return;
  try {
    ws.close(code, reason);
  } catch {
    // Already closed.
  }
}

export class BattleRelay extends DurableObject<Env> {
  // Answer with the relay's subprotocol, which every client offers: a browser
  // drops a WebSocket whose server picks none of the ones it offered.
  // Refuse a Player past the caps before accepting them. The Dungeon Master
  // is never refused, so Players holding every slot can't lock them out.
  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return refuse(426, 'Upgrade to a WebSocket');
    }
    const role = roleOf(request);
    if (role === 'player') {
      const refusal = this.refusePlayer(addressHashOf(request), 0);
      if (refusal) return refusal;
    }

    const { 0: client, 1: server } = new WebSocketPair();
    const tags = role === 'dungeon-master' ? [role] : [role, addressTag(addressHashOf(request))];
    this.ctx.acceptWebSocket(server, tags);
    server.serializeAttachment({
      id: crypto.randomUUID(),
      windowStart: 0,
      messages: 0,
    } satisfies Attachment);
    this.onConnect(server, role);

    const headers = offeredProtocols(request).includes(RELAY_PROTOCOL)
      ? { 'Sec-WebSocket-Protocol': RELAY_PROTOCOL }
      : undefined;
    return new Response(null, { status: 101, webSocket: client, headers });
  }

  private onConnect(ws: WebSocket, role: Role): void {
    if (role === 'dungeon-master') {
      const id = idOf(ws);
      for (const other of this.open('dungeon-master')) {
        if (idOf(other) === id) continue;
        send(other, { type: 'moved' });
        other.close(4001, 'Moved to another tab');
      }
      // Players already waiting need the Battle as it is now.
      if (this.open('player').length > 0) send(ws, { type: 'snapshot-request' });
      return;
    }

    // Counted again now it is accepted, for connects that were let in together.
    const addressHash = this.ctx.getTags(ws).find((tag) => tag.startsWith('address:'));
    if (this.refusePlayer(addressHash?.slice('address:'.length) ?? '', 1)) {
      ws.close(1013, 'Too many connections');
      return;
    }

    const dungeonMaster = this.dungeonMaster();
    if (dungeonMaster) send(dungeonMaster, { type: 'snapshot-request' });
    else send(ws, { type: 'dungeon-master-away' });
  }

  // Text frames come from the relay only. Each side sends sealed bytes: a
  // Battle, a hello or an intent in plaintext never passes through.
  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    const fromDungeonMaster = this.ctx.getTags(ws).includes('dungeon-master');
    if (typeof message === 'string') {
      ws.close(1003, 'Sealed messages only');
      return;
    }

    const maxBytes = fromDungeonMaster ? LIMITS.maxMessageBytes : LIMITS.maxPlayerMessageBytes;
    if (message.byteLength > maxBytes) {
      ws.close(1009, 'Message too big');
      return;
    }

    if (!withinRate(ws)) {
      ws.close(1008, 'Too many messages');
      return;
    }

    if (fromDungeonMaster) {
      for (const player of this.open('player')) player.send(message);
      return;
    }

    // A Player's frame goes to the Dungeon Master alone, and nowhere if they
    // are away: nothing queues.
    const dungeonMaster = this.dungeonMaster();
    if (dungeonMaster) dungeonMaster.send(message);
    else send(ws, { type: 'dungeon-master-away' });
  }

  webSocketClose(ws: WebSocket, code: number, reason: string): void {
    try {
      if (this.ctx.getTags(ws).includes('dungeon-master') && !this.dungeonMaster(idOf(ws))) {
        for (const player of this.open('player')) send(player, { type: 'dungeon-master-away' });
      }
    } finally {
      closeQuietly(ws, code, reason);
    }
  }

  // A transport error on a socket already closing is the peer going away.
  webSocketError(ws: WebSocket): void {
    if (ws.readyState !== WebSocket.OPEN) return;
    ws.close(1011, 'Error');
  }

  /** The open sockets with the tag: getWebSockets also returns closing ones. */
  private open(tag?: string): WebSocket[] {
    return this.ctx.getWebSockets(tag).filter((ws) => ws.readyState === WebSocket.OPEN);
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

  private dungeonMaster(except?: string): WebSocket | undefined {
    return this.open('dungeon-master').find((ws) => idOf(ws) !== except);
  }
}

function proofFrom(request: Request): string | null {
  const proofProtocol = offeredProtocols(request).find((protocol) =>
    protocol.startsWith(PROOF_PROTOCOL_PREFIX),
  );
  return proofProtocol ? proofProtocol.slice(PROOF_PROTOCOL_PREFIX.length) : null;
}

// Stops pages on other sites from connecting from a visitor's browser, and
// nothing more. A client outside a browser can send any Origin, so this
// doesn't limit how often anyone connects: the rate limits below do that.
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

  const forwarded = new Request(request);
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

/** The Battle ID in /parties/battles/<Battle ID>, or null for any other path. */
function battleIdIn(url: string): string | null {
  const [prefix, party, battleId, ...rest] = new URL(url).pathname.split('/').filter(Boolean);
  if (prefix !== RELAY_PREFIX || party !== RELAY_PARTY || !battleId || rest.length) return null;
  return battleId;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const battleId = battleIdIn(request.url);
    if (battleId === null) return env.ASSETS.fetch(request);
    // The relay answers only WebSockets.
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return refuse(426, 'Upgrade to a WebSocket');
    }
    const forwarded = await beforeConnect(request, battleId, env);
    if (forwarded instanceof Response) return forwarded;
    return env.BATTLES.get(env.BATTLES.idFromName(battleId)).fetch(forwarded);
  },
} satisfies ExportedHandler<Env>;
