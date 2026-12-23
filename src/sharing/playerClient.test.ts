import { connectPlayer } from './playerClient';
import { derivePlayerKeys } from './playerKeys';
import { deriveBattleKey, deriveBattleKeyText, sealMessage } from './battleKey';
import { generateSecret } from './secret';
import { openIntent, openPlayerFrame } from './playerMessages';
import type { PlayerHello } from './playerMessages';
import { generatePlayerKey, playerIdOf } from './playerIdentity';
import { sealView } from './controllerViews';
import { MESSAGE_VERSION, type ControllerView } from './protocol';

const { FakeSocket, sockets } = vi.hoisted(() => {
  const made: InstanceType<typeof FakeSocket>[] = [];
  class FakeSocket extends EventTarget {
    readyState = 0; // WebSocket.CONNECTING

    binaryType = 'blob';

    sent: Uint8Array[] = [];

    constructor() {
      super();
      made.push(this);
    }

    send(data: Uint8Array) {
      this.sent.push(data);
    }

    open() {
      this.readyState = 1;
      this.dispatchEvent(new Event('open'));
    }

    close() {}

    reconnect() {}
  }
  return { FakeSocket, sockets: made };
});

vi.mock('partysocket', () => ({ PartySocket: FakeSocket }));

const secret = generateSecret();
const playerKey = generatePlayerKey();

async function join(hello: () => PlayerHello, takeNextCounter = vi.fn(() => 1)) {
  const battleKey = await deriveBattleKeyText(secret);
  const onChange = vi.fn();
  const session = connectPlayer({
    host: 'relay.example',
    protocol: 'wss',
    battleId: 'B'.repeat(52),
    battleKey,
    hello,
    takeNextCounter,
    onChange,
  });
  return { socket: sockets[sockets.length - 1], session, onChange };
}

async function hellosSent(socket: InstanceType<typeof FakeSocket>) {
  const key = await deriveBattleKey(secret);
  const opened = await Promise.all(socket.sent.map((bytes) => openPlayerFrame(key, bytes)));
  return opened.flatMap((frame) => (frame?.type === 'hello' ? [frame.displayName] : []));
}

async function fromDungeonMaster(socket: InstanceType<typeof FakeSocket>, message: unknown) {
  const sealed = await sealMessage(await deriveBattleKey(secret), JSON.stringify(message));
  socket.dispatchEvent(new MessageEvent('message', { data: sealed.buffer }));
}

const fromRelay = (socket: InstanceType<typeof FakeSocket>, message: unknown) =>
  socket.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(message) }));

const battle = {
  type: 'battle',
  version: MESSAGE_VERSION,
  battle: { battleId: 'B'.repeat(52), round: 1, creatures: [], activeCreatureId: null },
};

beforeEach(() => {
  sockets.length = 0;
});

describe("A Player's hello", () => {
  const alice = () => ({ playerKey, counter: 0, displayName: 'Alice' });

  it('goes to the Dungeon Master as soon as the Player connects', async () => {
    const { socket } = await join(alice);
    socket.open();
    await vi.waitFor(async () => expect(await hellosSent(socket)).toEqual(['Alice']));
  });

  it('goes again on every connect', async () => {
    const { socket } = await join(alice);
    socket.open();
    socket.dispatchEvent(new Event('close'));
    socket.open();
    await vi.waitFor(async () => expect(await hellosSent(socket)).toEqual(['Alice', 'Alice']));
  });

  it.each([
    [
      'away',
      (socket: InstanceType<typeof FakeSocket>) =>
        fromRelay(socket, { type: 'dungeon-master-away' }),
    ],
    [
      'Suspended',
      (socket: InstanceType<typeof FakeSocket>) => fromDungeonMaster(socket, { type: 'suspended' }),
    ],
  ])('goes again with the first Battle after the Dungeon Master was %s', async (_, leave) => {
    const { socket, onChange } = await join(alice);
    socket.open();
    await vi.waitFor(async () => expect(await hellosSent(socket)).toHaveLength(1));

    await leave(socket);
    await fromDungeonMaster(socket, battle);
    await fromDungeonMaster(socket, battle);
    await vi.waitFor(() =>
      expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'live' })),
    );
    await vi.waitFor(async () => expect(await hellosSent(socket)).toHaveLength(2));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(await hellosSent(socket)).toHaveLength(2);
  });

  it('goes again, with the new name, when the Player renames themselves', async () => {
    let displayName = 'Alice';
    const { socket, session } = await join(() => ({ playerKey, counter: 0, displayName }));
    socket.open();
    await vi.waitFor(async () => expect(await hellosSent(socket)).toEqual(['Alice']));
    displayName = 'Alicia';
    session.sayHello();
    await vi.waitFor(async () => expect(await hellosSent(socket)).toEqual(['Alice', 'Alicia']));
  });
});

