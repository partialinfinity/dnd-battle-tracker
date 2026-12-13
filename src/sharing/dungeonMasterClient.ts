// The Dungeon Master's side of sharing: the lazy-loaded sharing chunk. It
// publishes the Shared Battle to the relay, sealed with the Battle Key so the
// relay can't read it (ADR 0003). It shows the relay the secret's proof in the
// connection request; the secret itself never leaves the device.

import { PartySocket } from 'partysocket';
import { deriveProof } from './battleId';
import { deriveBattleKeyText, importBattleKey, sealMessage } from './battleKey';
import { projectSharedBattle } from './projection';
import type { Battle } from './projection';
import {
  LIMITS,
  PROOF_PROTOCOL_PREFIX,
  RELAY_PARTY,
  RELAY_PREFIX,
  RELAY_PROTOCOL,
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
// Unsealed data (1003) isn't sent, but is refused as surely.
const REFUSED_CLOSE_CODES = [1003, 1008, 1009];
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
  const key = deriveBattleKeyText(secret).then(importBattleKey);
  const proof = deriveProof(secret);
  // Sealing takes a moment: messages wait in line, so they go out in order.
  let sending: Promise<void> = Promise.resolve();

  const socket = new PartySocket({
    host,
    protocol,
    prefix: RELAY_PREFIX,
    party: RELAY_PARTY,
    room: battleId,
    // Asked for on each connect: the first waits for the proof to be derived.
    protocols: async () => [RELAY_PROTOCOL, `${PROOF_PROTOCOL_PREFIX}${await proof}`],
    // Messages sent while disconnected are dropped: the relay asks for a
    // snapshot when it has Players to send one to.
    maxEnqueuedMessages: 0,
    shouldReconnectOnClose: ({ code }) =>
      code !== MOVED_CLOSE_CODE && !REFUSED_CLOSE_CODES.includes(code),
  });

  const isOpen = () => socket.readyState === WebSocket.OPEN;
  const rateWait = () => lastSentAt + MIN_INTERVAL_MS - Date.now();

  // The rate counts from now; the message goes once it is sealed, after any
  // still being sealed. The size limit is the relay's, so it is the ciphertext's.
  function sendNow(message: DungeonMasterMessage): Promise<void> {
    lastSentAt = Date.now();
    const sealed = key.then((battleKey) => sealMessage(battleKey!, JSON.stringify(message)));
    sending = sending
      .then(async () => {
        const bytes = await sealed;
        if (bytes.byteLength > LIMITS.maxMessageBytes) {
          onStatus('tooBig');
          return;
        }
        if (isOpen()) socket.send(bytes);
      })
      // A message that can't be sealed is dropped, not the ones after it.
      .catch(() => {});
    return sending;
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
      if (isOpen()) await sendNow(message);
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
