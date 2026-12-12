// The Battle ID and the Dungeon Master secret it is derived from (ADR 0001).
// Shared by the relay and the client: it uses only WebCrypto.

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const BATTLE_ID_LENGTH = 12;
const SECRET_BYTES = 16;
const BATTLE_ID_PATTERN = /^[0-9A-HJKMNP-TV-Z]{12}$/;
const SECRET_PATTERN = /^[0-9a-f]{32}$/;

/** A canonical Battle ID: 12 uppercase Crockford base32 characters. */
export type BattleId = string;

/** A fresh 128-bit Dungeon Master secret, as 32 lowercase hex characters. */
export function generateSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(SECRET_BYTES));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/** The first 60 bits of the secret's SHA-256, as 12 Crockford base32 characters. */
export async function deriveBattleId(secret: string): Promise<BattleId> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', hexToBytes(secret)));
  let battleId = '';
  let bits = 0;
  let value = 0;
  for (const byte of digest) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5 && battleId.length < BATTLE_ID_LENGTH) {
      bits -= 5;
      battleId += CROCKFORD[(value >> bits) & 31];
    }
    value &= (1 << bits) - 1;
    if (battleId.length === BATTLE_ID_LENGTH) break;
  }
  return battleId;
}

/** XXXX-XXXX-XXXX, for people to read. */
export function formatBattleId(battleId: BattleId): string {
  return battleId.match(/.{1,4}/g)?.join('-') ?? battleId;
}

/**
 * The canonical Battle ID a person typed or a link carried, or null. Any case,
 * hyphens optional, with Crockford's substitutions: I and L read as 1, O as 0.
 */
export function parseBattleId(input: string): BattleId | null {
  const battleId = input
    .trim()
    .toUpperCase()
    .replace(/-/g, '')
    .replace(/[IL]/g, '1')
    .replace(/O/g, '0');
  return isBattleId(battleId) ? battleId : null;
}

/** Whether this is already a canonical Battle ID. */
export function isBattleId(value: string): value is BattleId {
  return BATTLE_ID_PATTERN.test(value);
}

/** Whether this looks like a Dungeon Master secret: 32 lowercase hex characters. */
export function isSecret(value: string): boolean {
  return SECRET_PATTERN.test(value);
}

/** Whether the secret is the one the Battle ID was derived from. */
export async function verifySecret(secret: string, battleId: BattleId): Promise<boolean> {
  if (!isSecret(secret)) return false;
  return (await deriveBattleId(secret)) === battleId;
}
