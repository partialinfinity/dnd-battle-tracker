import { connectDungeonMaster } from './dungeonMasterClient';
import { derivePlayerKeys } from './playerKeys';
import { deriveBattleKey, sealMessage } from './battleKey';
import { generateSecret } from './secret';
import { generatePlayerKey, playerIdOf } from './playerIdentity';
import { sealHello, sealIntent } from './playerMessages';
import { openView } from './controllerViews';
import type { Battle } from './projection';

// Hoisted with the mock below, which needs it first.
const { FakeSocket, sockets } = vi.hoisted(() => {
  const made: InstanceType<typeof FakeSocket>[] = [];
  class FakeSocket extends EventTarget {
    readyState = 1; // WebSocket.OPEN

    sent: number[] = [];

    frames: Uint8Array[] = [];

    constructor() {
      super();
      made.push(this);
    }

    send(data: Uint8Array) {
      this.sent.push(Date.now());
      this.frames.push(data);
    }

    close() {}
  }
  return { FakeSocket, sockets: made };
});

vi.mock('partysocket', () => ({ PartySocket: FakeSocket }));
vi.mock('./battleKey', async (original) => ({
  ...(await original<typeof import('./battleKey')>()),
  // Ready at once: only sealing takes time here.
  deriveBattleKey: vi.fn(async () => ({}) as CryptoKey),
  sealMessage: vi.fn(),
}));

// A Battle whose one visible Creature is named for n, so each is new to Players.
const battle = (n: number) =>
  ({
    creatures: [{ id: 0, name: `Goblin ${n}`, shownToPlayers: true, conditions: [], notes: [] }],
    round: 0,
    activeCreature: null,
  }) as unknown as Battle;

// Sealing that takes `ms` before it hands back its bytes.
const sealingTakes = (ms: number) =>
  vi
    .mocked(sealMessage)
    .mockImplementationOnce(
      () => new Promise((resolve) => setTimeout(() => resolve(new Uint8Array(32)), ms)),
    );

const connect = () =>
  connectDungeonMaster({
    host: 'relay.example',
    protocol: 'wss',
    battleId: 'B'.repeat(52),
    secret: generateSecret(),
    onStatus: () => {},
  });

describe("The Dungeon Master's sending rate", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sockets.length = 0;
    vi.mocked(sealMessage).mockReset();
    vi.mocked(sealMessage).mockResolvedValue(new Uint8Array(32));
  });
  afterEach(() => vi.useRealTimers());

  it('keeps sends apart however long each message takes to seal', async () => {
    const connection = connect();
    const [socket] = sockets;
    socket.dispatchEvent(new Event('open'));

    sealingTakes(200);
    connection.publish(battle(1));
    sealingTakes(0);
    await vi.advanceTimersByTimeAsync(250);
    connection.publish(battle(2));
    await vi.advanceTimersByTimeAsync(1000);

    expect(socket.sent).toHaveLength(2);
    const [first, second] = socket.sent;
    // Below the relay's 5 a second, with room for a snapshot answer.
    expect(second - first).toBeGreaterThanOrEqual(250);
  });

  it('sends only the newest of the Battles published while one is on its way', async () => {
    const connection = connect();
    const [socket] = sockets;
    socket.dispatchEvent(new Event('open'));

    sealingTakes(200);
    connection.publish(battle(1));
    await vi.advanceTimersByTimeAsync(10);
    for (const n of [2, 3, 4]) connection.publish(battle(n));
    await vi.advanceTimersByTimeAsync(2000);

    expect(socket.sent).toHaveLength(2);
    expect(vi.mocked(sealMessage).mock.calls.map(([, text]) => JSON.parse(text))).toEqual([
      expect.objectContaining({
        battle: expect.objectContaining({
          creatures: [expect.objectContaining({ name: 'Goblin 1' })],
        }),
      }),
      expect.objectContaining({
        battle: expect.objectContaining({
          creatures: [expect.objectContaining({ name: 'Goblin 4' })],
        }),
      }),
    ]);
  });

  it('says the Battle is too big when it fails to seal, and still sends the next', async () => {
    const onStatus = vi.fn();
    const connection = connectDungeonMaster({
      host: 'relay.example',
      protocol: 'wss',
      battleId: 'B'.repeat(52),
      secret: generateSecret(),
      onStatus,
    });
    const [socket] = sockets;
    socket.dispatchEvent(new Event('open'));

    vi.mocked(sealMessage).mockRejectedValueOnce(
      new RangeError('Maximum call stack size exceeded'),
    );
    connection.publish(battle(1));
    await vi.advanceTimersByTimeAsync(10);
    expect(onStatus).toHaveBeenCalledWith('tooBig');
    expect(socket.sent).toHaveLength(0);

    connection.publish(battle(2));
    await vi.advanceTimersByTimeAsync(1000);
    expect(socket.sent).toHaveLength(1);
  });
});

