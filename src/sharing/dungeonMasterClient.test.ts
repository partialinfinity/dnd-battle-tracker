import { connectDungeonMaster } from './dungeonMasterClient';
import { sealMessage } from './battleKey';
import { generateSecret } from './secret';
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
