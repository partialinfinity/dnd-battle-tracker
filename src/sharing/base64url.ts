// Bytes as URL-safe base64 without padding: how keys travel in links and messages.

// Spreading every byte into one call overflows the stack past about 100 KB.
const CHUNK_BYTES = 0x8000;

export function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let start = 0; start < bytes.length; start += CHUNK_BYTES) {
    binary += String.fromCharCode(...bytes.subarray(start, start + CHUNK_BYTES));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

// 32 bytes in base64url, without padding.
const KEY_256_PATTERN = /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/;

/** Whether this text is 256 bits in base64url: a Battle Key or a Player key. */
export function is256BitKeyText(text: unknown): text is string {
  return typeof text === 'string' && KEY_256_PATTERN.test(text);
}
