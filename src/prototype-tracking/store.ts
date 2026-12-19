// PROTOTYPE (#158), throwaway. In-memory spellcasting state for seeded Creatures,
// keyed by Creature id. Nothing is saved: reload to reset.
import { useSyncExternalStore } from 'react';
import { nextInitiative } from '../state/InitiativeManager';
import { newBattleState } from '../state/BattleManager';
import type { Battle, Creature } from '../domain/types';

export const isPrototypeTracking = () =>
  new URLSearchParams(window.location.search).get('prototype') === 'adding';

export type Kind = 'atWill' | 'slot' | 'limited' | 'legendary';

export type Entry = {
  id: string;
  name: string;
  kind: Kind;
  /** Typed by the Dungeon Master or Controller. */
  note?: string;
  /** Not a spell: a monster's or homebrew ability. */
  ability?: boolean;
  /** The spells sharing a Limited Use's count. */
  spells?: string[];
  detail?: string;
  level?: string;
  /** Limited Uses. */
  max?: number;
  used?: number;
  /** "/day" and so on; a recharge ability has recharge instead. */
  per?: string;
  /** Recharges on this d6 roll or higher. */
  recharge?: number;
  /** A Legendary Action's cost from the pool. */
  cost?: number;
};

type Count = { total: number; used: number };

export type Tracking = {
  entries: Entry[];
  slots: Record<string, Count>;
  pool?: Count;
  resistance?: Count;
  /** Whose turn is running, while a Legendary Action can still follow it. */
  cue: string | false;
  /** Spent recharge abilities to roll for, this turn. */
  prompts: string[];
  lastRoll?: string;
  undo?: { message: string; before: Tracking };
};

/** An entry being added or changed. */
export type Draft = Omit<Entry, 'id'> & {
  id?: string;
  joinId?: string;
  groupName?: string;
  slotTotal?: number;
};

export const LEVELS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];

const legendary = (id: string, name: string, cost: number, detail: string): Entry => ({
  id,
  name,
  cost,
  detail,
  kind: 'legendary',
});

const initial: Record<number, Tracking> = {
  // Adult Red Dragon
  0: {
    entries: [
      { id: 'dm', name: 'Detect Magic', kind: 'atWill' },
      { id: 'cmd', name: 'Command', kind: 'atWill' },
      { id: 'sr', name: 'Scorching Ray', kind: 'limited', max: 1, used: 0, per: '/day' },
      {
        id: 'fb',
        name: 'Fire Breath',
        kind: 'limited',
        max: 1,
        used: 1,
        recharge: 5,
        detail: '60-foot cone, DC 21 Dexterity, 17d6 Fire.',
      },
      legendary('cp', 'Commanding Presence', 1, 'Casts Command.'),
      legendary('fr', 'Fiery Rays', 2, 'Casts Scorching Ray.'),
      legendary('pn', 'Pounce', 1, 'Moves half its Speed and Rends once.'),
    ],
    slots: {},
    pool: { total: 3, used: 0 },
    resistance: { total: 3, used: 1 },
    cue: false,
    prompts: [],
  },
  // Wizard
  1: {
    entries: [
      { id: 'fbolt', name: 'Fire Bolt', kind: 'atWill' },
      { id: 'hand', name: 'Mage Hand', kind: 'atWill' },
      { id: 'mm', name: 'Magic Missile', kind: 'slot', level: '1st' },
      { id: 'shield', name: 'Shield', kind: 'slot', level: '1st' },
      { id: 'misty', name: 'Misty Step', kind: 'slot', level: '2nd' },
      { id: 'fireball', name: 'Fireball', kind: 'slot', level: '3rd' },
      { id: 'recovery', name: 'Arcane Recovery', kind: 'limited', max: 1, used: 0, per: '/day' },
    ],
    slots: {
      '1st': { total: 4, used: 1 },
      '2nd': { total: 3, used: 0 },
      '3rd': { total: 2, used: 2 },
    },
    cue: false,
    prompts: [],
  },
  // Lich
  2: {
    entries: [
      { id: 'ray', name: 'Ray of Frost', kind: 'atWill' },
      { id: 'mh', name: 'Mage Hand', kind: 'atWill' },
      { id: 'shield', name: 'Shield', kind: 'slot', level: '1st' },
      { id: 'hold', name: 'Hold Person', kind: 'slot', level: '2nd' },
      { id: 'counter', name: 'Counterspell', kind: 'slot', level: '3rd' },
      { id: 'fod', name: 'Finger of Death', kind: 'limited', max: 1, used: 0, per: '/day' },
      { id: 'dim', name: 'Dimension Door', kind: 'limited', max: 3, used: 1, per: '/day' },
      legendary('dt', 'Deathly Teleport', 1, 'Teleports and deals Necrotic damage.'),
      legendary('dg', 'Disrupt Life', 3, 'Each creature within 20 feet takes Necrotic damage.'),
      legendary('fg', 'Frightening Gaze', 2, 'Casts Fear.'),
    ],
    undo: undefined,
    slots: {
      '1st': { total: 4, used: 0 },
      '2nd': { total: 3, used: 1 },
      '3rd': { total: 3, used: 0 },
    },
    pool: { total: 3, used: 0 },
    resistance: { total: 4, used: 0 },
    cue: false,
    prompts: [],
  },
  // Borin: nothing yet
  3: { entries: [], slots: {}, cue: false, prompts: [] },
};

