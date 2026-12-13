// The Battle ID, the Dungeon Master secret, and the proof between them (ADR
// 0003). Shared by the relay and the client: it uses only WebCrypto.
//
// The secret never leaves the Dungeon Master's device. From it come two
// independent values: the Battle Key, which only share links carry
// (battleKey.ts), and the proof, which the Dungeon Master shows the relay.
// The Battle ID is the proof's SHA-256, so the relay can check a proof with
// nothing stored, and learns nothing that decrypts a Shared Battle.

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const SECRET_BYTES = 32;
const DISPLAY_LENGTH = 12;
const PROOF_INFO = 'dnd-battle-tracker dungeon-master proof v1';
// 256 bits in Crockford base32: 52 characters, the last padded with zeros.
const BATTLE_ID_PATTERN = /^[0-9A-HJKMNP-TV-Z]{52}$/;
const OLD_BATTLE_ID_PATTERN = /^[0-9A-HJKMNP-TV-Z]{12}$/;
const HEX_256_PATTERN = /^[0-9a-f]{64}$/;

/** A canonical Battle ID: 52 uppercase Crockford base32 characters. */
export type BattleId = string;

const encoder = new TextEncoder();

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function toCrockford(bytes: Uint8Array): string {
  let out = '';
  let bits = 0;
  let value = 0;
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += CROCKFORD[(value >> bits) & 31];
    }
    value &= (1 << bits) - 1;
  }
  return bits > 0 ? out + CROCKFORD[(value << (5 - bits)) & 31] : out;
}

/** A fresh 256-bit Dungeon Master secret, as 64 lowercase hex characters. */
export function generateSecret(): string {
  return toHex(crypto.getRandomValues(new Uint8Array(SECRET_BYTES)));
}

/** 256 bits of HKDF-SHA-256 from the secret, for one purpose named by `info`. */
export async function deriveFromSecret(secret: string, info: string): Promise<Uint8Array> {
  const material = await crypto.subtle.importKey('raw', hexToBytes(secret), 'HKDF', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: encoder.encode(info) },
    material,
    256,
  );
  return new Uint8Array(bits);
}

/** What the Dungeon Master shows the relay to publish: 64 hex characters. */
export async function deriveProof(secret: string): Promise<string> {
  return toHex(await deriveFromSecret(secret, PROOF_INFO));
}

async function battleIdFromProof(proof: string): Promise<BattleId> {
  return toCrockford(new Uint8Array(await crypto.subtle.digest('SHA-256', hexToBytes(proof))));
}

/** The full SHA-256 of the secret's proof, as 52 Crockford base32 characters. */
export async function deriveBattleId(secret: string): Promise<BattleId> {
  return battleIdFromProof(await deriveProof(secret));
}

/** The short form people read: the first 12 characters, as XXXX-XXXX-XXXX. */
export function displayBattleId(battleId: BattleId): string {
  return (
    battleId
      .slice(0, DISPLAY_LENGTH)
      .match(/.{1,4}/g)
      ?.join('-') ?? battleId
  );
}

/** Any case, hyphens optional, with Crockford's substitutions: I and L read as 1, O as 0. */
function normalize(input: string): string {
  return input.trim().toUpperCase().replace(/-/g, '').replace(/[IL]/g, '1').replace(/O/g, '0');
}

/** The canonical Battle ID a link carried, or null. */
export function parseBattleId(input: string): BattleId | null {
  const battleId = normalize(input);
  return isBattleId(battleId) ? battleId : null;
}

/** Whether this is a Battle ID from before ADR 0003: 12 characters, 60 bits. */
export function isOutdatedBattleId(input: string): boolean {
  return OLD_BATTLE_ID_PATTERN.test(normalize(input));
}

/** Whether this is already a canonical Battle ID. */
export function isBattleId(value: string): value is BattleId {
  return BATTLE_ID_PATTERN.test(value);
}

/** Whether this looks like a Dungeon Master secret: 64 lowercase hex characters. */
export function isSecret(value: string): boolean {
  return HEX_256_PATTERN.test(value);
}

/** Whether the proof is the one the Battle ID was derived from. */
export async function verifyProof(proof: string, battleId: BattleId): Promise<boolean> {
  if (!HEX_256_PATTERN.test(proof)) return false;
  return (await battleIdFromProof(proof)) === battleId;
}
