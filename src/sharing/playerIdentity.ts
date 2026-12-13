// A Player identity (ADR 0004): a 256-bit random Player key that a Player's
// device makes for each Battle ID, kept in localStorage with a counter. Its
// Player ID, which Control is granted to, is the key's SHA-256. The key never
// leaves the device except sealed in a hello to the Dungeon Master.

import type { PlayerId } from './protocol';
import { is256BitKeyText, toBase64Url, fromBase64Url } from './base64url';

/** A Player key as stored and sent: 43 base64url characters, 256 bits. */
export type PlayerKeyText = string;
export type { PlayerId };

export type PlayerIdentity = {
  playerKey: PlayerKeyText;
  /** Goes up before each message sent, so the Dungeon Master can drop replays. */
  counter: number;
  /** The Player's display name: blank for none, null until they have joined. */
  displayName: string | null;
};

/** At most this many characters in a display name. */
export const MAX_DISPLAY_NAME_LENGTH = 40;

const storageKey = (battleId: string) => `player:${battleId}`;

export function generatePlayerKey(): PlayerKeyText {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function playerIdOf(playerKey: PlayerKeyText): Promise<PlayerId> {
  return toBase64Url(
    new Uint8Array(await crypto.subtle.digest('SHA-256', fromBase64Url(playerKey))),
  );
}

export function isDisplayName(name: unknown): name is string {
  return typeof name === 'string' && name.length <= MAX_DISPLAY_NAME_LENGTH;
}

function isIdentity(value: unknown): value is PlayerIdentity {
  const identity = value as PlayerIdentity | null;
  return (
    typeof identity === 'object' &&
    identity !== null &&
    is256BitKeyText(identity.playerKey) &&
    Number.isSafeInteger(identity.counter) &&
    identity.counter >= 0 &&
    (identity.displayName === null || isDisplayName(identity.displayName))
  );
}

function read(battleId: string): PlayerIdentity | null {
  try {
    const stored = JSON.parse(window.localStorage.getItem(storageKey(battleId)) ?? 'null');
    return isIdentity(stored) ? stored : null;
  } catch {
    return null;
  }
}

function write(battleId: string, identity: PlayerIdentity) {
  window.localStorage.setItem(storageKey(battleId), JSON.stringify(identity));
}

/** This device's identity for a Battle ID, made the first time it is asked for. */
export function loadPlayerIdentity(battleId: string): PlayerIdentity {
  const stored = read(battleId);
  if (stored) return stored;
  const identity = { playerKey: generatePlayerKey(), counter: 0, displayName: null };
  write(battleId, identity);
  return identity;
}

export function saveDisplayName(battleId: string, displayName: string): PlayerIdentity {
  const identity = { ...loadPlayerIdentity(battleId), displayName };
  write(battleId, identity);
  return identity;
}

/**
 * The counter for the next message, saved before it is sent, so a reload
 * never reuses one the Dungeon Master has seen (ADR 0004).
 */
export function takeNextCounter(battleId: string): number {
  const identity = loadPlayerIdentity(battleId);
  const counter = identity.counter + 1;
  write(battleId, { ...identity, counter });
  return counter;
}
