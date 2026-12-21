// The Dungeon Master's side of sharing: the lazy-loaded sharing chunk. It
// publishes the Shared Battle to the relay, sealed with the Battle Key so the
// relay can't read it (ADR 0003), and hears Players' sealed frames (ADR 0004).
// It shows the relay the secret's proof in the connection request; the secret
// itself never leaves the device.

import { PartySocket } from 'partysocket';
import { deriveProof } from './battleId';
import type { Secret } from './secret';
import { deriveBattleKey, sealMessage } from './battleKey';
import { inOrder } from './inOrder';
import { openIntent, openPlayerFrame } from './playerMessages';
import { derivePlayerKeys, type PlayerKeys } from './playerKeys';
import { intentRate } from './intentRate';
import type { OpenedHello, OpenedIntent } from './playerMessages';
import { projectControllerViews, projectSharedBattle } from './projection';
import { readRelayToDungeonMaster } from './messageSchema';
import { sealView } from './controllerViews';
import type { PlayerId } from './playerIdentity';
import type { Battle } from './projection';
import {
  LIMITS,
  PROOF_PROTOCOL_PREFIX,
  RELAY_PARTY,
  MESSAGE_VERSION,
  RELAY_PREFIX,
  RELAY_PROTOCOL,
} from './protocol';
import type {
  ControllerParts,
  ControllerView,
  DungeonMasterMessage,
  RelayToDungeonMasterMessage,
  SharedBattle,
} from './protocol';

/** A message waiting to be sealed: a battle still holds each Controller's view in the clear. */
type Outgoing =
  | { type: 'battle'; battle: SharedBattle; views: Record<PlayerId, ControllerView> }
  | Exclude<DungeonMasterMessage, { type: 'battle' }>;

export type DungeonMasterStatus =
  | 'connecting'
  | 'connected'
  | 'unreachable'
  | 'moved'
  /** The relay closed the connection for going over its limits. */
  | 'refused'
  /** The Shared Battle is over the relay's size limit, or can't be sealed, so it isn't sent. */
  | 'tooBig';

export type DungeonMasterOptions = {
  host: string;
  protocol: 'ws' | 'wss';
  battleId: string;
  secret: Secret;
  onStatus: (status: DungeonMasterStatus) => void;
  /** A Player's hello: who they are, and their key. */
  onHello?: (hello: OpenedHello) => void;
  /** A Controller's intent, past both seals. Whether to apply it is the caller's to decide. */
  onIntent?: (playerId: PlayerId, opened: OpenedIntent) => void;
  /** The clock intents are counted by: for tests. */
  now?: () => number;
};

