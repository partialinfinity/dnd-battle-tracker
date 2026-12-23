import type { MonsterStats } from '../../../srd';

/** What the Add Creature form holds: each field as typed. */
export type CreatureForm = {
  name: string;
  initiative: string | number;
  healthPoints: string | number;
  armorClass: string | number;
  quantity: string | number;
  alias: string;
  rollEachInitiative: boolean;
  rollEachHp: boolean;
  moreOptions: boolean;
  /** The SRD monster its values came from. */
  stats: MonsterStats | null;
};

export const EMPTY_FORM: CreatureForm = {
  name: '',
  initiative: '',
  healthPoints: '',
  armorClass: '',
  quantity: 1,
  alias: '',
  rollEachInitiative: false,
  rollEachHp: false,
  moreOptions: false,
  stats: null,
};

/** The fields a monster's stats fill in. */
const STAT_FIELDS = ['healthPoints', 'initiative', 'armorClass'] as const;

function initiativeRoll(modifier: number | null) {
  if (modifier === null) return '';
  if (modifier === 0) return '1d20';
  return `1d20${modifier > 0 ? '+' : ''}${modifier}`;
}

/** What a monster's stats put in each field. */
const statValues = (stats: MonsterStats) => ({
  healthPoints: stats.hitPoints || stats.hitPointsRoll || '',
  initiative: initiativeRoll(stats.initiativeModifier),
  armorClass: stats.armorClass || '',
});

/** The form with a monster's stats, in the fields still empty. */
export function withStats(form: CreatureForm, stats: MonsterStats): CreatureForm {
  const filled = statValues(stats);
  const next: CreatureForm = { ...form, stats };
  for (const field of STAT_FIELDS) {
    if (form[field] === '') next[field] = filled[field];
  }
  return next;
}

/** The form without its monster's stats. Values typed over them stay. */
export function withoutStats(form: CreatureForm): CreatureForm {
  const { stats } = form;
  if (!stats) return form;

  const filled = statValues(stats);
  const next: CreatureForm = { ...form, stats: null };
  for (const field of STAT_FIELDS) {
    const rolled = field === 'healthPoints' && form[field] === stats.hitPointsRoll;
    if (form[field] === filled[field] || rolled) next[field] = '';
  }
  return next;
}

/** The form for a monster just chosen: the last one's values go, whoever's they were. */
export const forMonster = (form: CreatureForm, name: string): CreatureForm => ({
  ...form,
  name,
  healthPoints: '',
  initiative: '',
  armorClass: '',
  stats: null,
});

/** A renamed monster keeps its stats; a cleared name drops them. */
export const renamed = (form: CreatureForm, name: string): CreatureForm => ({
  ...(name === '' ? withoutStats(form) : form),
  name,
});

/** The form after Add: the fields clear, the switches and More options stay as they were. */
export const cleared = ({ rollEachInitiative, rollEachHp, moreOptions }: CreatureForm) => ({
  ...EMPTY_FORM,
  rollEachInitiative,
  rollEachHp,
  moreOptions,
});

/** More than one Creature, or a dice roll for how many. */
const manyCreatures = (quantity: string) => quantity.includes('d') || parseInt(quantity, 10) > 1;

/** More options opens by itself for more than one Creature. */
export const withQuantity = (form: CreatureForm, quantity: string): CreatureForm => ({
  ...form,
  quantity,
  moreOptions: form.moreOptions || manyCreatures(quantity),
});
