// The Battle ID, and the proof it is the hash of (ADR 0003). Shared by the
// relay and the client: it uses only WebCrypto.
//
// The proof is derived from the Dungeon Master secret (secret.ts) and is
// what the Dungeon Master shows the relay. The Battle ID is the proof's
// SHA-256, so the relay can check a proof with nothing stored, and learns
// nothing that decrypts a Shared Battle.

import { deriveFromSecret, fromHex, isHex256, toHex } from './secret';
import type { Secret } from './secret';

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const DISPLAY_LENGTH = 12;
const PROOF_INFO = 'dnd-battle-tracker dungeon-master proof v1';
// 256 bits in Crockford base32: 52 characters, the last padded with zeros.
const BATTLE_ID_PATTERN = /^[0-9A-HJKMNP-TV-Z]{52}$/;
const OLD_BATTLE_ID_PATTERN = /^[0-9A-HJKMNP-TV-Z]{12}$/;

/**
 * What the Dungeon Master shows the relay: 64 lowercase hex characters.
 * Branded, so a secret can't be sent in its place.
 */
export type Proof = string & { readonly brand: 'proof' };

/** A canonical Battle ID: 52 uppercase Crockford base32 characters. */
export type BattleId = string;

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

/** What the Dungeon Master shows the relay to publish: 64 hex characters. */
export async function deriveProof(secret: Secret): Promise<Proof> {
  return toHex(await deriveFromSecret(secret, PROOF_INFO)) as Proof;
}

async function battleIdFromProof(proof: string): Promise<BattleId> {
  return toCrockford(new Uint8Array(await crypto.subtle.digest('SHA-256', fromHex(proof))));
}

/** The full SHA-256 of the secret's proof, as 52 Crockford base32 characters. */
export async function deriveBattleId(secret: Secret): Promise<BattleId> {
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

/** Whether the proof is the one the Battle ID was derived from. */
export async function verifyProof(proof: string, battleId: BattleId): Promise<boolean> {
  if (!isHex256(proof)) return false;
  return (await battleIdFromProof(proof)) === battleId;
}
