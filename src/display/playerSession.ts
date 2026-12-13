import type { PlayerStatus } from '../sharing/playerClient';
import type { StatusTone } from './statusTone';
import { woundLevel, type WoundLevel } from './health';

/**
 * What a Player Session shows: the client's status, or what's wrong with its
 * link: no battle in it, a link from before end-to-end encryption, or (as the
 * client's 'unreadable') a Battle Key that is not one.
 */
export type PlayerViewStatus = PlayerStatus | 'badlink' | 'outdated';

export type SessionStatusInfo = {
  /** The toolbar's status pill. */
  pill: string;
  tone: StatusTone;
  /** The slim bar under the toolbar, for anything but Live. A notice that says it all in its title has no body. */
  notice: { title: string; body: string | null; retry: boolean } | null;
  /** The battle is on screen: live, or the last view kept. */
  showsBattle: boolean;
  /** The last view is kept, greyed out. */
  stale: boolean;
};

const STATUSES: Record<PlayerViewStatus, SessionStatusInfo> = {
  live: { pill: 'Live', tone: 'live', notice: null, showsBattle: true, stale: false },
  connecting: {
    pill: 'Connecting…',
    tone: 'waiting',
    notice: {
      title: 'Joining the battle',
      body: "Connecting to the Dungeon Master's battle…",
      retry: false,
    },
    showsBattle: false,
    stale: false,
  },
  waiting: {
    pill: 'Waiting',
    tone: 'waiting',
    notice: {
      title: 'Waiting for the Dungeon Master',
      body: "You're seeing the battle as it last was. If they've stopped sharing, ask them for a new link.",
      retry: false,
    },
    showsBattle: true,
    stale: true,
  },
  stopped: {
    pill: 'Ended',
    tone: 'idle',
    notice: {
      title: 'This battle is no longer shared',
      body: "You're seeing it as it was when sharing stopped.",
      retry: false,
    },
    showsBattle: true,
    stale: true,
  },
  unreachable: {
    pill: "Can't connect",
    tone: 'problem',
    notice: {
      title: "Can't reach this battle",
      body: 'Check the link with your Dungeon Master.',
      retry: true,
    },
    showsBattle: false,
    stale: false,
  },
  badlink: {
    pill: 'Bad link',
    tone: 'problem',
    notice: {
      title: "This link doesn't lead to a battle",
      body: 'Ask your Dungeon Master for the Player Session link again.',
      retry: false,
    },
    showsBattle: false,
    stale: false,
  },
  outdated: {
    pill: 'Old link',
    tone: 'problem',
    notice: {
      title: 'This link is out of date',
      body: 'Ask your Dungeon Master for a new one.',
      retry: false,
    },
    showsBattle: false,
    stale: false,
  },
  unreadable: {
    pill: "Can't read",
    tone: 'problem',
    notice: { title: "Can't read this Battle — check your link", body: null, retry: false },
    showsBattle: false,
    stale: false,
  },
};

export function sessionStatus(status: PlayerViewStatus): SessionStatusInfo {
  return STATUSES[status];
}

/**
 * Whose turn it is and who is up next, from the Creatures a Player can see
 * (in initiative order). The names are the ones Players see: an Alias where set.
 */
export function nowAndNext(
  creatures: { id: number; name: string }[],
  activeCreatureId: number | null,
): { now: string | null; next: string | null } {
  const index = creatures.findIndex(({ id }) => id === activeCreatureId);
  if (index < 0) return { now: null, next: null };
  const next = creatures.length > 1 ? creatures[(index + 1) % creatures.length].name : null;
  return { now: creatures[index].name, next };
}

const PLAYER_HEALTH: Record<WoundLevel, { word: string; step: number }> = {
  critical: { word: 'Badly injured', step: 1 },
  injured: { word: 'Injured', step: 2 },
  hurt: { word: 'Damaged', step: 3 },
  fine: { word: 'Fine', step: 4 },
};

/**
 * How a Creature is doing, as Players see it: a word, and a step (1 to 4) for
 * the bar's fill. Never the numbers.
 */
export function playerHealth(hp: number, maxHp: number | null | undefined) {
  return PLAYER_HEALTH[maxHp ? woundLevel(hp, maxHp) : 'fine'];
}
