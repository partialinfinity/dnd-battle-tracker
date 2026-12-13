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
import { deriveIntentKey, sealHello, sealIntent } from './playerMessages';
import { playerIdOf } from './playerIdentity';
import type { PlayerId } from './playerIdentity';
import { deriveViewKey, openView } from './controllerViews';
import type { PlayerHello } from './playerMessages';
import { RELAY_PARTY, RELAY_PREFIX, RELAY_PROTOCOL } from './protocol';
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

export type PlayerSessionState = {
  status: PlayerStatus;
  battle: SharedBattle | null;
  /** What the Player sees of the Creatures they Control, or null if none. */
  view: ControllerView | null;
  /** They hold Control, but no part has opened yet: the Dungeon Master awaits their hello. */
  viewAwaited: boolean;
};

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
   * while live: with the Dungeon Master away, nothing is sent or kept. False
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
  };
  // Who this Player is, to find and open their own part.
  let me: Promise<{ playerId: PlayerId; viewKey: CryptoKey; intentKey: CryptoKey }> | undefined;
  const myself = () => {
    me ??= (async () => {
      const { playerKey } = hello();
      return {
        playerId: await playerIdOf(playerKey),
        viewKey: await deriveViewKey(playerKey),
        intentKey: await deriveIntentKey(playerKey),
      };
    })();
    return me;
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

  // The relay's own message is the only one in plaintext. Anything else in
  // plaintext isn't from the Dungeon Master, so it is dropped.
  async function read(data: unknown): Promise<DungeonMasterMessage | RelayToPlayerMessage | null> {
    if (typeof data === 'string') {
      const message = JSON.parse(data) as RelayToPlayerMessage;
      return message.type === 'dungeon-master-away' ? message : null;
    }
    if (!(data instanceof ArrayBuffer)) return null;
    const openingKey = await key;
    const text = openingKey && (await openMessage(openingKey, new Uint8Array(data)));
    if (!text) {
      update({ status: 'unreadable' });
      return null;
    }
    return JSON.parse(text) as DungeonMasterMessage;
  }

  // A missing entry means Control has ended; null, or a part that doesn't
  // open, keeps the last view (ADR 0004).
  async function viewIn(
    controllers: ControllerParts | undefined,
  ): Promise<Pick<PlayerSessionState, 'view' | 'viewAwaited'>> {
    const { playerId, viewKey } = await myself();
    if (!controllers || !Object.hasOwn(controllers, playerId)) {
      return { view: null, viewAwaited: false };
    }
    const part = controllers[playerId];
    const view = (part ? await openView(viewKey, part) : null) ?? state.view;
    return { view, viewAwaited: view === null };
  }

  async function handle(message: DungeonMasterMessage | RelayToPlayerMessage | null) {
    switch (message?.type) {
      case 'battle':
        if (helloDue) sayHello();
        helloDue = false;
        update({ status: 'live', battle: message.battle, ...(await viewIn(message.controllers)) });
        break;
      case 'suspended':
        helloDue = true;
        update({ status: 'waiting' });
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
        update({ status: 'stopped', view: null, viewAwaited: false });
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
      if (state.status !== 'live' || socket.readyState !== WebSocket.OPEN) return false;
      const counter = takeNextCounter();
      sending(async () => {
        const [sealingKey, { playerId, intentKey }] = await Promise.all([key, myself()]);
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
