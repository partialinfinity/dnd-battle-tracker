import { connectPlayer } from './playerClient';
import { deriveBattleKey, deriveBattleKeyText, sealMessage } from './battleKey';
import { generateSecret } from './secret';
import { openPlayerFrame } from './playerMessages';
import type { PlayerHello } from './playerMessages';
import { generatePlayerKey } from './playerIdentity';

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

async function join(hello: () => PlayerHello) {
  const battleKey = await deriveBattleKeyText(secret);
  const onChange = vi.fn();
  const session = connectPlayer({
    host: 'relay.example',
    protocol: 'wss',
    battleId: 'B'.repeat(52),
    battleKey,
    hello,
    onChange,
  });
  return { socket: sockets[sockets.length - 1], session, onChange };
}

async function hellosSent(socket: InstanceType<typeof FakeSocket>) {
  const key = await deriveBattleKey(secret);
  const opened = await Promise.all(socket.sent.map((bytes) => openPlayerFrame(key, bytes)));
  return opened.map((frame) => frame?.displayName);
}

async function fromDungeonMaster(socket: InstanceType<typeof FakeSocket>, message: unknown) {
  const sealed = await sealMessage(await deriveBattleKey(secret), JSON.stringify(message));
  socket.dispatchEvent(new MessageEvent('message', { data: sealed.buffer }));
}

const fromRelay = (socket: InstanceType<typeof FakeSocket>, message: unknown) =>
  socket.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(message) }));

const battle = { type: 'battle', battle: { round: 1, creatures: [], activeCreatureId: null } };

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
