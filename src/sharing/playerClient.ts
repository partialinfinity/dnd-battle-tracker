// A Player's side of sharing: a read-only connection to one Shared Battle,
// holding the last Shared Battle received. It sends nothing.

import { PartySocket } from 'partysocket';
import { RELAY_PARTY, RELAY_PREFIX, RELAY_PROTOCOL } from './protocol';
import type { RelayToPlayerMessage, SharedBattle } from './protocol';

export type PlayerStatus = 'connecting' | 'live' | 'waiting' | 'stopped' | 'unreachable';

export type PlayerSessionState = { status: PlayerStatus; battle: SharedBattle | null };

export type PlayerOptions = {
  host: string;
  protocol: 'ws' | 'wss';
  battleId: string;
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
  onChange,
}: PlayerOptions): PlayerSession {
  let state: PlayerSessionState = { status: 'connecting', battle: null };
  let giveUpTimer: ReturnType<typeof setTimeout> | undefined;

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

  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data) as RelayToPlayerMessage;
    switch (message.type) {
      case 'battle':
        update({ status: 'live', battle: message.battle });
        break;
      case 'suspended':
      case 'dungeon-master-away':
        update({ status: 'waiting' });
        break;
      case 'stopped':
        clearTimeout(giveUpTimer);
        socket.close();
        update({ status: 'stopped' });
        break;
      default:
    }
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