describe("A Controller's part", () => {
  const owl: ControllerView = {
    creatures: [
      {
        id: 1,
        name: 'Owl',
        alive: true,
        conditions: [],
        notes: [],
        shownToPlayers: false,
        hitPointsShownToPlayers: false,
      },
    ],
  };
  const hello = () => ({ playerKey, counter: 0, displayName: 'Alice' });

  async function battleWith(controllers: Record<string, string | null>) {
    return { ...battle, controllers };
  }

  async function lastView(onChange: ReturnType<typeof vi.fn>) {
    await new Promise((resolve) => setTimeout(resolve, 20));
    return onChange.mock.lastCall![0].view;
  }

  it("opens with the Player's own key", async () => {
    const { socket, onChange } = await join(hello);
    const part = await sealView((await derivePlayerKeys(playerKey)).viewKey, owl);
    await fromDungeonMaster(socket, await battleWith({ [await playerIdOf(playerKey)]: part }));
    await vi.waitFor(async () => expect(await lastView(onChange)).toEqual(owl));
  });

  it('keeps the last part on screen while the entry is null', async () => {
    const { socket, onChange } = await join(hello);
    const me = await playerIdOf(playerKey);
    const part = await sealView((await derivePlayerKeys(playerKey)).viewKey, owl);
    await fromDungeonMaster(socket, await battleWith({ [me]: part }));
    await fromDungeonMaster(socket, await battleWith({ [me]: null }));
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(2));
    expect(await lastView(onChange)).toEqual(owl);
  });

  it('says a part is awaited while the entry is null and none has opened', async () => {
    const { socket, onChange } = await join(hello);
    await fromDungeonMaster(socket, await battleWith({ [await playerIdOf(playerKey)]: null }));
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.lastCall![0]).toEqual(
      expect.objectContaining({ view: null, viewAwaited: true }),
    );
    await fromDungeonMaster(socket, await battleWith({}));
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(2));
    expect(onChange.mock.lastCall![0].viewAwaited).toBe(false);
  });

  it('falls back to the Shared Battle once the entry is gone', async () => {
    const { socket, onChange } = await join(hello);
    const part = await sealView((await derivePlayerKeys(playerKey)).viewKey, owl);
    await fromDungeonMaster(socket, await battleWith({ [await playerIdOf(playerKey)]: part }));
    await fromDungeonMaster(socket, await battleWith({ someoneElse: null }));
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(2));
    expect(await lastView(onChange)).toBeNull();
  });

  it('is gone once the Dungeon Master stops sharing, hidden Creatures and all', async () => {
    const { socket, onChange } = await join(hello);
    const part = await sealView((await derivePlayerKeys(playerKey)).viewKey, owl);
    await fromDungeonMaster(socket, await battleWith({ [await playerIdOf(playerKey)]: part }));
    await fromDungeonMaster(socket, { type: 'stopped' });
    await vi.waitFor(() =>
      expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'stopped' })),
    );
    expect(await lastView(onChange)).toBeNull();
  });

  it("is never another Player's", async () => {
    const { socket, onChange } = await join(hello);
    const theirs = await sealView((await derivePlayerKeys(generatePlayerKey())).viewKey, owl);
    await fromDungeonMaster(socket, await battleWith({ [await playerIdOf(playerKey)]: theirs }));
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(await lastView(onChange)).toBeNull();
  });
});

