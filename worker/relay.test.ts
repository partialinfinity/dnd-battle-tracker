// The relay, driven over real WebSockets inside the Workers runtime.

import { SELF, env, listDurableObjectIds, runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { deriveBattleId, deriveProof } from '../src/sharing/battleId';
import { generateSecret } from '../src/sharing/secret';
import type { Secret } from '../src/sharing/secret';
import {
  deriveBattleKey,
  deriveBattleKeyText,
  importBattleKey,
  openMessage,
  sealMessage,
} from '../src/sharing/battleKey';
import { LIMITS, PROOF_PROTOCOL_PREFIX, RELAY_PROTOCOL } from '../src/sharing/protocol';
import { addressKey } from './addressKey';

const HOST = 'https://relay.example';

type Options = { proof?: string; origin?: string | null; ip?: string };

// A new address each time: the limiters count by address for the whole run.
let ipCount = 0;
const freshIp = () => {
  ipCount += 1;
  return `198.18.${Math.floor(ipCount / 250)}.${ipCount % 250}`;
};

// A new IPv6 /64, written without its host part.
const freshNetwork = () => {
  ipCount += 1;
  return `2001:db8:${ipCount.toString(16)}:0`;
};

async function newBattleId() {
  return (await newBattle()).battleId;
}

/** Each connect's status, opened and closed one after another. */
async function connectsFrom(
  count: number,
  next: () => Promise<{ battleId: string; ip: string }>,
): Promise<number[]> {
  const statuses: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const { battleId, ip } = await next();
    const response = await upgrade(battleId, { ip });
    statuses.push(response.status);
    response.webSocket?.accept();
    response.webSocket?.close(1000, 'Done');
  }
  return statuses;
}

async function newBattle() {
  const secret = generateSecret();
  return { secret, proof: await deriveProof(secret), battleId: await deriveBattleId(secret) };
}

function upgrade(battleId: string, { proof, origin = HOST, ip = freshIp() }: Options = {}) {
  const protocols = [RELAY_PROTOCOL, ...(proof ? [`${PROOF_PROTOCOL_PREFIX}${proof}`] : [])];
  const headers: Record<string, string> = {
    Upgrade: 'websocket',
    'Sec-WebSocket-Protocol': protocols.join(', '),
    'CF-Connecting-IP': ip,
  };
  if (origin) headers.Origin = origin;
  return SELF.fetch(`${HOST}/parties/battles/${battleId}`, { headers });
}

type Client = {
  socket: WebSocket;
  messages: unknown[];
  nextMessage: () => Promise<unknown>;
  closed: Promise<{ code: number; reason: string }>;
};

async function connect(battleId: string, options: Options = {}): Promise<Client> {
  const response = await upgrade(battleId, options);
  expect(response.status).toBe(101);
  const socket = response.webSocket!;
  socket.binaryType = 'arraybuffer';
  socket.accept();

  const messages: unknown[] = [];
  const waiting: ((message: unknown) => void)[] = [];
  let read = 0;
  // The relay's own messages are JSON text; the Dungeon Master's, sealed bytes.
  socket.addEventListener('message', ({ data }) => {
    const message =
      typeof data === 'string' ? JSON.parse(data) : new Uint8Array(data as ArrayBuffer);
    messages.push(message);
    waiting.shift()?.(message);
  });
  const closed = new Promise<{ code: number; reason: string }>((resolve) => {
    socket.addEventListener('close', ({ code, reason }) => resolve({ code, reason }));
  });
  const nextMessage = () => {
    const message = messages[read];
    read += 1;
    if (message !== undefined) return Promise.resolve(message);
    return new Promise<unknown>((resolve) => waiting.push(resolve));
  };
  return { socket, messages, nextMessage, closed };
}

const close = (client: Client) => {
  client.socket.close(1000, 'Done');
  return client.closed;
};

async function battleIdsWoken() {
  return (await listDurableObjectIds(env.BATTLES)).length;
}

// A message as the Dungeon Master's device sends it: sealed with the Battle Key.
async function sealed(secret: Secret, message: unknown) {
  const key = await deriveBattleKey(secret);
  return sealMessage(key, JSON.stringify(message));
}

