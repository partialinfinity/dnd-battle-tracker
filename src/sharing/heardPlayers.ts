// What the Dungeon Master's device holds about the Players heard from since
// this page loaded, in memory only (ADR 0004): the roster, and the highest
// counter known from each, to start a Controller's high-water mark. When the
// roster drops a Player who Controls nothing, their counter goes too, and the
// caller forgets their key, so link holders can't grow the tab without end.

import { heardFrom } from './roster';
import type { Roster } from './roster';
import type { PlayerId } from './playerIdentity';
import type { OpenedHello } from './playerMessages';

export type HeardPlayers = {
  roster: () => Roster;
  /** Takes in a hello that opened, and gives the Player IDs the roster dropped. */
  hello: (hello: OpenedHello, isController: (playerId: PlayerId) => boolean) => PlayerId[];
  /** An intent that opened raises its sender's counter, as their next hello would. */
  intent: (playerId: PlayerId, counter: number) => void;
  /** The highest counter known from a Player: 0 if none. */
  counter: (playerId: PlayerId) => number;
  /** A new Battle ID: new Player identities. */
  clear: () => void;
};

export function heardPlayers(): HeardPlayers {
  let roster: Roster = [];
  const counters = new Map<PlayerId, number>();
  // Only ever up: a replayed old hello or intent can't lower it.
  const raise = (playerId: PlayerId, counter: number) =>
    counters.set(playerId, Math.max(counters.get(playerId) ?? 0, counter));

  return {
    roster: () => roster,
    hello(hello, isController) {
      const next = heardFrom(roster, hello, isController);
      const kept = new Set(next.map(({ playerId }) => playerId));
      const dropped = roster.map(({ playerId }) => playerId).filter((id) => !kept.has(id));
      roster = next;
      if (kept.has(hello.playerId)) raise(hello.playerId, hello.counter);
      for (const playerId of dropped) counters.delete(playerId);
      return dropped;
    },
    intent(playerId, counter) {
      if (counters.has(playerId)) raise(playerId, counter);
    },
    counter: (playerId) => counters.get(playerId) ?? 0,
    clear() {
      roster = [];
      counters.clear();
    },
  };
}
