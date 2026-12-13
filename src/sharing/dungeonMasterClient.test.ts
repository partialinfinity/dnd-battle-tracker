import { connectDungeonMaster } from './dungeonMasterClient';
import { deriveBattleKey, sealMessage } from './battleKey';
import { generateSecret } from './secret';
import { generatePlayerKey, playerIdOf } from './playerIdentity';
import { sealHello } from './playerMessages';
import type { Battle } from './projection';

// Hoisted with the mock below, which needs it first.
const { FakeSocket, sockets } = vi.hoisted(() => {
  const made: InstanceType<typeof FakeSocket>[] = [];
  class FakeSocket extends EventTarget {
    readyState = 1; // WebSocket.OPEN

    sent: number[] = [];

    constructor() {
      super();
      made.push(this);
    }

    send() {
      this.sent.push(Date.now());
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
});

describe('What the Dungeon Master receives', () => {
  const realBattleKey = async () => {
    const actual = await vi.importActual<typeof import('./battleKey')>('./battleKey');
    return { actual, key: await actual.deriveBattleKey(SECRET) };
  };
  const SECRET = generateSecret();

  const connectHearing = (onPlayerFrame = vi.fn()) => {
    connectDungeonMaster({
      host: 'relay.example',
      protocol: 'wss',
      battleId: 'B'.repeat(52),
      secret: SECRET,
      onStatus: () => {},
      onPlayerFrame,
    });
    return { socket: sockets[sockets.length - 1], onPlayerFrame };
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
    const { socket, onPlayerFrame } = connectHearing();
    const { key } = await realBattleKey();
    const playerKey = generatePlayerKey();
    const sealed = await sealHello(key, { playerKey, counter: 2, displayName: 'Alice' });
    receive(socket, sealed.buffer);

    await vi.waitFor(() =>
      expect(onPlayerFrame).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'hello', displayName: 'Alice', counter: 2, playerKey }),
      ),
    );
    expect(onPlayerFrame.mock.calls[0][0].playerId).toBe(await playerIdOf(playerKey));
  });

  it("drops a Player's frame that doesn't open, without a word", async () => {
    const { socket, onPlayerFrame } = connectHearing();
    const { actual, key } = await realBattleKey();
    receive(socket, new Uint8Array(64).buffer);
    receive(socket, (await actual.sealMessage(key, '{"type":"battle"}')).buffer);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(onPlayerFrame).not.toHaveBeenCalled();
  });
});