describe('A message that fails its check', () => {
  const hello = () => ({ playerKey, counter: 0, displayName: 'Alice' });
  const goblin = {
    id: 0,
    name: 'Goblin',
    alive: true,
    conditions: [],
    notes: [],
    shownToPlayers: true,
    hitPointsShownToPlayers: false,
  };
  const withGoblin = (name: string) => ({
    ...battle,
    battle: { ...battle.battle, creatures: [{ ...goblin, name }] },
  });
  const last = (onChange: ReturnType<typeof vi.fn>) => onChange.mock.lastCall![0];

  it.each([
    ['of the wrong shape', { ...battle, battle: { ...battle.battle, round: 'two' } }],
    ['with a count past its bound', withGoblin('x'.repeat(51))],
    ['of a kind it does not know', { type: 'party' }],
  ])(
    'is dropped when %s, keeping the last good Shared Battle and the connection',
    async (_, bad) => {
      const { socket, onChange } = await join(hello);
      await fromDungeonMaster(socket, withGoblin('Goblin'));
      await vi.waitFor(() => expect(last(onChange).battle?.creatures[0].name).toBe('Goblin'));
      const close = vi.spyOn(socket, 'close');
      await fromDungeonMaster(socket, bad);
      await vi.waitFor(() => expect(last(onChange).droppedUpdate).toBe(true));
      expect(last(onChange)).toMatchObject({ status: 'live' });
      expect(last(onChange).battle.creatures[0].name).toBe('Goblin');
      expect(close).not.toHaveBeenCalled();
    },
  );

  it('is followed by a good one, which updates the view and clears the line', async () => {
    const { socket, onChange } = await join(hello);
    await fromDungeonMaster(socket, withGoblin('Goblin'));
    await fromDungeonMaster(socket, { ...battle, battle: 'nothing' });
    await vi.waitFor(() => expect(last(onChange).droppedUpdate).toBe(true));
    await fromDungeonMaster(socket, withGoblin('Hobgoblin'));
    await vi.waitFor(() => expect(last(onChange).battle.creatures[0].name).toBe('Hobgoblin'));
    expect(last(onChange).droppedUpdate).toBe(false);
  });

  it("keeps the last Controller View when the Player's part fails", async () => {
    const { socket, onChange } = await join(hello);
    const me = await playerIdOf(playerKey);
    const { viewKey } = await derivePlayerKeys(playerKey);
    const owl = { creatures: [{ ...goblin, id: 1, name: 'Owl', shownToPlayers: false }] };
    await fromDungeonMaster(socket, {
      ...battle,
      controllers: { [me]: await sealView(viewKey, owl) },
    });
    await vi.waitFor(() => expect(last(onChange).view).toEqual(owl));
    const huge = { creatures: [{ ...owl.creatures[0], totalSpellSlots: { '1st': 1e9 } }] };
    await fromDungeonMaster(socket, {
      ...battle,
      controllers: { [me]: await sealView(viewKey, huge as never) },
    });
    await vi.waitFor(() => expect(last(onChange).droppedUpdate).toBe(true));
    expect(last(onChange).view).toEqual(owl);
  });

  it('says the link is fine when a message before any Battle opens but fails its check', async () => {
    const { socket, onChange } = await join(hello);
    await fromDungeonMaster(socket, { type: 'party' });
    await vi.waitFor(() => expect(last(onChange).droppedUpdate).toBe(true));
    expect(last(onChange).status).not.toBe('unreadable');
    fromRelay(socket, { type: 'dungeon-master-away' });
    await vi.waitFor(() => expect(last(onChange).status).toBe('waiting'));
  });

  it("drops relay text that isn't its own message, and says an update couldn't be read", async () => {
    const { socket, onChange } = await join(hello);
    await fromDungeonMaster(socket, battle);
    await vi.waitFor(() => expect(last(onChange).status).toBe('live'));
    socket.dispatchEvent(new MessageEvent('message', { data: 'not JSON' }));
    fromRelay(socket, { type: 'something-else' });
    await vi.waitFor(() => expect(last(onChange).droppedUpdate).toBe(true));
    expect(last(onChange).status).toBe('live');
  });
});
describe("A Controller's intent", () => {
  const hello = () => ({ playerKey, counter: 0, displayName: 'Alice' });
  const damage = { op: 'damage', creatureId: 4, amount: 7 } as const;

  async function intentsSent(socket: InstanceType<typeof FakeSocket>) {
    const key = await deriveBattleKey(secret);
    const intentKey = (await derivePlayerKeys(playerKey)).intentKey;
    const frames = await Promise.all(socket.sent.map((bytes) => openPlayerFrame(key, bytes)));
    const inner = frames.flatMap((frame) => (frame?.type === 'intent' ? [frame] : []));
    return Promise.all(
      inner.map(async ({ playerId, inner: sealed }) => ({
        playerId,
        ...(await openIntent(intentKey, sealed)),
      })),
    );
  }

  async function live() {
    const takeNextCounter = vi.fn(() => 7);
    const joined = await join(hello, takeNextCounter);
    joined.socket.open();
    await fromDungeonMaster(joined.socket, battle);
    await vi.waitFor(() =>
      expect(joined.onChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'live' })),
    );
    return { ...joined, takeNextCounter };
  }

  it('goes to the Dungeon Master sealed twice, with a counter taken for it', async () => {
    const { socket, session, takeNextCounter } = await live();
    expect(session.sendIntent(damage)).toBe(true);
    await vi.waitFor(async () =>
      expect(await intentsSent(socket)).toEqual([
        { playerId: await playerIdOf(playerKey), counter: 7, intent: damage },
      ]),
    );
    expect(takeNextCounter).toHaveBeenCalledTimes(1);
  });

  it('is neither sent nor kept while the Dungeon Master is away, and spends no counter', async () => {
    const { socket, session, takeNextCounter, onChange } = await live();
    fromRelay(socket, { type: 'dungeon-master-away' });
    await vi.waitFor(() =>
      expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'waiting' })),
    );
    expect(session.sendIntent(damage)).toBe(false);
    await fromDungeonMaster(socket, battle);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(await intentsSent(socket)).toEqual([]);
    expect(takeNextCounter).not.toHaveBeenCalled();
  });

  it('is not sent before the battle has arrived', async () => {
    const takeNextCounter = vi.fn(() => 1);
    const { socket, session } = await join(hello, takeNextCounter);
    socket.open();
    expect(session.sendIntent(damage)).toBe(false);
    expect(takeNextCounter).not.toHaveBeenCalled();
  });
});

