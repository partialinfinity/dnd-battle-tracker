// The Dungeon Master's side of sharing: the lazy-loaded sharing chunk. It
// publishes the Shared Battle to the relay, proving the Dungeon Master secret
// in the connection request, never in the share link.

import { PartySocket } from 'partysocket';
import { projectSharedBattle } from './projection';
import type { Battle } from './projection';
import {
  LIMITS,
  RELAY_PARTY,
  RELAY_PREFIX,
  RELAY_PROTOCOL,
  SECRET_PROTOCOL_PREFIX,
} from './protocol';
import type { DungeonMasterMessage, RelayToDungeonMasterMessage, SharedBattle } from './protocol';

export type DungeonMasterStatus =
  | 'connecting'
  | 'connected'
  | 'unreachable'
  | 'moved'
  /** The relay closed the connection for going over its limits. */
  | 'refused'
  /** The Shared Battle is over the relay's size limit, so it isn't sent. */
  | 'tooBig';

export type DungeonMasterOptions = {
  host: string;
  protocol: 'ws' | 'wss';
  battleId: string;
  secret: string;
  onStatus: (status: DungeonMasterStatus) => void;
};

export type DungeonMasterConnection = {
  /** Publish the Battle as it is now. Unchanged Shared Battles aren't sent again. */
  publish: (battle: Battle) => void;
  /** Tell Players the Battle is Suspended, then disconnect. */
  suspend: () => Promise<void>;
  /** Tell Players the Battle is no longer shared, then disconnect. */
  stop: () => Promise<void>;
};

// Below the relay's rate even with a snapshot answer in the same second.
const MIN_INTERVAL_MS = Math.ceil(1000 / (LIMITS.maxMessagesPerSecond - 1));
const MOVED_CLOSE_CODE = 4001;
// The relay's closes for a message too big (1009) or too many (1008): trying
// again would only be closed again.
const REFUSED_CLOSE_CODES = [1008, 1009];
const encoder = new TextEncoder();
// A brief drop isn't worth worrying the Dungeon Master about.
const UNREACHABLE_AFTER_MS = 3000;
// How long a final message waits for the relay before giving up.
const FINAL_MESSAGE_TIMEOUT_MS = 5000;

export function connectDungeonMaster({
  host,
  protocol,
  battleId,
  secret,
  onStatus,
}: DungeonMasterOptions): DungeonMasterConnection {
  let latest: SharedBattle | null = null;
  let latestJson = '';
  let pending: DungeonMasterMessage | null = null;
  let lastSentAt = -Infinity;
  let sendTimer: ReturnType<typeof setTimeout> | undefined;
  let unreachableTimer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  const opened: (() => void)[] = [];

  const socket = new PartySocket({
    host,
    protocol,
    prefix: RELAY_PREFIX,
    party: RELAY_PARTY,
    room: battleId,
    protocols: [RELAY_PROTOCOL, `${SECRET_PROTOCOL_PREFIX}${secret}`],
    // Messages sent while disconnected are dropped: the relay asks for a
    // snapshot when it has Players to send one to.
    maxEnqueuedMessages: 0,
    shouldReconnectOnClose: ({ code }) =>
      code !== MOVED_CLOSE_CODE && !REFUSED_CLOSE_CODES.includes(code),
  });

  const isOpen = () => socket.readyState === WebSocket.OPEN;
  const rateWait = () => lastSentAt + MIN_INTERVAL_MS - Date.now();

  function sendNow(message: DungeonMasterMessage) {
    const json = JSON.stringify(message);
    if (encoder.encode(json).byteLength > LIMITS.maxMessageBytes) {
      onStatus('tooBig');
      return;
    }
    socket.send(json);
    lastSentAt = Date.now();
  }

  function flush() {
    sendTimer = undefined;
    if (!pending || !isOpen()) return;
    const wait = rateWait();
    if (wait > 0) {
      sendTimer = setTimeout(flush, wait);
      return;
    }
    sendNow(pending);
    pending = null;
  }

  // The newest message replaces any not yet sent: every update is whole.
  function queue(message: DungeonMasterMessage) {
    pending = message;
    if (!sendTimer) flush();
  }

  function close() {
    closed = true;
    clearTimeout(sendTimer);
    clearTimeout(unreachableTimer);
    socket.close();
  }

  socket.addEventListener('open', () => {
    clearTimeout(unreachableTimer);
    unreachableTimer = undefined;
    onStatus('connected');
    opened.splice(0).forEach((resolve) => resolve());
    flush();
  });

  socket.addEventListener('close', ({ code }) => {
    if (closed || code === MOVED_CLOSE_CODE) return;
    if (REFUSED_CLOSE_CODES.includes(code)) {
      close();
      onStatus('refused');
      return;
    }
    if (!unreachableTimer) {
      unreachableTimer = setTimeout(() => onStatus('unreachable'), UNREACHABLE_AFTER_MS);
    }
  });

  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data) as RelayToDungeonMasterMessage;
    if (message.type === 'snapshot-request' && latest) queue({ type: 'battle', battle: latest });
    if (message.type === 'moved') {
      close();
      onStatus('moved');
    }
  });

  function whenOpen(): Promise<boolean> {
    if (isOpen()) return Promise.resolve(true);
    return new Promise((resolve) => {
      const timeout = setTimeout(() => resolve(false), FINAL_MESSAGE_TIMEOUT_MS);
      opened.push(() => {
        clearTimeout(timeout);
        resolve(true);
      });
    });
  }

  // Send one last message as soon as the rate allows, then disconnect.
  async function finish(message: DungeonMasterMessage) {
    if (closed) return;
    pending = null;
    clearTimeout(sendTimer);
    if (await whenOpen()) {
      const wait = rateWait();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      if (isOpen()) sendNow(message);
    }
    close();
  }

  onStatus('connecting');

  return {
    publish(battle) {
      if (closed) return;
      const shared = projectSharedBattle({ ...battle, battleId });
      const json = JSON.stringify(shared);
      if (json === latestJson) return;
      latest = shared;
      latestJson = json;
      queue({ type: 'battle', battle: shared });
    },
    suspend: () => finish({ type: 'suspended' }),
    stop: () => finish({ type: 'stopped' }),
  };
}