// The seeded abilities aren't spells.
['fb', 'cp', 'fr', 'pn'].forEach(
  (id) => (initial[0].entries.find((e) => e.id === id)!.ability = true),
);
['dt', 'dg', 'fg'].forEach((id) => (initial[2].entries.find((e) => e.id === id)!.ability = true));
initial[1].entries.find((e) => e.id === 'recovery')!.ability = true;

const monsterAbilities: Record<number, Draft[]> = Object.fromEntries(
  [0, 2].map((id) => [id, structuredClone(initial[id].entries.filter((e) => e.ability))]),
);
/** What a monster link offers to add back. */
export const abilitiesOf = (id: number): Draft[] =>
  (monsterAbilities[id] ?? [])
    .filter((a) => !data[id].entries.some((e) => e.name === a.name))
    .map(({ id: _, ...rest }) => ({ level: '1st', per: '/day', max: 1, cost: 1, ...rest }));

let view = { controller: false, offline: false };
export const setView = (patch: Partial<typeof view>) => {
  view = { ...view, ...patch };
  emit();
};
const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l));
export const useView = () => useSyncExternalStore(subscribe, () => view);
export const useCreatureName = (id: number) =>
  useSyncExternalStore(subscribe, () => names[id] ?? '');

let data = structuredClone(initial);
let seenTurn: string | null = null;
let names: Record<number, string> = {};
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function useTracking(id: number): Tracking | undefined {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => data[id],
  );
}

/** The Creatures that could take a Legendary Action when this turn ends. */
export function useCanAct(): string[] {
  const all = useAllTracking();
  return Object.entries(all)
    .filter(([, t]) => t.cue)
    .map(([id]) => names[Number(id)]);
}

export function useAllTracking() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => data,
  );
}

function change(id: number, update: (t: Tracking) => void) {
  const next = structuredClone(data[id]);
  update(next);
  data = { ...data, [id]: next };
  emit();
}

let nextId = 0;