describe("The Dungeon Master's message version", () => {
  const hello = () => ({ playerKey, counter: 0, displayName: 'Alice' });
  const damage = { op: 'damage', creatureId: 4, amount: 7 } as const;

  async function receive(message: object) {
    const joined = await join(hello);
    joined.socket.open();
    await fromDungeonMaster(joined.socket, message);
    await vi.waitFor(() =>
      expect(joined.onChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'live' })),
    );
    return { ...joined, state: joined.onChange.mock.lastCall![0] };
  }

  it('matches this Player', async () => {
    const { state } = await receive(battle);
    expect(state.versionMismatch).toBeNull();
  });

  it('is newer than this Player: the Player must reload', async () => {
    const { state, session } = await receive({ ...battle, version: MESSAGE_VERSION + 1 });
    expect(state.versionMismatch).toBe('playerBehind');
    expect(session.sendIntent(damage)).toBe(false);
  });

  it.each([
    ['older', { ...battle, version: MESSAGE_VERSION - 1 }],
    ['missing, from before versions', { type: 'battle', battle: battle.battle }],
  ])('is %s: the Dungeon Master must reload', async (_, message) => {
    const { state, session } = await receive(message);
    expect(state.versionMismatch).toBe('dungeonMasterBehind');
    expect(state.battle).toEqual(battle.battle);
    expect(session.sendIntent(damage)).toBe(false);
  });
});
