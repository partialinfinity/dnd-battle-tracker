// What a Player sends the Dungeon Master (ADR 0004), as binary frames the relay
// forwards to the Dungeon Master alone. Every frame is sealed under the Battle
// Key, so the relay reads nothing in it. Anything that doesn't open, or isn't
// one of these messages, is dropped without a word.

import { is256BitKeyText } from './base64url';
import { openMessage, sealMessage } from './battleKey';
import { isDisplayName, playerIdOf } from './playerIdentity';
import type { PlayerId, PlayerKeyText } from './playerIdentity';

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

/** A frame from a Player, opened. */
export type OpenedPlayerFrame = HelloMessage & { playerId: PlayerId };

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
  if (!isHello(message)) return null;
  const { playerKey, counter, displayName } = message;
  return { type: 'hello', playerId: await playerIdOf(playerKey), playerKey, counter, displayName };
}
