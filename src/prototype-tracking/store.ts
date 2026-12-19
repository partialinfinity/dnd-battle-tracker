// PROTOTYPE (#159), throwaway. In-memory spellcasting state for seeded Creatures,
// keyed by Creature id. Nothing is saved: reload to reset.
import { useSyncExternalStore } from 'react';
import { nextInitiative } from '../state/InitiativeManager';
import { newBattleState } from '../state/BattleManager';
import type { Battle, Creature } from '../domain/types';

export const isPrototypeTracking = () =>
  new URLSearchParams(window.location.search).get('prototype') === 'tracking';

export type Entry = {
  id: string;
  name: string;
  kind: 'atWill' | 'slot' | 'limited' | 'legendary';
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
};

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
};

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

const step = (count: Count, by: number) => {
  count.used = Math.max(0, Math.min(count.total, count.used + by));
};

export const actions = {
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
