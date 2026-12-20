// PROTOTYPE (#216), throwaway: a Creature with every row, two with some, one with none.
import { SAVE_FORMAT_VERSION } from '../state/saveFormat';
import type { Battle, Creature, SpellOrAbility } from '../domain/types';

const creature = (overrides: Partial<Creature> & Pick<Creature, 'id' | 'name'>): Creature => ({
  initiative: undefined,
  initiativeRoll: undefined,
  initiativeTieBreaker: null,
  healthPoints: 40,
  maxHealthPoints: 40,
  temporaryHealthPoints: null,
  alive: true,
  conditions: [],
  notes: [],
  locked: false,
  shownToPlayers: true,
  hitPointsShownToPlayers: true,
  statBlock: null,
  armorClass: 15,
  totalSpellSlots: null,
  usedSpellSlots: null,
  spellsAndAbilities: [],
  entryIdCount: 0,
  selected: false,
  ...overrides,
});

const dragon: SpellOrAbility[] = [
  {
    id: 0,
    name: 'Acid Breath',
    usedAs: 'limitedUse',
    limit: { type: 'recharge', from: 5 },
    total: 1,
    used: 0,
    spells: [],
  },
  { id: 1, name: 'Pounce', usedAs: 'legendaryAction', cost: 1, oncePerTurn: false },
];

const mage: SpellOrAbility[] = [
  { id: 0, name: 'Mage Hand', usedAs: 'atWill', level: 0, srdSpell: 'mage-hand' },
  {
    id: 1,
    name: 'Fireball',
    usedAs: 'limitedUse',
    limit: { type: 'perDay' },
    total: 2,
    used: 1,
    spells: [{ id: 1, name: 'Fireball', level: 4, srdSpell: 'fireball' }],
  },
];

const cleric: SpellOrAbility[] = [
  { id: 0, name: 'Cure Wounds', usedAs: 'slots', level: 1, srdSpell: 'cure-wounds' },
  { id: 1, name: 'Spirit Guardians', usedAs: 'slots', level: 3, srdSpell: 'spirit-guardians' },
  { id: 2, name: 'Shield', usedAs: 'slots', level: 1, srdSpell: 'shield' },
];

export const sampleBattle = (): Battle => ({
  creatures: [
    creature({
      id: 0,
      name: 'Adult Black Dragon',
      initiative: 21,
      srdMonster: 'adult-black-dragon',
      spellsAndAbilities: dragon,
      entryIdCount: 2,
      legendaryActions: { total: 3, used: 1 },
      legendaryResistance: { total: 3, used: 1 },
    }),
    creature({
      id: 1,
      name: 'Morwen',
      initiative: 18,
      totalSpellSlots: { '1st': 4, '3rd': 2 },
      usedSpellSlots: { '1st': 2 },
      spellsAndAbilities: cleric,
      entryIdCount: 3,
    }),
    creature({
      id: 2,
      name: 'Mage',
      initiative: 14,
      srdMonster: 'mage',
      spellsAndAbilities: mage,
      entryIdCount: 2,
    }),
    creature({
      id: 3,
      name: 'Wellby',
      initiative: 9,
      conditions: [
        { text: 'Stunned', appliedAtRound: 1, appliedAtSeconds: 0, id: 'stunned', url: '' },
      ],
    }),
  ],
  creatureIdCount: 4,
  activeCreature: 0,
  focusedCreature: undefined,
  round: 1,
  turn: 0,
  turns: [0],
  ariaAnnouncements: [],
  errors: [],
  sharing: 'notShared',
  battleTrackerVersion: 'prototype',
  saveFormatVersion: SAVE_FORMAT_VERSION,
});