export type DungeonMasterConnection = {
  /** Publish the Battle as it is now. Unchanged Shared Battles aren't sent again. */
  publish: (battle: Battle) => void;
  /** Tell Players the Battle is Suspended, then disconnect. */
  suspend: () => Promise<void>;
  /** Tell Players the Battle is no longer shared, then disconnect. */
  stop: () => Promise<void>;
  /** Forget a Player's key: the roster has dropped them, and they Control nothing (ADR 0004). */
  forget: (playerId: PlayerId) => void;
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
  onHello = () => {},
  onIntent = () => {},
  now,
}: DungeonMasterOptions): DungeonMasterConnection {
  let latest: Outgoing | null = null;
  let latestJson = '';
  let pending: Outgoing | null = null;
  let lastSentAt = -Infinity;
  // A message is being sealed or waiting its turn: newer ones wait in pending.
  let onItsWay = false;
  let sendTimer: ReturnType<typeof setTimeout> | undefined;
  let unreachableTimer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  const opened: (() => void)[] = [];
  const key = deriveBattleKey(secret);
  const proof = deriveProof(secret);
  const sending = inOrder();
  // Players' frames are handled in the order they arrived.
  const hearing = inOrder();
  // The keys each Player's hello gave, for their part and their intents: held
  // in memory only, never saved (ADR 0004).
  const playerKeys = new Map<PlayerId, { playerKey: string; keys: Promise<PlayerKeys> }>();
  // At most 5 intents a second for each Player ID, however many connections carry them (ADR 0008).
  const withinRate = intentRate(now);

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
  socket.binaryType = 'arraybuffer';

  const isOpen = () => socket.readyState === WebSocket.OPEN;
  const rateWait = () => lastSentAt + MIN_INTERVAL_MS - Date.now();

  // Sealing starts now; the message goes once it is sealed, after any before
  // it, and no sooner than the rate allows after the last one went. Sealing
  // takes longer for some messages than others, so the rate counts from each
  // send. The size limit is the relay's, so it is the ciphertext's.
  async function sendNow(message: Outgoing): Promise<void> {
    onItsWay = true;
    // A Battle that can't be sealed can't be sent either: say so, as for one too big.
    const sealed = seal(message).catch(() => null);
    await sending(async () => {
      const bytes = await sealed;
      if (!bytes || bytes.byteLength > LIMITS.maxMessageBytes) {
        onStatus('tooBig');
        return;
      }
      const wait = rateWait();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      if (!isOpen()) return;
      socket.send(bytes);
      lastSentAt = Date.now();
    });
    onItsWay = false;
    if (!closed && !sendTimer) flush();
  }

  // Every part is sealed afresh with each battle message: null for a
  // Controller whose Player key isn't known yet.
  async function sealParts(views: Record<PlayerId, ControllerView>): Promise<ControllerParts> {
    const parts = await Promise.all(
      Object.entries(views).map(async ([playerId, view]) => {
        const known = playerKeys.get(playerId);
        return [playerId, known ? await sealView((await known.keys).viewKey, view) : null] as const;
      }),
    );
    return Object.fromEntries(parts);
  }

  async function seal(message: Outgoing): Promise<Uint8Array<ArrayBuffer>> {
    const battleKey = await key;
    const sent: DungeonMasterMessage =
      message.type === 'battle'
        ? {
            type: 'battle',
            version: MESSAGE_VERSION,
            battle: message.battle,
            controllers: await sealParts(message.views),
          }
        : message;
    return sealMessage(battleKey, JSON.stringify(sent));
  }

  function flush() {
    sendTimer = undefined;
    if (!pending || onItsWay || !isOpen()) return;
    const wait = rateWait();
    if (wait > 0) {
      sendTimer = setTimeout(flush, wait);
      return;
    }
    sendNow(pending);
    pending = null;
  }

  // The newest message replaces any not yet sent: every update is whole.
  function queue(message: Outgoing) {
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

  function hearRelay(message: RelayToDungeonMasterMessage) {
    if (message.type === 'snapshot-request' && latest) queue(latest);
    if (message.type === 'moved') {
      close();
      onStatus('moved');
    }
  }

  // A Player's frame that doesn't open is dropped without a word: so is an
  // intent from a Player whose hello hasn't arrived, or that their key didn't seal.
  async function hearPlayer(bytes: Uint8Array) {
    const frame = await openPlayerFrame(await key, bytes);
    if (!frame || closed) return;
    if (frame.type === 'hello') {
      learnKey(frame);
      onHello(frame);
      return;
    }
    const known = playerKeys.get(frame.playerId);
    if (!known) return;
    const opened = await openIntent((await known.keys).intentKey, frame.inner);
    // Counted once opened, before Control is checked: one dropped here never
    // raises the high-water mark, so its counter can still apply later.
    if (opened && !closed && withinRate(frame.playerId)) onIntent(frame.playerId, opened);
  }

  // A Controller's part goes out sealed as soon as their key is known.
  function learnKey({ playerId, playerKey }: OpenedHello) {
    if (playerKeys.get(playerId)?.playerKey === playerKey) return;
    playerKeys.set(playerId, { playerKey, keys: derivePlayerKeys(playerKey) });

    if (latest?.type === 'battle' && Object.hasOwn(latest.views, playerId)) queue(latest);
  }

  // Text is the relay's; binary, a Player's (ADR 0004).
  socket.addEventListener('message', ({ data }) => {
    if (typeof data === 'string') {
      // Checked like everything from outside (ADR 0009): anything else is dropped.
      const message = readRelayToDungeonMaster(data);
      if (message) hearRelay(message);
    } else if (data instanceof ArrayBuffer) hearing(() => hearPlayer(new Uint8Array(data)));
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
  async function finish(message: Outgoing) {
    if (closed) return;
    pending = null;
    clearTimeout(sendTimer);
    if (await whenOpen()) await sendNow(message);
    close();
  }

  onStatus('connecting');

  return {
    publish(battle) {
      if (closed) return;
      const shared = projectSharedBattle({ ...battle, battleId });
      const views = projectControllerViews(battle);
      const json = JSON.stringify([shared, views]);
      if (json === latestJson) return;
      latest = { type: 'battle', battle: shared, views };
      latestJson = json;
      queue(latest);
    },
    suspend: () => finish({ type: 'suspended' }),
    stop: () => finish({ type: 'stopped' }),
    forget: (playerId) => {
      playerKeys.delete(playerId);
    },
  };
}
