import { addCondition } from '../state/ConditionsManager';
import type {
  Condition,
  Creature as CreatureData,
  KeptDiceRoll,
  Note,
  SpellOrAbility,
  SpellSlots,
  Uses,
} from './types';

export default class Creature {
  data: CreatureData;
  name: string;
  initiative?: number | null;
  initiativeRoll?: KeptDiceRoll | null;
  initiativeTieBreaker?: number | null;
  initiativeModifier?: number | null;
  alias?: string | null;
  healthPoints?: number | null;
  maxHealthPoints?: number | null;
  armorClass?: number | null;
  temporaryHealthPoints?: number | null;
  id: number;
  alive: boolean;
  conditions: Condition[];
  notes: Note[];
  locked: boolean;
  shownToPlayers: boolean;
  hitPointsShownToPlayers: boolean;
  statBlock?: string | null;
  totalSpellSlots?: SpellSlots | null;
  usedSpellSlots?: SpellSlots | null;
  spellsAndAbilities?: SpellOrAbility[];
  entryIdCount?: number;
  legendaryActions?: Uses | null;
  legendaryResistance?: Uses | null;
  srdMonster?: string | null;
  selected?: boolean;
  /** The Player ID of the Player who Controls it (ADR 0004). */
  controllerId?: string | null;
  reactionUsed?: boolean;
  reactionRestoredInRound?: number | null;

  constructor(data: CreatureData) {
    const {
      name,
      initiative,
      initiativeRoll,
      initiativeTieBreaker,
      initiativeModifier,
      alias,
      healthPoints,
      maxHealthPoints,
      armorClass,
      temporaryHealthPoints,
      id,
      alive,
      conditions,
      notes,
      locked,
      shownToPlayers,
      hitPointsShownToPlayers,
      statBlock,
      totalSpellSlots,
      usedSpellSlots,
      spellsAndAbilities,
      entryIdCount,
      legendaryActions,
      legendaryResistance,
      srdMonster,
      selected,
      controllerId,
      reactionUsed,
      reactionRestoredInRound,
    } = data;

    this.data = data;
    this.name = name;
    this.initiative = initiative;
    this.initiativeRoll = initiativeRoll;
    this.initiativeTieBreaker = initiativeTieBreaker;
    this.initiativeModifier = initiativeModifier;
    this.alias = alias;
    this.healthPoints = healthPoints;
    this.maxHealthPoints = maxHealthPoints;
    this.armorClass = armorClass;
    this.temporaryHealthPoints = temporaryHealthPoints;
    this.id = id;
    this.alive = alive;
    this.conditions = conditions;
    this.notes = notes;
    this.locked = locked;
    this.shownToPlayers = shownToPlayers;
    this.hitPointsShownToPlayers = hitPointsShownToPlayers;
    this.statBlock = statBlock;
    this.totalSpellSlots = totalSpellSlots;
    this.usedSpellSlots = usedSpellSlots;
    this.spellsAndAbilities = spellsAndAbilities;
    this.entryIdCount = entryIdCount;
    this.legendaryActions = legendaryActions;
    this.legendaryResistance = legendaryResistance;
    this.srdMonster = srdMonster;
    this.selected = selected;
    this.controllerId = controllerId;
    this.reactionUsed = reactionUsed;
    this.reactionRestoredInRound = reactionRestoredInRound;
  }

  toggleSelect() {
    return new Creature({
      ...this.data,
      selected: !this.selected,
    });
  }

  unselect() {
    return new Creature({
      ...this.data,
      selected: false,
    });
  }

  lock() {
    return new Creature({
      ...this.data,
      locked: true,
    });
  }

  unlock() {
    return new Creature({
      ...this.data,
      locked: false,
    });
  }

  show() {
    return new Creature({
      ...this.data,
      shownToPlayers: true,
    });
  }

  hide() {
    return new Creature({
      ...this.data,
      shownToPlayers: false,
    });
  }

  showHitPoints() {
    return new Creature({
      ...this.data,
      hitPointsShownToPlayers: true,
    });
  }

  hideHitPoints() {
    return new Creature({
      ...this.data,
      hitPointsShownToPlayers: false,
    });
  }

  kill(round: number) {
    const healthPoints = this.healthPoints === undefined ? undefined : 0;
    const conditions = addCondition('Unconscious', this, round);

    const newData = {
      ...this.data,
      alive: false,
      healthPoints,
      conditions,
    };
    return new Creature(newData);
  }

  stabilize() {
    return new Creature({
      ...this.data,
      alive: true,
    });
  }

  serialize(): CreatureData {
    return {
      name: this.name,
      initiative: this.initiative,
      initiativeRoll: this.initiativeRoll,
      initiativeTieBreaker: this.initiativeTieBreaker,
      initiativeModifier: this.initiativeModifier,
      alias: this.alias,
      healthPoints: this.healthPoints,
      maxHealthPoints: this.maxHealthPoints,
      armorClass: this.armorClass,
      temporaryHealthPoints: this.temporaryHealthPoints,
      id: this.id,
      alive: this.alive,
      conditions: this.conditions,
      notes: this.notes,
      locked: this.locked,
      shownToPlayers: this.shownToPlayers,
      hitPointsShownToPlayers: this.hitPointsShownToPlayers,
      statBlock: this.statBlock,
      totalSpellSlots: this.totalSpellSlots,
      usedSpellSlots: this.usedSpellSlots,
      spellsAndAbilities: this.spellsAndAbilities,
      entryIdCount: this.entryIdCount,
      legendaryActions: this.legendaryActions,
      legendaryResistance: this.legendaryResistance,
      srdMonster: this.srdMonster,
      selected: this.selected,
      controllerId: this.controllerId,
      reactionUsed: this.reactionUsed,
      reactionRestoredInRound: this.reactionRestoredInRound,
    };
  }
}
