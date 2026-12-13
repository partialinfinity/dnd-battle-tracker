// What a Player sends the Dungeon Master (ADR 0004), as binary frames the relay
// forwards to the Dungeon Master alone. Every frame is sealed under the Battle
// Key, so the relay reads nothing in it. Anything that doesn't open, or isn't
// one of these messages, is dropped without a word.

import { fromBase64Url, is256BitKeyText, toBase64Url } from './base64url';
import { openMessage, sealMessage } from './battleKey';
import { deriveFromPlayerKey } from './controllerViews';
import { isDisplayName, playerIdOf } from './playerIdentity';
import type { PlayerId, PlayerKeyText } from './playerIdentity';
import { CONTROLLER_OPS, type ControllerIntent } from './protocol';

/**
 * A Player introducing themselves. It carries no Player ID: the Dungeon
 * Master works it out from the key, so a hello can't claim someone else's.
 */
export type PlayerHello = {
  playerKey: PlayerKeyText;
  counter: number;
  displayName: string;
};

type HelloMessage = PlayerHello & { type: 'hello' };

/**
 * A Controller's intent, past its outer seal: who sent it, and the inner seal
 * that only their Player key opens (ADR 0004).
 */
type IntentMessage = { type: 'intent'; playerId: PlayerId; inner: string };

/** A frame from a Player, opened: a hello, or an intent still under its inner seal. */
/** A hello, opened: with the Player ID the Dungeon Master worked out. */
export type OpenedHello = HelloMessage & { playerId: PlayerId };

export type OpenedPlayerFrame = OpenedHello | IntentMessage;

/** What the inner seal holds. */
export type OpenedIntent = { counter: number; intent: ControllerIntent };

const INTENT_INFO = 'dnd-battle-tracker controller intent v1';

/** The key a Controller's intents are sealed under, inside the Battle Key's seal. */
export const deriveIntentKey = (playerKey: PlayerKeyText) =>
  deriveFromPlayerKey(playerKey, INTENT_INFO);

const isCounter = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;

function isHello(message: unknown): message is HelloMessage {
  const hello = message as HelloMessage | null;
  return (
    typeof hello === 'object' &&
    hello !== null &&
    hello.type === 'hello' &&
    is256BitKeyText(hello.playerKey) &&
    isCounter(hello.counter) &&
    isDisplayName(hello.displayName)
  );
}

export function sealHello(
  battleKey: CryptoKey,
  hello: PlayerHello,
): Promise<Uint8Array<ArrayBuffer>> {
  const message: HelloMessage = { type: 'hello', ...hello };
  return sealMessage(battleKey, JSON.stringify(message));
}

function isIntentMessage(message: unknown): message is IntentMessage {
  const intent = message as IntentMessage | null;
  return (
    typeof intent === 'object' &&
    intent !== null &&
    intent.type === 'intent' &&
    typeof intent.playerId === 'string' &&
    typeof intent.inner === 'string'
  );
}

/** Its shape only: whether its arguments hold is the Dungeon Master's to check, as it's applied. */
function isIntent(value: unknown): value is ControllerIntent {
  const intent = value as ControllerIntent | null;
  return (
    typeof intent === 'object' &&
    intent !== null &&
    CONTROLLER_OPS.includes(intent.op) &&
    Number.isSafeInteger(intent.creatureId)
  );
}

/** Sealed twice: the inner under the Player's intent key, the outer under the Battle Key. */
export async function sealIntent(
  battleKey: CryptoKey,
  {
    playerId,
    intentKey,
    counter,
    intent,
  }: { playerId: PlayerId; intentKey: CryptoKey; counter: number; intent: ControllerIntent },
): Promise<Uint8Array<ArrayBuffer>> {
  const inner: OpenedIntent = { counter, intent };
  const sealedInner = await sealMessage(intentKey, JSON.stringify(inner));
  const message: IntentMessage = { type: 'intent', playerId, inner: toBase64Url(sealedInner) };
  return sealMessage(battleKey, JSON.stringify(message));
}

/** The counter and intent inside, or null if it doesn't open or isn't one. */
export async function openIntent(
  intentKey: CryptoKey,
  inner: string,
): Promise<OpenedIntent | null> {
  let text: string | null;
  try {
    text = await openMessage(intentKey, fromBase64Url(inner));
  } catch {
    return null;
  }
  const opened = (text === null ? null : parse(text)) as OpenedIntent | null;
  if (!opened || !isCounter(opened.counter) || !isIntent(opened.intent)) return null;
  return { counter: opened.counter, intent: opened.intent };
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** A Player's frame, opened and checked, or null to drop it. */
export async function openPlayerFrame(
  battleKey: CryptoKey,
  sealed: Uint8Array,
): Promise<OpenedPlayerFrame | null> {
  const text = await openMessage(battleKey, sealed);
  const message = text === null ? null : parse(text);
  if (isIntentMessage(message)) {
    const { playerId, inner } = message;
    return { type: 'intent', playerId, inner };
  }
  if (!isHello(message)) return null;
  const { playerKey, counter, displayName } = message;
  return { type: 'hello', playerId: await playerIdOf(playerKey), playerKey, counter, displayName };
}
