// Bytes as URL-safe base64 without padding: how keys travel in links and messages.

export function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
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
