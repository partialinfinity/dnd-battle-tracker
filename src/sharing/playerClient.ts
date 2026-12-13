// A Player's side of sharing: a read-only connection to one Shared Battle,
// holding the last Shared Battle received. It sends nothing. What the
// Dungeon Master sends arrives sealed, and only the Battle Key from the share
// link opens it (ADR 0003).

import { PartySocket } from 'partysocket';
import { importBattleKey, openMessage } from './battleKey';
import { RELAY_PARTY, RELAY_PREFIX, RELAY_PROTOCOL } from './protocol';
import type { DungeonMasterMessage, RelayToPlayerMessage, SharedBattle } from './protocol';

export type PlayerStatus =
  | 'connecting'
  | 'live'
  | 'waiting'
  | 'stopped'
  | 'unreachable'
  /** A message the Battle Key can't open: a wrong key, or tampering. */
  | 'unreadable';

export type PlayerSessionState = { status: PlayerStatus; battle: SharedBattle | null };

export type PlayerOptions = {
  host: string;
  protocol: 'ws' | 'wss';
  battleId: string;
  /** The Battle Key, as the share link carries it. */
  battleKey: string;
  onChange: (state: PlayerSessionState) => void;
};

export type PlayerSession = {
  /** Try again after giving up. */
  retry: () => void;
  close: () => void;
};

export const MAX_RECONNECTION_DELAY_MS = 60 * 1000;
export const GIVE_UP_AFTER_MS = 60 * 60 * 1000;

export function connectPlayer({
  host,
  protocol,
  battleId,
  battleKey,
  onChange,
}: PlayerOptions): PlayerSession {
  let state: PlayerSessionState = { status: 'connecting', battle: null };
  let giveUpTimer: ReturnType<typeof setTimeout> | undefined;
  const key = importBattleKey(battleKey);
  // Opening takes a moment: messages wait in line, so they're handled in order.
  let handling: Promise<void> = Promise.resolve();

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

  socket.addEventListener('open', () => {
    clearTimeout(giveUpTimer);
    giveUpTimer = undefined;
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
    const battleKeyReady = await key;
    const text = battleKeyReady && (await openMessage(battleKeyReady, new Uint8Array(data)));
    if (!text) {
      update({ status: 'unreadable' });
      return null;
    }
    return JSON.parse(text) as DungeonMasterMessage;
  }

  function handle(message: DungeonMasterMessage | RelayToPlayerMessage | null) {
    switch (message?.type) {
      case 'battle':
        update({ status: 'live', battle: message.battle });
        break;
      case 'suspended':
        update({ status: 'waiting' });
        break;
      // Only the relay's word: it doesn't make an unreadable Battle readable.
      case 'dungeon-master-away':
        if (state.status !== 'unreadable') update({ status: 'waiting' });
        break;
      case 'stopped':
        clearTimeout(giveUpTimer);
        socket.close();
        update({ status: 'stopped' });
        break;
      default:
    }
  }

  socket.addEventListener('message', ({ data }) => {
    handling = handling.then(async () => handle(await read(data))).catch(() => {});
  });

  armGiveUp();

  return {
    retry() {
      update({ status: 'connecting' });
      armGiveUp();
      socket.reconnect();
    },
    close() {
      clearTimeout(giveUpTimer);
      socket.close();
    },
  };
}
