// The share link: ?battle=<Battle ID>#key=<Battle Key> (ADR 0003). The relay
// routes on the Battle ID, so it is in the query. The Battle Key is in the
// fragment, which browsers never send to a server. Anyone holding the whole
// link can read the Shared Battle.

import { displayBattleId, isOutdatedBattleId, parseBattleId } from './battleId';
import type { BattleId } from './battleId';
import { isBattleKeyText } from './battleKey';
import type { BattleKeyText } from './battleKey';

/**
 * What a page's address says about a Player Session, or null for the Dungeon
 * Master app. A link's problems are named as the Player Session shows them.
 */
export type ShareLinkReading =
  | { kind: 'join'; battleId: BattleId; battleKey: BattleKeyText }
  /**
   * From before ADR 0003, or with no Battle Key. A link that lost its key
   * isn't old, but the fix is the same: ask the Dungeon Master for a new one.
   */
  | { kind: 'outdated' }
  /** A Battle Key that is not one: nothing could be read with it. */
  | { kind: 'unreadable' }
  | { kind: 'badlink' };

export type ShareLink = {
  /** The whole link, Battle Key and all: what Copy link copies and the link opens. */
  href: string;
  /** What the Dungeon Master sees: the short Battle ID, and the key left out. */
  shown: string;
};

/** A Shared Battle's link from this page's address, which nothing else in it survives into. */
export function shareLink(page: string, battleId: BattleId, battleKey: BattleKeyText): ShareLink {
  const url = new URL(page);
  url.search = '';
  url.searchParams.set('battle', battleId);
  url.hash = `key=${battleKey}`;
  return {
    href: url.toString(),
    shown: `${url.host}${url.pathname}?battle=${displayBattleId(battleId)}#•••`,
  };
}

/** What an address says: a Player Session to join, a problem with its link, or null. */
export function readShareLink(href: string): ShareLinkReading | null {
  const url = new URL(href);
  const battle = url.searchParams.get('battle');
  if (battle === null) return null;
  if (isOutdatedBattleId(battle)) return { kind: 'outdated' };
  const battleId = parseBattleId(battle);
  if (!battleId) return { kind: 'badlink' };
  const battleKey = new URLSearchParams(url.hash.slice(1)).get('key');
  if (!battleKey) return { kind: 'outdated' };
  if (!isBattleKeyText(battleKey)) return { kind: 'unreadable' };
  return { kind: 'join', battleId, battleKey };
}
