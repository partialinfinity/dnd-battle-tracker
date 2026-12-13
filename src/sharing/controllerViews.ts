// A Controller's part (ADR 0004): their ControllerView, sealed with AES-256-GCM
// under a key derived from their Player key with HKDF-SHA-256, so only they
// can open it, though every link holder receives it inside the battle message.
// It carries no counter: a fresh IV each time it is sealed.

import { fromBase64Url, toBase64Url } from './base64url';
import { openMessage, sealMessage } from './battleKey';
import type { PlayerKeyText } from './playerIdentity';
import type { ControllerView } from './protocol';

const VIEW_INFO = 'dnd-battle-tracker controller view v1';

const encoder = new TextEncoder();

/** An AES-256-GCM key from a Player key, with HKDF-SHA-256: one for each use. */
export async function deriveFromPlayerKey(
  playerKey: PlayerKeyText,
  info: string,
): Promise<CryptoKey> {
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

/** The key a Controller's parts are sealed under, from their Player key. */
export const deriveViewKey = (playerKey: PlayerKeyText) =>
  deriveFromPlayerKey(playerKey, VIEW_INFO);

export async function sealView(viewKey: CryptoKey, view: ControllerView): Promise<string> {
  return toBase64Url(await sealMessage(viewKey, JSON.stringify(view)));
}

/** The view a part holds, or null if it doesn't open. */
export async function openView(viewKey: CryptoKey, part: string): Promise<ControllerView | null> {
  try {
    const text = await openMessage(viewKey, fromBase64Url(part));
    return text === null ? null : (JSON.parse(text) as ControllerView);
  } catch {
    return null;
  }
}
