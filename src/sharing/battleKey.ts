// The Battle Key: the secret in a share link that lets a Player read a Shared
// Battle (ADR 0003). Every message from the Dungeon Master to Players is
// sealed with it, AES-256-GCM, so the relay forwards only ciphertext.
// A sealed message is a fresh 96-bit IV followed by the ciphertext and tag.

import { deriveFromSecret } from './secret';
import type { Secret } from './secret';

/** The Battle Key as a share link carries it: 43 base64url characters, 256 bits. */
export type BattleKeyText = string;

const KEY_INFO = 'dnd-battle-tracker shared-battle key v1';
const IV_BYTES = 12;
const TAG_BYTES = 16;
// 32 bytes in base64url, without padding.
const KEY_TEXT_PATTERN = /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

const importRaw = (bytes: Uint8Array<ArrayBuffer>) =>
  crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);

const battleKeyBits = (secret: Secret) => deriveFromSecret(secret, KEY_INFO);

/** The Battle Key a share link carries, derived from the Dungeon Master secret. */
export async function deriveBattleKeyText(secret: Secret): Promise<BattleKeyText> {
  return toBase64Url(await battleKeyBits(secret));
}

/** The Dungeon Master's Battle Key, ready to seal messages. */
export async function deriveBattleKey(secret: Secret): Promise<CryptoKey> {
  return importRaw(await battleKeyBits(secret));
}

/** A share link's Battle Key, ready to open messages, or null if it isn't one. */
export async function importBattleKey(text: string): Promise<CryptoKey | null> {
  if (!isBattleKeyText(text)) return null;
  return importRaw(fromBase64Url(text));
}

/** Whether this text has the form of a Battle Key. */
export function isBattleKeyText(text: string): text is BattleKeyText {
  return KEY_TEXT_PATTERN.test(text);
}

/** The text, sealed: a fresh IV, then its AES-256-GCM ciphertext and tag. */
export async function sealMessage(key: CryptoKey, text: string): Promise<Uint8Array<ArrayBuffer>> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(text),
  );
  const sealed = new Uint8Array(IV_BYTES + ciphertext.byteLength);
  sealed.set(iv);
  sealed.set(new Uint8Array(ciphertext), IV_BYTES);
  return sealed;
}

/** The text a sealed message holds, or null if it can't be read: a wrong key, or tampering. */
export async function openMessage(key: CryptoKey, sealed: Uint8Array): Promise<string | null> {
  if (sealed.byteLength < IV_BYTES + TAG_BYTES) return null;
  try {
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: sealed.slice(0, IV_BYTES) },
      key,
      sealed.slice(IV_BYTES),
    );
    return decoder.decode(plaintext);
  } catch {
    return null;
  }
}
