// What a Player key gives (ADR 0004): the Player ID, and an AES-256-GCM key
// for each use, derived with HKDF-SHA-256 under its own info string. The
// Player holds them from their own key; the Dungeon Master, from their hello.

import { fromBase64Url } from './base64url';
import { playerIdOf } from './playerIdentity';
import type { PlayerId, PlayerKeyText } from './playerIdentity';

const VIEW_INFO = 'dnd-battle-tracker controller view v1';
const INTENT_INFO = 'dnd-battle-tracker controller intent v1';

const encoder = new TextEncoder();

async function derive(playerKey: PlayerKeyText, info: string): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', fromBase64Url(playerKey), 'HKDF', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: encoder.encode(info) },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export type PlayerKeys = {
  playerId: PlayerId;
  /** Seals the Controller's part of each battle message. */
  viewKey: CryptoKey;
  /** Seals the inside of each of their intents. */
  intentKey: CryptoKey;
};

export async function derivePlayerKeys(playerKey: PlayerKeyText): Promise<PlayerKeys> {
  const [playerId, viewKey, intentKey] = await Promise.all([
    playerIdOf(playerKey),
    derive(playerKey, VIEW_INFO),
    derive(playerKey, INTENT_INFO),
  ]);
  return { playerId, viewKey, intentKey };
}
