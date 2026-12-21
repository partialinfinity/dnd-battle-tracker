// A Player's side of sharing: a connection to one Shared Battle, holding the
// last Shared Battle received. What the Dungeon Master sends arrives sealed,
// and only the Battle Key from the share link opens it (ADR 0003). The Player
// sends the Dungeon Master, alone, a sealed hello saying who they are
// (ADR 0004).

import { PartySocket } from 'partysocket';
import { importBattleKey, openMessage } from './battleKey';
import type { BattleKeyText } from './battleKey';
import type { BattleId } from './battleId';
import { inOrder } from './inOrder';
import { sealHello, sealIntent } from './playerMessages';
import { derivePlayerKeys, type PlayerKeys } from './playerKeys';
import { openView } from './controllerViews';
import { readDungeonMasterMessage, readRelayMessage } from './messageSchema';
import type { PlayerHello } from './playerMessages';
import { MESSAGE_VERSION, RELAY_PARTY, RELAY_PREFIX, RELAY_PROTOCOL } from './protocol';
import type {
  ControllerIntent,
  ControllerParts,
  ControllerView,
  DungeonMasterMessage,
  RelayToPlayerMessage,
  SharedBattle,
} from './protocol';

export type PlayerStatus =
  | 'connecting'
  | 'live'
  | 'waiting'
  | 'stopped'
  | 'unreachable'
  /** A message the Battle Key can't open: a wrong key, or tampering. */
  | 'unreadable';

/**
 * The Dungeon Master's build sends another MESSAGE_VERSION than this Player's
 * understands: the Player's is older, or the Dungeon Master's is.
 */
export type VersionMismatch = 'playerBehind' | 'dungeonMasterBehind';

export type PlayerSessionState = {
  status: PlayerStatus;
  battle: SharedBattle | null;
  /** What the Player sees of the Creatures they Control, or null if none. */
  view: ControllerView | null;
  /** They hold Control, but no part has opened yet: the Dungeon Master awaits their hello. */
  viewAwaited: boolean;
  /** Null while the versions match: otherwise the Player only watches, sending nothing. */
  versionMismatch: VersionMismatch | null;
  /**
   * The last update from the Dungeon Master couldn't be read, so it was
   * dropped: what is on screen is the last good one. Clears with the next.
   */
  droppedUpdate: boolean;
};

/** How a Dungeon Master's message version compares with this Player's. */
export function versionMismatch(version: number | undefined): VersionMismatch | null {
  if (version === MESSAGE_VERSION) return null;
  return typeof version === 'number' && version > MESSAGE_VERSION
    ? 'playerBehind'
    : 'dungeonMasterBehind';
}

export type PlayerOptions = {
  host: string;
  protocol: 'ws' | 'wss';
  battleId: BattleId;
  /** The Battle Key, as the share link carries it. */
  battleKey: BattleKeyText;
  /** The hello to send now: the Player's identity and display name as they are. */
  hello: () => PlayerHello;
  /** Counts up, and saves, before each intent (ADR 0004). */
  takeNextCounter: () => number;
  onChange: (state: PlayerSessionState) => void;
};

export type PlayerSession = {
  /** Try again after giving up. */
  retry: () => void;
  /** Introduce the Player again, after a new display name. */
  sayHello: () => void;
  /**
   * Ask the Dungeon Master for an edit to a Creature the Player Controls. Only
   * while live, and only while the versions match: otherwise nothing is sent or kept. False
   * when it wasn't sent.
   */
  sendIntent: (intent: ControllerIntent) => boolean;
  close: () => void;
};

export const MAX_RECONNECTION_DELAY_MS = 60 * 1000;
export const GIVE_UP_AFTER_MS = 60 * 60 * 1000;

