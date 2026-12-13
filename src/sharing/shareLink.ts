// The share link: ?battle=<Battle ID>#key=<Battle Key> (ADR 0003). The relay
// routes on the Battle ID, so it is in the query. The Battle Key is in the
// fragment, which browsers never send to a server. Anyone holding the whole
// link can read the Shared Battle.

import { displayBattleId, isOutdatedBattleId, parseBattleId } from './battleId';
import type { BattleId } from './battleId';
import { isBattleKeyText } from './battleKey';
import type { BattleKeyText } from './battleKey';

/** What a page's address says about a Player Session, or null for the Dungeon Master app. */
export type ShareLinkReading =
  | { kind: 'join'; battleId: BattleId; battleKey: BattleKeyText }
  /** From before ADR 0003, or with no Battle Key: the Dungeon Master must send a new one. */
  | { kind: 'outdated' }
  /** A Battle Key that is not one: nothing could be read with it. */
  | { kind: 'unreadable' }
  | { kind: 'bad' };

/** The page's own address, with the Battle ID and the Battle Key in place of anything else. */
export function buildShareLink(page: string, battleId: BattleId, battleKey: BattleKeyText): string {
  const url = new URL(page);
  url.search = '';
  url.searchParams.set('battle', battleId);
  url.hash = `key=${battleKey}`;
  return url.toString();
}

/** The link as the Dungeon Master sees it: the short Battle ID, and the key left out. */
export function displayShareLink(page: string, battleId: BattleId): string {
  const { host, pathname } = new URL(page);
  return `${host}${pathname}?battle=${displayBattleId(battleId)}#•••`;
}

/** What an address says: a Player Session to join, a problem with its link, or null. */
export function readShareLink(href: string): ShareLinkReading | null {
  const url = new URL(href);
  const battle = url.searchParams.get('battle');
  if (battle === null) return null;
  if (isOutdatedBattleId(battle)) return { kind: 'outdated' };
  const battleId = parseBattleId(battle);
  if (!battleId) return { kind: 'bad' };
  const battleKey = new URLSearchParams(url.hash.slice(1)).get('key');
  if (!battleKey) return { kind: 'outdated' };
  if (!isBattleKeyText(battleKey)) return { kind: 'unreadable' };
  return { kind: 'join', battleId, battleKey };
}
