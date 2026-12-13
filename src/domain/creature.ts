import { addCondition } from '../state/ConditionsManager';
import type {
  Condition,
  Creature as CreatureData,
  DiceRoll,
  Note,
  Spells,
  SpellSlots,
} from './types';

export default class Creature {
  data: CreatureData;
  name: string;
  initiative?: number | null;
  initiativeRoll?: DiceRoll | null;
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
  shared: boolean;
  hitPointsShared: boolean;
  statBlock?: string | null;
  totalSpellSlots?: SpellSlots | null;
  usedSpellSlots?: SpellSlots | null;
  spells?: Spells;
  selected?: boolean;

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
      shared,
      hitPointsShared,
      statBlock,
      totalSpellSlots,
      usedSpellSlots,
      spells,
      selected,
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
    this.shared = shared;
    this.hitPointsShared = hitPointsShared;
    this.statBlock = statBlock;
    this.totalSpellSlots = totalSpellSlots;
    this.usedSpellSlots = usedSpellSlots;
    this.spells = spells;
    this.selected = selected;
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

  share() {
    return new Creature({
      ...this.data,
      shared: true,
    });
  }

  unshare() {
    return new Creature({
      ...this.data,
      shared: false,
    });
  }

  shareHitPoints() {
    return new Creature({
      ...this.data,
      hitPointsShared: true,
    });
  }

  unshareHitPoints() {
    return new Creature({
      ...this.data,
      hitPointsShared: false,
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
      shared: this.shared,
      hitPointsShared: this.hitPointsShared,
      statBlock: this.statBlock,
      totalSpellSlots: this.totalSpellSlots,
      usedSpellSlots: this.usedSpellSlots,
      spells: this.spells,
      selected: this.selected,
    };
  }
}
