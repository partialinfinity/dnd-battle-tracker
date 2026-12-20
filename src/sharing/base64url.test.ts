import { fromBase64Url, toBase64Url } from './base64url';

describe('base64url', () => {
  it('round-trips bytes', () => {
    const bytes = Uint8Array.from({ length: 300 }, (_, i) => i % 256);
    expect(fromBase64Url(toBase64Url(bytes))).toEqual(bytes);
  });

  // A Controller's part can be this big: spreading its bytes into one call overflowed the stack.
  it('encodes a megabyte', () => {
    const bytes = Uint8Array.from({ length: 1024 * 1024 }, (_, i) => (i * 7) % 256);
    const text = toBase64Url(bytes);
    expect(text).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(fromBase64Url(text)).toEqual(bytes);
  });
});
