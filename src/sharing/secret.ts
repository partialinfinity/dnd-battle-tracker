// The Dungeon Master secret (ADR 0003): 256 random bits, written as 64
// lowercase hex characters, which never leave the Dungeon Master's device.
// Everything else about a Shared Battle is derived from it with HKDF-SHA-256,
// one independent value per purpose: the Battle Key (battleKey.ts) and the
// proof the relay sees (battleId.ts). Shared by the relay and the client: it
// uses only WebCrypto.

const SECRET_BYTES = 32;

/**
 * A Dungeon Master secret: 64 lowercase hex characters. Branded, so only
 * generateSecret and isSecret make one, and a proof or any other string can't
 * be passed where a secret is wanted.
 */
export type Secret = string & { readonly brand: 'Dungeon Master secret' };
const HEX_256_PATTERN = /^[0-9a-f]{64}$/;

const encoder = new TextEncoder();

/** 256 bits as 64 lowercase hex characters, as the secret and the proof are written. */
export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/** Whether this is 256 bits written as 64 lowercase hex characters. */
export function isHex256(value: string): boolean {
  return HEX_256_PATTERN.test(value);
}

/** A fresh 256-bit Dungeon Master secret, as 64 lowercase hex characters. */
export function generateSecret(): Secret {
  return toHex(crypto.getRandomValues(new Uint8Array(SECRET_BYTES))) as Secret;
}

/** Whether this looks like a Dungeon Master secret, such as one a saved battle file holds. */
export function isSecret(value: string): value is Secret {
  return isHex256(value);
}

/** 256 bits of HKDF-SHA-256 (empty salt) from the secret, for one purpose named by `info`. */
export async function deriveFromSecret(
  secret: Secret,
  info: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const material = await crypto.subtle.importKey('raw', fromHex(secret), 'HKDF', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: encoder.encode(info) },
    material,
    256,
  );
  return new Uint8Array(bits);
}
