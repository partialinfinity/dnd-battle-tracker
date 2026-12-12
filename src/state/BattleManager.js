import { resetCreature } from './CreatureManager';
import packageJson from '../../package.json';

// A Battle's sharing: 'notShared', 'sharing' or 'suspended'. Its Battle ID and
// secret are absent until the first Start Sharing, and kept until Stop Sharing.
export function newBattleState() {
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
  };
}

export function resetBattle(state) {
  const {
    creatures,
    ariaAnnouncements: currentAriaAnnouncements,
    battleId,
    battleSecret,
    sharing,
  } = state;
  const lockedCreatures = creatures.filter((creature) => creature.locked);
  const creatureIdCount = lockedCreatures.length;
  const resetLockedCreatures = lockedCreatures.map((creature, id) => resetCreature(id, creature));
  const ariaAnnouncements = currentAriaAnnouncements.concat(['battle reset']);
  return {
    ...newBattleState(),
    battleId,
    battleSecret,
    sharing,
    creatureIdCount,
    creatures: resetLockedCreatures,
    ariaAnnouncements,
  };
}

function announce(state, announcement) {
  return state.ariaAnnouncements.concat([announcement]);
}

// newIdentity is used only when the Battle has no Battle ID yet.
export function startSharing(state, newIdentity) {
  const hasIdentity = state.battleId && state.battleSecret;
  const { battleId, battleSecret } = hasIdentity ? state : newIdentity;
  return {
    ...state,
    battleId,
    battleSecret,
    sharing: 'sharing',
    ariaAnnouncements: announce(state, 'sharing started'),
  };
}

export function suspendSharing(state) {
  return {
    ...state,
    sharing: 'suspended',
    ariaAnnouncements: announce(state, 'sharing suspended'),
  };
}

export function resumeSharing(state) {
  return { ...state, sharing: 'sharing', ariaAnnouncements: announce(state, 'sharing resumed') };
}

export function stopSharing(state) {
  return {
    ...state,
    battleId: undefined,
    battleSecret: undefined,
    sharing: 'notShared',
    ariaAnnouncements: announce(state, 'sharing stopped'),
  };
}
