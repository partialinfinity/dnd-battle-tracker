import { resetCreature } from './CreatureManager';
import { clearControl, pruneControllers } from './ControlManager';
import packageJson from '../../package.json';
import { SAVE_FORMAT_VERSION } from './saveFormat';
import type { Battle } from '../domain/types';
import type { Secret } from '../sharing/secret';

/** A Battle's Battle ID and its secret, which only the Dungeon Master holds. */
export type BattleIdentity = { battleId: string; battleSecret: Secret };

// A Battle's sharing: 'notShared', 'sharing' or 'suspended'. Its Battle ID and
// secret are absent until the first Start Sharing, and kept until Stop Sharing.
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
    battleTrackerVersion: packageJson.version,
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
  const ariaAnnouncements = currentAriaAnnouncements.concat(['battle reset']);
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
  return state.ariaAnnouncements.concat([announcement]);
}

// newIdentity is used only when the Battle has no Battle ID yet.
export function startSharing(state: Battle, newIdentity: BattleIdentity): Battle {
  const { battleId, battleSecret } =
    state.battleId && state.battleSecret
      ? { battleId: state.battleId, battleSecret: state.battleSecret }
      : newIdentity;
  return {
    ...state,
    battleId,
    battleSecret,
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