describe('What the Dungeon Master receives', () => {
  const realBattleKey = async () => {
    const actual = await vi.importActual<typeof import('./battleKey')>('./battleKey');
    return { actual, key: await actual.deriveBattleKey(SECRET) };
  };
  const SECRET = generateSecret();

  const connectHearing = (onHello = vi.fn(), onIntent = vi.fn()) => {
    connectDungeonMaster({
      host: 'relay.example',
      protocol: 'wss',
      battleId: 'B'.repeat(52),
      secret: SECRET,
      onStatus: () => {},
      onHello,
      onIntent,
    });
    return { socket: sockets[sockets.length - 1], onHello, onIntent };
  };

  const receive = (socket: InstanceType<typeof FakeSocket>, data: unknown) =>
    socket.dispatchEvent(new MessageEvent('message', { data }));

  beforeEach(async () => {
    sockets.length = 0;
    const { actual, key } = await realBattleKey();
    vi.mocked(deriveBattleKey).mockResolvedValue(key);
    vi.mocked(sealMessage).mockImplementation(actual.sealMessage);
  });

  it("hears a Player's hello, sent as a binary frame, with the Player ID worked out", async () => {
    const { socket, onHello } = connectHearing();
    const { key } = await realBattleKey();
    const playerKey = generatePlayerKey();
    const sealed = await sealHello(key, { playerKey, counter: 2, displayName: 'Alice' });
    receive(socket, sealed.buffer);

    await vi.waitFor(() =>
      expect(onHello).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'hello', displayName: 'Alice', counter: 2, playerKey }),
      ),
    );
    expect(onHello.mock.calls[0][0].playerId).toBe(await playerIdOf(playerKey));
  });

  it("drops a Player's frame that doesn't open, without a word", async () => {
    const { socket, onHello } = connectHearing();
    const { actual, key } = await realBattleKey();
    receive(socket, new Uint8Array(64).buffer);
    receive(socket, (await actual.sealMessage(key, '{"type":"battle"}')).buffer);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(onHello).not.toHaveBeenCalled();
  });

  async function alice() {
    const { key } = await realBattleKey();
    const playerKey = generatePlayerKey();
    const playerId = await playerIdOf(playerKey);
    const intentKey = (await derivePlayerKeys(playerKey)).intentKey;
    const intent = (counter: number) =>
      sealIntent(key, {
        playerId,
        intentKey,
        counter,
        intent: { op: 'damage', creatureId: 0, amount: 7 },
      });
    const hello = () => sealHello(key, { playerKey, counter: 0, displayName: 'Alice' });
    return { playerId, intent, hello };
  }

  it("opens a Controller's intent once their hello has given their key", async () => {
    const { socket, onIntent } = connectHearing();
    const { playerId, intent, hello } = await alice();
    receive(socket, (await hello()).buffer);
    receive(socket, (await intent(3)).buffer);
    await vi.waitFor(() =>
      expect(onIntent).toHaveBeenCalledWith(playerId, {
        counter: 3,
        intent: { op: 'damage', creatureId: 0, amount: 7 },
      }),
    );
  });

  it('passes on at most 5 intents a second from one Player ID, so a dropped counter can come again', async () => {
    const time = { now: 0 };
    const onIntent = vi.fn();
    connectDungeonMaster({
      host: 'relay.example',
      protocol: 'wss',
      battleId: 'B'.repeat(52),
      secret: SECRET,
      onStatus: () => {},
      onIntent,
      now: () => time.now,
    });
    const socket = sockets[sockets.length - 1];
    const { playerId, intent, hello } = await alice();
    receive(socket, (await hello()).buffer);
    for (let counter = 1; counter <= 6; counter += 1)
      receive(socket, (await intent(counter)).buffer);
    await vi.waitFor(() => expect(onIntent).toHaveBeenCalledTimes(5));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(onIntent.mock.calls.map(([, { counter }]) => counter)).toEqual([1, 2, 3, 4, 5]);

    time.now = 1000;
    receive(socket, (await intent(6)).buffer);
    await vi.waitFor(() =>
      expect(onIntent).toHaveBeenLastCalledWith(playerId, expect.objectContaining({ counter: 6 })),
    );
  });

  it('drops an intent from a Player whose key it has forgotten', async () => {
    const onIntent = vi.fn();
    const connection = connectDungeonMaster({
      host: 'relay.example',
      protocol: 'wss',
      battleId: 'B'.repeat(52),
      secret: SECRET,
      onStatus: () => {},
      onIntent,
    });
    const socket = sockets[sockets.length - 1];
    const { playerId, intent, hello } = await alice();
    receive(socket, (await hello()).buffer);
    receive(socket, (await intent(1)).buffer);
    await vi.waitFor(() => expect(onIntent).toHaveBeenCalledTimes(1));
    connection.forget(playerId);
    receive(socket, (await intent(2)).buffer);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(onIntent).toHaveBeenCalledTimes(1);
  });

  it('drops an intent from a Player whose hello has not arrived, without a word', async () => {
    const { socket, onIntent } = connectHearing();
    const { intent } = await alice();
    receive(socket, (await intent(3)).buffer);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(onIntent).not.toHaveBeenCalled();
  });

  it("drops an intent that names one Player but was sealed by another's key", async () => {
    const { socket, onIntent } = connectHearing();
    const forger = await alice();
    const victim = await alice();
    receive(socket, (await victim.hello()).buffer);
    const { key } = await realBattleKey();
    const forged = await sealIntent(key, {
      playerId: victim.playerId,
      intentKey: (await derivePlayerKeys(generatePlayerKey())).intentKey,
      counter: 9,
      intent: { op: 'damage', creatureId: 0, amount: 7 },
    });
    receive(socket, forged.buffer);
    receive(socket, (await forger.intent(1)).buffer);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(onIntent).not.toHaveBeenCalled();
  });
});