export function connectPlayer({
  host,
  protocol,
  battleId,
  battleKey,
  hello,
  takeNextCounter,
  onChange,
}: PlayerOptions): PlayerSession {
  let state: PlayerSessionState = {
    status: 'connecting',
    battle: null,
    view: null,
    viewAwaited: false,
    versionMismatch: null,
    droppedUpdate: false,
  };
  // Who this Player is, to find and open their own part.
  let ownKeys: Promise<PlayerKeys> | undefined;
  const myKeys = () => {
    ownKeys ??= derivePlayerKeys(hello().playerKey);
    return ownKeys;
  };
  let giveUpTimer: ReturnType<typeof setTimeout> | undefined;
  // The Dungeon Master was away or Suspended, so hasn't heard the hello since
  // they came back: their first Battle after that brings it.
  let helloDue = false;
  const key = importBattleKey(battleKey);
  const handling = inOrder();
  // Intents leave in counter order: a later one overtaking would drop the earlier.
  const sending = inOrder();

  const update = (next: Partial<PlayerSessionState>) => {
    state = { ...state, ...next };
    onChange(state);
  };

  const socket = new PartySocket({
    host,
    protocol,
    prefix: RELAY_PREFIX,
    party: RELAY_PARTY,
    room: battleId,
    protocols: [RELAY_PROTOCOL],
    minReconnectionDelay: 1000,
    maxReconnectionDelay: MAX_RECONNECTION_DELAY_MS,
    reconnectionDelayGrowFactor: 1.5,
    maxEnqueuedMessages: 0,
  });
  socket.binaryType = 'arraybuffer';

  // An hour without reaching the relay: stop, and leave it to the Player.
  function armGiveUp() {
    if (giveUpTimer) return;
    giveUpTimer = setTimeout(() => {
      giveUpTimer = undefined;
      if (socket.readyState === WebSocket.OPEN) return;
      socket.close();
      update({ status: 'unreachable' });
    }, GIVE_UP_AFTER_MS);
  }

  // Sent only while connected, and dropped by the relay with the Dungeon
  // Master away: nothing queues.
  async function sayHello() {
    const sealingKey = await key;
    if (!sealingKey) return;
    const sealed = await sealHello(sealingKey, hello());
    if (socket.readyState === WebSocket.OPEN) socket.send(sealed);
  }

  socket.addEventListener('open', () => {
    clearTimeout(giveUpTimer);
    giveUpTimer = undefined;
    helloDue = false;
    sayHello();
  });

  socket.addEventListener('close', () => {
    if (state.status !== 'stopped' && state.status !== 'unreachable') armGiveUp();
  });

  // Nothing a single message holds can crash the Player Session: one that
  // doesn't parse, open or pass its check (ADR 0009) is dropped, and the last
  // good one stays on screen. The connection stays open.
  function dropped({ unopened = false } = {}) {
    // A message that won't open before any Battle has means the Battle Key is
    // likely the wrong one. One that opened but failed its check doesn't.
    if (unopened && state.battle === null) update({ status: 'unreadable' });
    else update({ droppedUpdate: true });
    return null;
  }

  // The relay's own message is the only one in plaintext. Anything else in
  // plaintext isn't from the Dungeon Master, so it is dropped.
  async function read(data: unknown): Promise<DungeonMasterMessage | RelayToPlayerMessage | null> {
    if (typeof data === 'string') return readRelayMessage(data) ?? dropped();
    if (!(data instanceof ArrayBuffer)) return null;
    const openingKey = await key;
    const text = openingKey && (await openMessage(openingKey, new Uint8Array(data)));
    if (!text) return dropped({ unopened: true });
    return readDungeonMasterMessage(text) ?? dropped();
  }

  // A missing entry means Control has ended; null, or a part that doesn't
  // open, keeps the last view (ADR 0004).
  async function viewIn(
    controllers: ControllerParts | undefined,
  ): Promise<Pick<PlayerSessionState, 'view' | 'viewAwaited' | 'droppedUpdate'>> {
    const { playerId, viewKey } = await myKeys();
    if (!controllers || !Object.hasOwn(controllers, playerId)) {
      return { view: null, viewAwaited: false, droppedUpdate: false };
    }
    const part = controllers[playerId];
    const opened = part ? await openView(viewKey, part) : null;
    const view = opened ?? state.view;
    // A part that's there but doesn't open or pass its check is dropped too.
    return { view, viewAwaited: view === null, droppedUpdate: !!part && opened === null };
  }

  async function handle(message: DungeonMasterMessage | RelayToPlayerMessage | null) {
    switch (message?.type) {
      case 'battle':
        if (helloDue) sayHello();
        helloDue = false;
        update({
          status: 'live',
          battle: message.battle,
          ...(await viewIn(message.controllers)),
          versionMismatch: versionMismatch(message.version),
        });
        break;
      case 'suspended':
        helloDue = true;
        update({ status: 'waiting', droppedUpdate: false });
        break;
      // Only the relay's word: it doesn't make an unreadable Battle readable.
      case 'dungeon-master-away':
        helloDue = true;
        if (state.status !== 'unreadable') update({ status: 'waiting' });
        break;
      case 'stopped':
        clearTimeout(giveUpTimer);
        socket.close();
        // Control ends with sharing: the part, hidden Creatures and all, goes too.
        update({ status: 'stopped', view: null, viewAwaited: false, droppedUpdate: false });
        break;
      default:
    }
  }

  socket.addEventListener('message', ({ data }) => {
    handling(async () => handle(await read(data)));
  });

  armGiveUp();

  return {
    retry() {
      update({ status: 'connecting' });
      armGiveUp();
      socket.reconnect();
    },
    sayHello() {
      sayHello();
    },
    sendIntent(intent) {
      if (state.status !== 'live' || state.versionMismatch || socket.readyState !== WebSocket.OPEN)
        return false;
      const counter = takeNextCounter();
      sending(async () => {
        const [sealingKey, { playerId, intentKey }] = await Promise.all([key, myKeys()]);
        if (!sealingKey) return;
        const sealed = await sealIntent(sealingKey, { playerId, intentKey, counter, intent });
        if (socket.readyState === WebSocket.OPEN) socket.send(sealed);
      });
      return true;
    },
    close() {
      clearTimeout(giveUpTimer);
      socket.close();
    },
  };
}