/** Writes a draft into the list, keeping the counts that already exist. */
function place(t: Tracking, draft: Draft, at = t.entries.length): string {
  const { joinId, groupName, slotTotal, ...fields } = draft;
  const joined = t.entries.find((e) => e.id === joinId);
  if (fields.kind === 'limited' && joined) {
    joined.spells = [...(joined.spells ?? [joined.name]), fields.name];
    joined.name = groupName ?? joined.name;
    return joined.id;
  }
  const entry: Entry = { ...fields, id: fields.id ?? `new${nextId++}` };
  if (entry.kind === 'limited') {
    entry.max ||= 1;
    entry.used = Math.min(entry.used ?? 0, entry.max);
    entry.per ||= '/day';
  }
  if (entry.kind === 'legendary') {
    entry.cost ||= 1;
    t.pool ??= { total: 3, used: 0 };
  }
  if (entry.kind === 'slot') {
    entry.level ||= '1st';
    const count = t.slots[entry.level];
    const total = slotTotal ?? count?.total ?? 2;
    t.slots[entry.level] = { total, used: Math.min(count?.used ?? 0, total) };
  }
  t.entries.splice(at, 0, entry);
  return entry.id;
}

/** The pool goes with the last Legendary Action. */
function tidy(t: Tracking) {
  if (!t.entries.some((e) => e.kind === 'legendary')) {
    t.pool = undefined;
    t.cue = false;
  }
}

const step = (count: Count, by: number) => {
  count.used = Math.max(0, Math.min(count.total, count.used + by));
};

/** A use made by clicking a name, so it says what it spent and can be taken back. */
function spendWith(id: number, spend: (t: Tracking) => string) {
  change(id, (t) => {
    const before = structuredClone({ ...t, undo: undefined });
    t.undo = { message: spend(t), before };
  });
}

export const actions = {
  cast: (id: number, entryId: string) =>
    spendWith(id, (t) => {
      const e = t.entries.find((x) => x.id === entryId)!;
      step(t.slots[e.level!], 1);
      return `${e.name}: used a ${e.level}-level slot`;
    }),
  spend: (id: number, entryId: string, label: string) =>
    spendWith(id, (t) => {
      const e = t.entries.find((x) => x.id === entryId)!;
      e.used = Math.min(e.max!, e.used! + 1);
      t.prompts = t.prompts.filter((p) => p !== entryId);
      return `Used ${label}, ${e.max! - e.used} left`;
    }),
  act: (id: number, entryId: string) =>
    spendWith(id, (t) => {
      const e = t.entries.find((x) => x.id === entryId)!;
      step(t.pool!, e.cost!);
      t.cue = false;
      return `Used ${e.name}, ${t.pool!.total - t.pool!.used} Legendary uses left`;
    }),
  add: (id: number, draft: Draft) => {
    let entryId = '';
    change(id, (t) => {
      t.undo = undefined;
      entryId = place(t, draft);
    });
    return entryId;
  },
  change: (id: number, entryId: string, draft: Draft) =>
    change(id, (t) => {
      const at = t.entries.findIndex((e) => e.id === entryId);
      t.entries.splice(at, 1);
      place(t, { ...draft, id: entryId }, at);
      tidy(t);
    }),
  remove: (id: number, entryId: string, spell?: string) =>
    change(id, (t) => {
      const before = structuredClone({ ...t, undo: undefined });
      const entry = t.entries.find((e) => e.id === entryId)!;
      if (spell && entry.spells && entry.spells.length > 1) {
        entry.spells = entry.spells.filter((s) => s !== spell);
      } else {
        t.entries = t.entries.filter((e) => e.id !== entryId);
      }
      t.prompts = t.prompts.filter((p) => p !== entryId);
      tidy(t);
      t.undo = { message: `Removed ${spell ?? entry.name}`, before };
    }),
  undo: (id: number) =>
    change(id, (t) => {
      Object.assign(t, { pool: undefined, resistance: undefined }, t.undo!.before);
    }),
  setSlots: (id: number, level: string, total: number) =>
    change(id, (t) => {
      if (total) t.slots[level] = { total, used: Math.min(t.slots[level]?.used ?? 0, total) };
      else delete t.slots[level];
    }),
  setPool: (id: number, total: number) =>
    change(id, (t) => void (t.pool = { total, used: Math.min(t.pool?.used ?? 0, total) })),
  setResistance: (id: number, total: number) =>
    change(
      id,
      (t) =>
        void (t.resistance = total
          ? { total, used: Math.min(t.resistance?.used ?? 0, total) }
          : undefined),
    ),
  slot: (id: number, level: string, by: number) => change(id, (t) => step(t.slots[level], by)),
  uses: (id: number, entryId: string, by: number) =>
    change(id, (t) => {
      const entry = t.entries.find((e) => e.id === entryId)!;
      entry.used = Math.max(0, Math.min(entry.max!, entry.used! + by));
      t.prompts = t.prompts.filter((p) => p !== entryId);
    }),
  resistance: (id: number, by: number) => change(id, (t) => step(t.resistance!, by)),
  pool: (id: number, by: number) => change(id, (t) => step(t.pool!, by)),
  legendary: (id: number, cost: number) =>
    change(id, (t) => {
      step(t.pool!, cost);
      t.cue = false;
    }),
  dismissCue: (id: number) => change(id, (t) => void (t.cue = false)),
  dismissPrompt: (id: number, entryId: string) =>
    change(id, (t) => void (t.prompts = t.prompts.filter((p) => p !== entryId))),
  roll: (id: number, entryId: string) =>
    change(id, (t) => {
      const entry = t.entries.find((e) => e.id === entryId)!;
      const d6 = 1 + Math.floor(Math.random() * 6);
      const ok = d6 >= entry.recharge!;
      if (ok) entry.used = 0;
      t.prompts = t.prompts.filter((p) => p !== entryId);
      t.lastRoll = `${entry.name}: rolled ${d6}, ${ok ? 'recharged' : 'still spent'}`;
    }),
};