describe("Each Controller's part", () => {
  const SECRET = generateSecret();
  let actual: typeof import('./battleKey');

  beforeEach(async () => {
    sockets.length = 0;
    actual = await vi.importActual<typeof import('./battleKey')>('./battleKey');
    vi.mocked(deriveBattleKey).mockImplementation(actual.deriveBattleKey);
    vi.mocked(sealMessage).mockImplementation(actual.sealMessage);
  });

  const alicesBattle = {
    creatures: [
      {
        id: 0,
        name: 'Goblin',
        alive: true,
        shownToPlayers: true,
        hitPointsShownToPlayers: false,
        conditions: [],
        notes: [],
      },
      {
        id: 1,
        name: 'Owl',
        alive: true,
        shownToPlayers: false,
        hitPointsShownToPlayers: false,
        controllerId: 'ALICE',
        conditions: [],
        notes: [],
        healthPoints: 3,
      },
    ],
    round: 0,
    activeCreature: null,
  } as unknown as Battle;

  async function sentMessages(socket: InstanceType<typeof FakeSocket>) {
    const key = await actual.deriveBattleKey(SECRET);
    return Promise.all(
      socket.frames.map(async (frame) => JSON.parse((await actual.openMessage(key, frame))!)),
    );
  }

  async function connectWithAlice() {
    const playerKey = generatePlayerKey();
    const playerId = await playerIdOf(playerKey);
    const battle = {
      ...alicesBattle,
      creatures: alicesBattle.creatures.map((c) =>
        c.controllerId ? { ...c, controllerId: playerId } : c,
      ),
    } as Battle;
    const connection = connectDungeonMaster({
      host: 'relay.example',
      protocol: 'wss',
      battleId: 'B'.repeat(52),
      secret: SECRET,
      onStatus: () => {},
    });
    const socket = sockets[sockets.length - 1];
    socket.dispatchEvent(new Event('open'));
    connection.publish(battle);
    return { socket, playerKey, playerId };
  }

  it("is null while the Controller's hello hasn't arrived", async () => {
    const { socket, playerId } = await connectWithAlice();
    await vi.waitFor(() => expect(socket.frames).toHaveLength(1));
    const [message] = await sentMessages(socket);
    expect(message.controllers).toEqual({ [playerId]: null });
    expect(JSON.stringify(message)).not.toContain('Owl');
  });

  it('is sealed for them alone once their hello arrives, and sent at once', async () => {
    const { socket, playerKey, playerId } = await connectWithAlice();
    await vi.waitFor(() => expect(socket.frames).toHaveLength(1));
    const battleKey = await actual.deriveBattleKey(SECRET);
    const hello = await sealHello(battleKey, { playerKey, counter: 0, displayName: 'Alice' });
    socket.dispatchEvent(new MessageEvent('message', { data: hello.buffer }));

    await vi.waitFor(() => expect(socket.frames).toHaveLength(2), { timeout: 2000 });
    const [, message] = await sentMessages(socket);
    expect(JSON.stringify(message)).not.toContain('Owl');
    const view = await openView(
      (await derivePlayerKeys(playerKey)).viewKey,
      message.controllers[playerId],
    );
    expect(view?.creatures.map(({ name }) => name)).toEqual(['Owl']);
  });
});
