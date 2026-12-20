import { removeCreature } from '../../state/CreatureListManager';
import {
  killCreature,
  stabilizeCreature,
  damageCreature,
  healCreature,
  addNoteToCreature,
  updateNoteForCreature,
  removeNoteFromCreature,
  addHitPointsToCreature,
  addTemporaryHealthToCreature,
  addArmorClassToCreature,
  addInitiativeToCreature,
  lockCreature,
  unlockCreature,
  addTotalSpellSlots,
  addUsedSpellSlots,
  toggleSelect,
  setAlias,
  showCreature,
  hideCreature,
  showCreatureHitPoints,
  hideCreatureHitPoints,
} from '../../state/CreatureManager';
import {
  addSpell,
  addAbility,
  changeSpell,
  removeSpell,
  setLimitedUseUsed,
  undoRemoval,
} from '../../state/SpellsAndAbilitiesManager';
import { enterInitiative, moveInTie } from '../../state/InitiativeEntry';
import { answerRecharge } from '../../state/RechargeManager';
import { setReactionUsed } from '../../state/ReactionManager';
import {
  addLegendaryAction,
  changeLegendaryAction,
  setLegendaryActionsUsed,
  setLegendaryPool,
  setLegendaryResistance,
  setLegendaryResistanceUsed,
  skipLegendaryCue,
  takeBackLegendaryAction,
  takeLegendaryAction,
} from '../../state/LegendaryManager';
import type { Battle } from '../../domain/types';

/** Binds a state manager's update to the Battle: callers pass only its other arguments. */
export type UpdateBattle = <Args extends unknown[]>(
  update: (state: Battle, ...args: Args) => Battle,
) => (...args: Args) => void;

export function createCreatureManagement(updateBattle: UpdateBattle) {
  return {
    killCreature: updateBattle(killCreature),
    stabilizeCreature: updateBattle(stabilizeCreature),
    damageCreature: updateBattle(damageCreature),
    healCreature: updateBattle(healCreature),
    addHitPointsToCreature: updateBattle(addHitPointsToCreature),
    addTemporaryHealthToCreature: updateBattle(addTemporaryHealthToCreature),
    addArmorClassToCreature: updateBattle(addArmorClassToCreature),
    addInitiativeToCreature: updateBattle(addInitiativeToCreature),
    enterInitiative: updateBattle(enterInitiative),
    moveInTie: updateBattle(moveInTie),
    removeCreature: updateBattle(removeCreature),
    addNoteToCreature: updateBattle(addNoteToCreature),
    updateNoteForCreature: updateBattle(updateNoteForCreature),
    removeNoteFromCreature: updateBattle(removeNoteFromCreature),
    lockCreature: updateBattle(lockCreature),
    unlockCreature: updateBattle(unlockCreature),
    showCreature: updateBattle(showCreature),
    hideCreature: updateBattle(hideCreature),
    showCreatureHitPoints: updateBattle(showCreatureHitPoints),
    hideCreatureHitPoints: updateBattle(hideCreatureHitPoints),
    addTotalSpellSlots: updateBattle(addTotalSpellSlots),
    addUsedSpellSlots: updateBattle(addUsedSpellSlots),
    addSpell: updateBattle(addSpell),
    addAbility: updateBattle(addAbility),
    changeSpell: updateBattle(changeSpell),
    answerRecharge: updateBattle(answerRecharge),
    setReactionUsed: updateBattle(setReactionUsed),
    addLegendaryAction: updateBattle(addLegendaryAction),
    changeLegendaryAction: updateBattle(changeLegendaryAction),
    takeLegendaryAction: updateBattle(takeLegendaryAction),
    takeBackLegendaryAction: updateBattle(takeBackLegendaryAction),
    skipLegendaryCue: updateBattle(skipLegendaryCue),
    setLegendaryActionsUsed: updateBattle(setLegendaryActionsUsed),
    setLegendaryPool: updateBattle(setLegendaryPool),
    setLegendaryResistance: updateBattle(setLegendaryResistance),
    setLegendaryResistanceUsed: updateBattle(setLegendaryResistanceUsed),
    removeSpell: updateBattle(removeSpell),
    undoRemoval: updateBattle(undoRemoval),
    setLimitedUseUsed: updateBattle(setLimitedUseUsed),
    toggleSelect: updateBattle(toggleSelect),
    setAlias: updateBattle(setAlias),
  };
}

/** What the creature components may do to the Battle's Creatures. */
export type CreatureManagement = ReturnType<typeof createCreatureManagement>;