/** Refills, prompts and cues as the turn moves forward. */
export function onTurn(creatures: Creature[], activeId: number | null, round: number) {
  const key = `${round}:${activeId}`;
  if (key === seenTurn) return;
  const [seenRound, seenId] = (seenTurn ?? '0:null').split(':');
  const first = seenTurn === null;
  seenTurn = key;

  const order = (r: number, id: number | null) => r * 100 + creatures.findIndex((c) => c.id === id);
  const previousId = seenId === 'null' ? null : Number(seenId);
  const forward = !first && order(round, activeId) > order(Number(seenRound), previousId);
  const activeName = creatures.find((c) => c.id === activeId)?.name;
  names = Object.fromEntries(creatures.map((c) => [c.id, c.name]));
  const next = structuredClone(data);
  creatures.forEach(({ id, alive }) => {
    const t = next[id];
    if (!t) return;
    t.cue = false;
    t.prompts = [];
    t.lastRoll = undefined;
    t.undo = undefined;
    if (!alive) return;
    if (forward && id === activeId) {
      if (t.pool) t.pool.used = 0;
      t.prompts = t.entries.filter((e) => e.recharge && e.used).map((e) => e.id);
    }
    if (t.pool && activeName && id !== activeId && t.pool.used < t.pool.total) t.cue = activeName;
  });
  data = next;
  emit();
}

export function seedBattle(): Battle {
  const creature = (id: number, name: string, initiative: number, hp: number, ac: number) =>
    ({
      id,
      name,
      initiative,
      healthPoints: hp,
      maxHealthPoints: hp,
      armorClass: ac,
      alive: true,
      conditions: [],
      notes: [],
      locked: false,
      shownToPlayers: true,
      hitPointsShownToPlayers: false,
    }) as Creature;
  return nextInitiative({
    ...newBattleState(),
    creatures: [
      creature(0, 'Adult Red Dragon', 19, 256, 19),
      creature(1, 'Mira the Wizard', 17, 38, 14),
      creature(2, 'Lich', 14, 315, 20),
      creature(3, 'Borin', 11, 52, 18),
    ],
    creatureIdCount: 4,
  });
}
