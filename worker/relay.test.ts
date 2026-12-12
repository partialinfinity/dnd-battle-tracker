// The relay, driven over real WebSockets inside the Workers runtime.

import { SELF, env, listDurableObjectIds, runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { deriveBattleId, generateSecret } from '../src/sharing/battleId';
import { LIMITS, RELAY_PROTOCOL, SECRET_PROTOCOL_PREFIX } from '../src/sharing/protocol';

const HOST = 'https://relay.example';

type Options = { secret?: string; origin?: string | null; ip?: string };

let ipCount = 0;
const freshIp = () => {
  ipCount += 1;
  return `203.0.113.${ipCount % 250}`;
};

async function newBattle() {
  const secret = generateSecret();
  return { secret, battleId: await deriveBattleId(secret) };
}

function upgrade(battleId: string, { secret, origin = HOST, ip = freshIp() }: Options = {}) {
  const protocols = [RELAY_PROTOCOL, ...(secret ? [`${SECRET_PROTOCOL_PREFIX}${secret}`] : [])];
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
  socket.accept();

  const messages: unknown[] = [];
  const waiting: ((message: unknown) => void)[] = [];
  let read = 0;
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data as string);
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

describe('before a Durable Object wakes, the relay refuses', () => {
  it.each([
    ['a Battle ID in the wrong format', 'not-a-battle-id'],
    ['a Battle ID that is not canonical', 'qs2wp9g5qwvb'],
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

  it('a Dungeon Master with the wrong secret', async () => {
    const { battleId } = await newBattle();
    expect((await upgrade(battleId, { secret: generateSecret() })).status).toBe(403);
    expect((await upgrade(battleId, { secret: 'not-a-secret' })).status).toBe(403);
  });

  it('a Dungeon Master who claims the role without a secret', async () => {
    const { battleId } = await newBattle();
    const response = await SELF.fetch(`${HOST}/parties/battles/${battleId}`, {
      headers: {
        Upgrade: 'websocket',
        Origin: HOST,
        'Sec-WebSocket-Protocol': `${RELAY_PROTOCOL}, ${SECRET_PROTOCOL_PREFIX}`,
        'CF-Connecting-IP': freshIp(),
      },
    });
    expect(response.status).toBe(403);
  });

  it('more than 10 connects in 10 s from one address to one Battle ID', async () => {
    const { battleId } = await newBattle();
    const ip = freshIp();
    const statuses: number[] = [];
    for (let i = 0; i < 11; i += 1) {
      const response = await upgrade(battleId, { ip });
      statuses.push(response.status);
      response.webSocket?.accept();
      response.webSocket?.close(1000, 'Done');
    }
    expect(statuses.slice(0, 10).every((status) => status === 101)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it('anything that is not a WebSocket', async () => {
    const { battleId } = await newBattle();
    const response = await SELF.fetch(`${HOST}/parties/battles/${battleId}`);
    expect(response.status).toBe(426);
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

  it('forwards what the Dungeon Master sends to every Player', async () => {
    const { secret, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { secret });
    const players = [await connect(battleId), await connect(battleId)];
    expect(await dungeonMaster.nextMessage()).toEqual({ type: 'snapshot-request' });

    const update = {
      type: 'battle',
      battle: { battleId, round: 1, creatures: [], activeCreatureId: null },
    };
    dungeonMaster.socket.send(JSON.stringify(update));

    for (const player of players) expect(await player.nextMessage()).toEqual(update);
  });

  it('asks the Dungeon Master for a snapshot when a Player joins', async () => {
    const { secret, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { secret });
    await connect(battleId);
    expect(await dungeonMaster.nextMessage()).toEqual({ type: 'snapshot-request' });
  });

  it('tells a Player who joins while the Dungeon Master is away', async () => {
    const { battleId } = await newBattle();
    const player = await connect(battleId);
    expect(await player.nextMessage()).toEqual({ type: 'dungeon-master-away' });
  });

  it('asks a Dungeon Master who arrives to waiting Players for a snapshot', async () => {
    const { secret, battleId } = await newBattle();
    await connect(battleId);
    const dungeonMaster = await connect(battleId, { secret });
    expect(await dungeonMaster.nextMessage()).toEqual({ type: 'snapshot-request' });
  });

  it('tells Players when the Dungeon Master leaves', async () => {
    const { secret, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { secret });
    const player = await connect(battleId);
    await close(dungeonMaster);
    expect(await player.nextMessage()).toEqual({ type: 'dungeon-master-away' });
  });

  it('closes a Player socket that sends anything', async () => {
    const { battleId } = await newBattle();
    const player = await connect(battleId);
    player.socket.send('hello');
    expect((await player.closed).code).toBe(1008);
  });

  it('closes a Dungeon Master socket that sends more than 256 KiB', async () => {
    const { secret, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { secret });
    dungeonMaster.socket.send('x'.repeat(LIMITS.maxMessageBytes + 1));
    expect((await dungeonMaster.closed).code).toBe(1009);
  });

  it('lets a Dungeon Master send 5 messages a second', async () => {
    const { secret, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { secret });
    const player = await connect(battleId);
    for (let i = 0; i < 5; i += 1) dungeonMaster.socket.send(JSON.stringify({ type: 'suspended' }));
    for (let i = 0; i < 5; i += 1) await player.nextMessage();
    expect(dungeonMaster.socket.readyState).toBe(WebSocket.OPEN);
  });

  it('closes a Dungeon Master socket that sends more than 5 messages a second', async () => {
    const { secret, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { secret });
    for (let i = 0; i < 6; i += 1) dungeonMaster.socket.send(JSON.stringify({ type: 'suspended' }));
    expect((await dungeonMaster.closed).code).toBe(1008);
  });

  it('refuses the 51st connection to a Battle ID', async () => {
    const { battleId } = await newBattle();
    const clients: Client[] = [];
    for (let i = 0; i < LIMITS.maxConnections; i += 1) clients.push(await connect(battleId));
    expect((await upgrade(battleId)).status).toBe(503);
    expect(clients.every(({ socket }) => socket.readyState === WebSocket.OPEN)).toBe(true);
  });

  it('moves sharing to the newest Dungeon Master socket', async () => {
    const { secret, battleId } = await newBattle();
    const older = await connect(battleId, { secret });
    const newer = await connect(battleId, { secret });
    expect(await older.nextMessage()).toEqual({ type: 'moved' });
    expect((await older.closed).code).toBe(4001);
    expect(newer.socket.readyState).toBe(WebSocket.OPEN);
  });

  it('does not tell Players the Dungeon Master left when another tab took over', async () => {
    const { secret, battleId } = await newBattle();
    const older = await connect(battleId, { secret });
    const player = await connect(battleId);
    const newer = await connect(battleId, { secret });
    await older.closed;
    // Messages arrive in order: once this one is in, an away message would be too.
    newer.socket.send(JSON.stringify({ type: 'suspended' }));
    await expect.poll(() => player.messages).toContainEqual({ type: 'suspended' });
    expect(player.messages).not.toContainEqual({ type: 'dungeon-master-away' });
  });

  it('leaves its storage empty once the last connection closes', async () => {
    const { secret, battleId } = await newBattle();
    const dungeonMaster = await connect(battleId, { secret });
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