describe('before a Durable Object wakes, the relay refuses', () => {
  it.each([
    ['a Battle ID in the wrong format', 'not-a-battle-id'],
    ['a Battle ID that is not canonical', '6j1nfprmg2bh4pvt764v82jx775x9hh2gf41apvjk0vmwqabtq40'],
    ['an old 12-character Battle ID', 'QS2WP9G5QWVB'],
    ['an old 11-character Battle ID', 'V1StGXR8_Z5'],
  ])('%s', async (_, battleId) => {
    const before = await battleIdsWoken();
    expect((await upgrade(battleId)).status).toBe(400);
    expect(await battleIdsWoken()).toBe(before);
  });

  it('another site', async () => {
    const { battleId } = await newBattle();
    expect((await upgrade(battleId, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await upgrade(battleId, { origin: null })).status).toBe(403);
    expect((await upgrade(battleId, { origin: 'null' })).status).toBe(403);
  });

  it('a Dungeon Master with the wrong proof', async () => {
    const { battleId } = await newBattle();
    const other = await deriveProof(generateSecret());
    expect((await upgrade(battleId, { proof: other })).status).toBe(403);
    expect((await upgrade(battleId, { proof: 'not-a-proof' })).status).toBe(403);
  });

  // The secret never reaches the relay: it would hold the Battle Key.
  it('the Dungeon Master secret in place of its proof', async () => {
    const { secret, battleId } = await newBattle();
    expect((await upgrade(battleId, { proof: secret })).status).toBe(403);
  });

  it('a Dungeon Master who claims the role without a proof', async () => {
    const { battleId } = await newBattle();
    const response = await SELF.fetch(`${HOST}/parties/battles/${battleId}`, {
      headers: {
        Upgrade: 'websocket',
        Origin: HOST,
        'Sec-WebSocket-Protocol': `${RELAY_PROTOCOL}, ${PROOF_PROTOCOL_PREFIX}`,
        'CF-Connecting-IP': freshIp(),
      },
    });
    expect(response.status).toBe(403);
  });

  it('more than 10 connects in 10 s from one address to one Battle ID', async () => {
    const { battleId } = await newBattle();
    const ip = freshIp();
    const statuses = await connectsFrom(11, async () => ({ battleId, ip }));
    expect(statuses.slice(0, 10).every((status) => status === 101)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it('more than 20 connects in a minute from one address, across Battle IDs', async () => {
    const ip = freshIp();
    const statuses = await connectsFrom(21, async () => ({ battleId: await newBattleId(), ip }));
    expect(statuses.slice(0, 20).every((status) => status === 101)).toBe(true);
    expect(statuses[20]).toBe(429);
    // Another address is counted apart.
    expect((await upgrade(await newBattleId())).status).toBe(101);
  });

  it('a made-up Battle ID, once its address is over the limit, without waking it', async () => {
    const ip = freshIp();
    await connectsFrom(20, async () => ({ battleId: await newBattleId(), ip }));
    const before = await battleIdsWoken();
    expect((await upgrade(await newBattleId(), { ip })).status).toBe(429);
    expect(await battleIdsWoken()).toBe(before);
  });

  it('more than 20 connects in a minute from one IPv6 /64', async () => {
    const network = freshNetwork();
    let host = 0;
    const statuses = await connectsFrom(21, async () => {
      host += 1;
      return { battleId: await newBattleId(), ip: `${network}::${host.toString(16)}` };
    });
    expect(statuses[20]).toBe(429);
  });

  // Only wrangler dev sees loopback, and every browser in the e2e suite shares it.
  it.each(['127.0.0.1', '::1', '::ffff:127.0.0.1'])(
    'nothing by address from loopback (%s)',
    async (ip) => {
      const statuses = await connectsFrom(21, async () => ({ battleId: await newBattleId(), ip }));
      expect(statuses.every((status) => status === 101)).toBe(true);
    },
  );

  // Players at the Dungeon Master's address can't use up the Dungeon Master's
  // allowance, across Battle IDs or at their own Battle.
  it("the Dungeon Master's connects apart from Players' at the same address", async () => {
    const ip = freshIp();
    const { proof, battleId } = await newBattle();
    await connectsFrom(10, async () => ({ battleId, ip }));
    await connectsFrom(10, async () => ({ battleId: await newBattleId(), ip }));
    expect((await upgrade(await newBattleId(), { ip })).status).toBe(429);
    expect((await upgrade(battleId, { ip, proof })).status).toBe(101);
  });

  it('anything that is not a WebSocket', async () => {
    const { battleId } = await newBattle();
    const response = await SELF.fetch(`${HOST}/parties/battles/${battleId}`);
    expect(response.status).toBe(426);
  });
});

describe('an address counts', () => {
  it.each([
    ['an IPv4 address whole', '198.51.100.7', '198.51.100.7'],
    ['an IPv4 address written as IPv6 as that IPv4 address', '::ffff:198.51.100.7', '198.51.100.7'],
    ['an IPv6 address by its /64', '2001:db8:1:2:aaaa:bbbb:cccc:dddd', '2001:db8:1:2::/64'],
    ['a shortened IPv6 address by its /64', '2001:db8::1', '2001:db8:0:0::/64'],
    ['leading zeros and case alike', '2001:0DB8:0001:0002::1', '2001:db8:1:2::/64'],
    ['the loopback address', '::1', '0:0:0:0::/64'],
  ])('%s', (_, ip, key) => {
    expect(addressKey(ip)).toBe(key);
  });
});

describe('the relay', () => {
  it('answers with its subprotocol', async () => {
    const { battleId } = await newBattle();
    const response = await upgrade(battleId);
    expect(response.headers.get('Sec-WebSocket-Protocol')).toBe(RELAY_PROTOCOL);
    response.webSocket!.accept();
    response.webSocket!.close(1000, 'Done');
  });

  it('forwards what the Dungeon Master sends to every Player, as it was sealed', async () => {
    const { secret, proof, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { proof });
    const players = [await connect(battleId), await connect(battleId)];
    expect(await dungeonMaster.nextMessage()).toEqual({ type: 'snapshot-request' });

    const update = await sealed(secret, { type: 'battle', battle: { round: 1 } });
    dungeonMaster.socket.send(update);

    for (const player of players) expect(await player.nextMessage()).toEqual(update);
  });

  // Everything the relay handles on a Battle's behalf: the Dungeon Master's
  // connection request and messages. None of it holds the Battle, or the
  // secret or Battle Key that would open it.
  it('never sees Battle content in plaintext, nor the key to it', async () => {
    const { secret, proof, battleId } = await newBattle();
    const keyText = await deriveBattleKeyText(secret);
    const battle = {
      battleId,
      round: 3,
      creatures: [{ id: 0, name: 'Wellby', alive: true, conditions: [], notes: [] }],
      activeCreatureId: 0,
    };
    const dungeonMaster = await connect(battleId, { proof });
    const player = await connect(battleId);
    await dungeonMaster.nextMessage();
    dungeonMaster.socket.send(await sealed(secret, { type: 'battle', battle }));
    const received = (await player.nextMessage()) as Uint8Array;

    const seenByRelay = [
      `/parties/battles/${battleId} ${RELAY_PROTOCOL}, ${PROOF_PROTOCOL_PREFIX}${proof}`,
      new TextDecoder().decode(received),
    ].join('\n');
    for (const hidden of ['Wellby', '"round"', secret, keyText]) {
      expect(seenByRelay).not.toContain(hidden);
    }

    const key = (await importBattleKey(keyText))!;
    expect(JSON.parse((await openMessage(key, received))!)).toEqual({ type: 'battle', battle });
  });

  it('closes a Dungeon Master socket that sends anything not sealed', async () => {
    const { proof, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { proof });
    const player = await connect(battleId);
    dungeonMaster.socket.send(JSON.stringify({ type: 'battle', battle: { round: 1 } }));
    expect((await dungeonMaster.closed).code).toBe(1003);
    expect(await player.nextMessage()).toEqual({ type: 'dungeon-master-away' });
  });

  it('asks the Dungeon Master for a snapshot when a Player joins', async () => {
    const { proof, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { proof });
    await connect(battleId);
    expect(await dungeonMaster.nextMessage()).toEqual({ type: 'snapshot-request' });
  });

  it('tells a Player who joins while the Dungeon Master is away', async () => {
    const { battleId } = await newBattle();
    const player = await connect(battleId);
    expect(await player.nextMessage()).toEqual({ type: 'dungeon-master-away' });
  });

  it('asks a Dungeon Master who arrives to waiting Players for a snapshot', async () => {
    const { proof, battleId } = await newBattle();
    await connect(battleId);
    const dungeonMaster = await connect(battleId, { proof });
    expect(await dungeonMaster.nextMessage()).toEqual({ type: 'snapshot-request' });
  });

  it('tells Players when the Dungeon Master leaves', async () => {
    const { proof, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { proof });
    const player = await connect(battleId);
    await close(dungeonMaster);
    expect(await player.nextMessage()).toEqual({ type: 'dungeon-master-away' });
  });

  it("forwards a Player's binary frame, unchanged, to the Dungeon Master only", async () => {
    const { proof, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { proof });
    const sender = await connect(battleId);
    const other = await connect(battleId);
    await dungeonMaster.nextMessage();
    await dungeonMaster.nextMessage();

    const frame = new Uint8Array([1, 2, 3, 4]);
    sender.socket.send(frame);
    expect(await dungeonMaster.nextMessage()).toEqual(frame);

    // Messages arrive in order: once the Dungeon Master's next one is in, a
    // forwarded frame would have reached the other Player too.
    other.socket.send(new Uint8Array([9]));
    expect(await dungeonMaster.nextMessage()).toEqual(new Uint8Array([9]));
    expect(other.messages).toEqual([]);
    expect(sender.messages).toEqual([]);
  });

  it('closes a Player socket that sends text', async () => {
    const { battleId } = await newBattle();
    const player = await connect(battleId);
    await player.nextMessage();
    player.socket.send('hello');
    expect((await player.closed).code).toBe(1003);
  });

  it('closes a Player socket that sends more than 16 KiB', async () => {
    const { proof, battleId } = await newBattle();
    await connect(battleId, { proof });
    const player = await connect(battleId);
    player.socket.send(new Uint8Array(LIMITS.maxPlayerMessageBytes + 1));
    expect((await player.closed).code).toBe(1009);
  });

  it('lets a Player send 5 messages a second', async () => {
    const { proof, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { proof });
    const player = await connect(battleId);
    await dungeonMaster.nextMessage();
    for (let i = 0; i < 5; i += 1) player.socket.send(new Uint8Array([i]));
    for (let i = 0; i < 5; i += 1) await dungeonMaster.nextMessage();
    expect(player.socket.readyState).toBe(WebSocket.OPEN);
  });

  it('closes a Player socket that sends more than 5 messages a second', async () => {
    const { proof, battleId } = await newBattle();
    await connect(battleId, { proof });
    const player = await connect(battleId);
    for (let i = 0; i < 6; i += 1) player.socket.send(new Uint8Array([i]));
    expect((await player.closed).code).toBe(1008);
  });

  it("drops a Player's frame while the Dungeon Master is away, and tells that Player", async () => {
    const { battleId } = await newBattle();
    const player = await connect(battleId);
    const other = await connect(battleId);
    expect(await player.nextMessage()).toEqual({ type: 'dungeon-master-away' });
    expect(await other.nextMessage()).toEqual({ type: 'dungeon-master-away' });

    player.socket.send(new Uint8Array([1]));
    expect(await player.nextMessage()).toEqual({ type: 'dungeon-master-away' });
    // Only that Player is told: the other hears nothing more.
    other.socket.send(new Uint8Array([2]));
    expect(await other.nextMessage()).toEqual({ type: 'dungeon-master-away' });
    expect(player.messages).toHaveLength(2);
  });

  it('closes a Dungeon Master socket that sends more than 256 KiB of ciphertext', async () => {
    const { proof, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { proof });
    dungeonMaster.socket.send(new Uint8Array(LIMITS.maxMessageBytes + 1));
    expect((await dungeonMaster.closed).code).toBe(1009);
  });

  it('lets a Dungeon Master send 5 messages a second', async () => {
    const { secret, proof, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { proof });
    const player = await connect(battleId);
    const suspended = await sealed(secret, { type: 'suspended' });
    for (let i = 0; i < 5; i += 1) dungeonMaster.socket.send(suspended);
    for (let i = 0; i < 5; i += 1) await player.nextMessage();
    expect(dungeonMaster.socket.readyState).toBe(WebSocket.OPEN);
  });

  it('closes a Dungeon Master socket that sends more than 5 messages a second', async () => {
    const { secret, proof, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { proof });
    const suspended = await sealed(secret, { type: 'suspended' });
    for (let i = 0; i < 6; i += 1) dungeonMaster.socket.send(suspended);
    expect((await dungeonMaster.closed).code).toBe(1008);
  });

  it('refuses the 51st Player connection to a Battle ID', async () => {
    const { battleId } = await newBattle();
    const clients: Client[] = [];
    for (let i = 0; i < LIMITS.maxPlayerConnections; i += 1) clients.push(await connect(battleId));
    expect((await upgrade(battleId)).status).toBe(503);
    expect(clients.every(({ socket }) => socket.readyState === WebSocket.OPEN)).toBe(true);
  });

  // Otherwise link holders could hold every slot and lock the table out.
  it('lets the Dungeon Master in when Players hold every slot', async () => {
    const { secret, proof, battleId } = await newBattle();
    const players: Client[] = [];
    for (let i = 0; i < LIMITS.maxPlayerConnections; i += 1) players.push(await connect(battleId));
    const dungeonMaster = await connect(battleId, { proof });
    expect(await dungeonMaster.nextMessage()).toEqual({ type: 'snapshot-request' });

    const update = await sealed(secret, { type: 'battle', battle: { round: 1 } });
    dungeonMaster.socket.send(update);
    await expect.poll(() => players[0].messages).toContainEqual(update);
  });

  // Straight to the Durable Object, as the Worker forwards a Player: the
  // connect limiter would otherwise refuse these connects first.
  const upgradeFrom = (
    battleId: string,
    addressHash: string,
    role: 'player' | 'dungeon-master' = 'player',
  ) =>
    env.BATTLES.get(env.BATTLES.idFromName(battleId)).fetch(`${HOST}/parties/battles/${battleId}`, {
      headers: {
        Upgrade: 'websocket',
        'Sec-WebSocket-Protocol': RELAY_PROTOCOL,
        'x-partykit-room': battleId,
        'x-battle-role': role,
        'x-battle-address-hash': addressHash,
      },
    });

  async function openFrom(battleId: string, address: string) {
    const response = await upgradeFrom(battleId, address);
    expect(response.status).toBe(101);
    response.webSocket!.accept();
    return response.webSocket!;
  }

  it('refuses an 11th Player connection from one address, but not from another', async () => {
    const { battleId } = await newBattle();
    const sockets: WebSocket[] = [];
    for (let i = 0; i < LIMITS.maxPlayerConnectionsPerAddress; i += 1) {
      sockets.push(await openFrom(battleId, 'one'));
    }
    expect((await upgradeFrom(battleId, 'one')).status).toBe(429);
    await openFrom(battleId, 'another');

    // A slot frees once a connection from that address closes.
    sockets[0].close(1000, 'Done');
    await expect
      .poll(async () => {
        const response = await upgradeFrom(battleId, 'one');
        response.webSocket?.accept();
        return response.status;
      })
      .toBe(101);
  });

  it('lets the Dungeon Master in from an address at its cap', async () => {
    const { battleId } = await newBattle();
    for (let i = 0; i < LIMITS.maxPlayerConnectionsPerAddress; i += 1) {
      await openFrom(battleId, 'one');
    }
    const response = await upgradeFrom(battleId, 'one', 'dungeon-master');
    expect(response.status).toBe(101);
    response.webSocket!.accept();
  });

  it('lets no more than 10 in from one address when they connect together', async () => {
    const { battleId } = await newBattle();
    const responses = await Promise.all(
      Array.from({ length: 15 }, () => upgradeFrom(battleId, 'together')),
    );
    for (const response of responses) response.webSocket?.accept();
    // Any let in past the cap are closed, not left holding a slot.
    const stub = env.BATTLES.get(env.BATTLES.idFromName(battleId));
    await expect
      .poll(() => runInDurableObject(stub, (_, state) => state.getWebSockets('player').length))
      .toBeLessThanOrEqual(LIMITS.maxPlayerConnectionsPerAddress);
  });

  it("counts one IPv6 network's addresses as one", async () => {
    const { battleId } = await newBattle();
    const network = `2001:db8:${(ipCount += 1).toString(16)}:0`;
    for (let i = 1; i <= LIMITS.maxPlayerConnectionsPerAddress; i += 1) {
      await connect(battleId, { ip: `${network}::${i.toString(16)}` });
    }
    expect((await upgrade(battleId, { ip: `${network}::ffff` })).status).toBe(429);
    expect((await upgrade(battleId, { ip: `2001:db8:ffff:${ipCount}::1` })).status).toBe(101);
  });

  it("forwards a hash of the Player's address, never the address itself", async () => {
    const { battleId } = await newBattle();
    const ip = freshIp();
    await connect(battleId, { ip });
    const stub = env.BATTLES.get(env.BATTLES.idFromName(battleId));
    const tags = await runInDurableObject(stub, (_, state) =>
      state.getWebSockets().flatMap((socket) => state.getTags(socket)),
    );
    expect(tags.join(' ')).not.toContain(ip);
    expect(tags.some((tag) => /^address:[0-9a-f]{24}$/.test(tag))).toBe(true);
  });

  it('moves sharing to the newest Dungeon Master socket', async () => {
    const { proof, battleId } = await newBattle();
    const older = await connect(battleId, { proof });
    const newer = await connect(battleId, { proof });
    expect(await older.nextMessage()).toEqual({ type: 'moved' });
    expect((await older.closed).code).toBe(4001);
    expect(newer.socket.readyState).toBe(WebSocket.OPEN);
  });

  // A client's connection id would otherwise become one of its tags, which
  // decide its role.
  it.each([
    ['a role', 'dungeon-master'],
    ['too long for a tag', 'x'.repeat(300)],
  ])(
    'gives a connection an id of its own when the client asks for one that is %s',
    async (_, id) => {
      const { secret, proof, battleId } = await newBattle();
      const dungeonMaster = await connect(battleId, { proof });
      const player = await connect(battleId);
      const response = await SELF.fetch(`${HOST}/parties/battles/${battleId}?_pk=${id}`, {
        headers: {
          Upgrade: 'websocket',
          Origin: HOST,
          'Sec-WebSocket-Protocol': RELAY_PROTOCOL,
          'CF-Connecting-IP': freshIp(),
        },
      });
      expect(response.status).toBe(101);
      const asking = response.webSocket!;
      asking.accept();
      const askingMessages: unknown[] = [];
      asking.addEventListener('message', ({ data }) => {
        askingMessages.push(data);
      });
      asking.send(new Uint8Array([7]));

      // Messages arrive in order: once this one is in, anything the asking
      // connection's frame or connect caused would be too.
      expect(await dungeonMaster.nextMessage()).toEqual({ type: 'snapshot-request' });
      expect(await dungeonMaster.nextMessage()).toEqual({ type: 'snapshot-request' });
      expect(await dungeonMaster.nextMessage()).toEqual(new Uint8Array([7]));
      const suspended = await sealed(secret, { type: 'suspended' });
      dungeonMaster.socket.send(suspended);
      await expect.poll(() => player.messages).toContainEqual(suspended);
      expect(player.messages).toEqual([suspended]);
      expect(dungeonMaster.socket.readyState).toBe(WebSocket.OPEN);
      expect(askingMessages.some((data) => String(data).includes('error'))).toBe(false);
    },
  );

  it('does not tell Players the Dungeon Master left when another tab took over', async () => {
    const { secret, proof, battleId } = await newBattle();
    const older = await connect(battleId, { proof });
    const player = await connect(battleId);
    const newer = await connect(battleId, { proof });
    await older.closed;
    // Messages arrive in order: once this one is in, an away message would be too.
    const suspended = await sealed(secret, { type: 'suspended' });
    newer.socket.send(suspended);
    await expect.poll(() => player.messages).toContainEqual(suspended);
    expect(player.messages).not.toContainEqual({ type: 'dungeon-master-away' });
  });

  it('keeps its storage empty while connections are open', async () => {
    const { secret, proof, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { proof });
    const player = await connect(battleId);
    await dungeonMaster.nextMessage();
    const update = await sealed(secret, { type: 'battle', battle: { round: 1 } });
    dungeonMaster.socket.send(update);
    player.socket.send(new Uint8Array([1]));
    expect(await player.nextMessage()).toEqual(update);
    expect(await dungeonMaster.nextMessage()).toEqual(new Uint8Array([1]));

    const stub = env.BATTLES.get(env.BATTLES.idFromName(battleId));
    const stored = await runInDurableObject(stub, async (_, state) => ({
      keys: [...(await state.storage.list()).keys()],
      tables: state.storage.sql
        .exec("SELECT name FROM sqlite_master WHERE name NOT LIKE '\\_cf\\_%' ESCAPE '\\'")
        .toArray(),
    }));
    expect(stored).toEqual({ keys: [], tables: [] });
  });
  it('leaves its storage empty once the last connection closes', async () => {
    const { proof, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { proof });
    const player = await connect(battleId);
    await close(player);
    await close(dungeonMaster);

    const stub = env.BATTLES.get(env.BATTLES.idFromName(battleId));
    // The close handler runs after the client sees the close: wait for it.
    await expect
      .poll(() => runInDurableObject(stub, async (_, state) => (await state.storage.list()).size))
      .toBe(0);
  });
});
