import type { CreatureManagement } from '../../../app/creatureManagement';

/** What the rows change: through the state managers, or on a Controller's card by intents. */
export type SpellEdits = Pick<
  CreatureManagement,
  | 'addUsedSpellSlots'
  | 'addTotalSpellSlots'
  | 'setLimitedUseUsed'
  | 'addSpell'
  | 'addAbility'
  | 'changeSpell'
  | 'removeSpell'
  | 'undoRemoval'
  | 'addLegendaryAction'
  | 'changeLegendaryAction'
  | 'takeLegendaryAction'
  | 'takeBackLegendaryAction'
  | 'setLegendaryActionsUsed'
  | 'setLegendaryPool'
  | 'setLegendaryResistance'
  | 'setLegendaryResistanceUsed'
  | 'setReactionUsed'
>;
