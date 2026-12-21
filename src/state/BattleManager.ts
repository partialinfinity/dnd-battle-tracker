import { addAnnouncements } from './announcements';
import { resetCreature } from './CreatureManager';
import { clearControl, pruneControllers } from './ControlManager';
import { appVersion } from '../version';
import { SAVE_FORMAT_VERSION } from './saveFormat';
import type { Battle } from '../domain/types';
import type { Secret } from '../sharing/secret';

/** A Battle's Battle ID and its secret, which only the Dungeon Master holds. */
export type BattleIdentity = { battleId: string; battleSecret: Secret };

// A Battle's sharing: 'notShared', 'sharing' or 'suspended'. Its Battle ID and
// secret are absent until Start Sharing, which always gives new ones, and kept
// until Stop Sharing or a file load (ADR 0007).
export function newBattleState(): Battle {
  return {
    creatures: [],
    creatureIdCount: 0,
    activeCreature: null,
    focusedCreature: undefined,
    round: 0,
    ariaAnnouncements: [],
    errors: [],
    battleId: undefined,
    battleSecret: undefined,
    sharing: 'notShared',
    battleTrackerVersion: appVersion(),
    saveFormatVersion: SAVE_FORMAT_VERSION,
  };
}

export function resetBattle(state: Battle): Battle {
  const {
    creatures,
    ariaAnnouncements: currentAriaAnnouncements,
    battleId,
    battleSecret,
    sharing,
    controllers,
  } = state;
  const lockedCreatures = creatures.filter((creature) => creature.locked);
  const creatureIdCount = lockedCreatures.length;
  const resetLockedCreatures = lockedCreatures.map((creature, id) => resetCreature(id, creature));
  const ariaAnnouncements = addAnnouncements(currentAriaAnnouncements, ['battle reset']);
  // Locked Creatures keep their Controllers; the rest go, and with them any
  // Player who Controls nothing now.
  return pruneControllers({
    ...newBattleState(),
    battleId,
    battleSecret,
    sharing,
    controllers,
    creatureIdCount,
    creatures: resetLockedCreatures,
    ariaAnnouncements,
  });
}

function announce(state: Battle, announcement: string) {
  return addAnnouncements(state.ariaAnnouncements, [announcement]);
}

// Start Sharing always shares on newIdentity, with no Control: a Battle that
// isn't shared may carry an identity or Control that someone planted (ADR 0007).
export function startSharing(state: Battle, newIdentity: BattleIdentity): Battle {
  return {
    ...clearControl(state),
    ...newIdentity,
    sharing: 'sharing',
    ariaAnnouncements: announce(state, 'sharing started'),
  };
}

export function suspendSharing(state: Battle): Battle {
  return {
    ...state,
    sharing: 'suspended',
    ariaAnnouncements: announce(state, 'sharing suspended'),
  };
}

export function resumeSharing(state: Battle): Battle {
  return { ...state, sharing: 'sharing', ariaAnnouncements: announce(state, 'sharing resumed') };
}

export function stopSharing(state: Battle): Battle {
  return {
    ...clearControl(state),
    battleId: undefined,
    battleSecret: undefined,
    sharing: 'notShared',
    ariaAnnouncements: announce(state, 'sharing stopped'),
  };
}
