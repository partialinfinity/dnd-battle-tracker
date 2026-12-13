// PROTOTYPE (throwaway, branch prototype/player-control): an in-memory stub of
// one Player's side of Control, for "Prototype the Player view:
// self-identifying and editing a Controlled Creature". Nothing talks to the
// relay: the Dungeon Master's Battle lives here, and an intent "arrives" after
// a fake round trip, then the next Shared Battle is projected from it.
import { useSyncExternalStore } from 'react';
import { newBattleState } from '../state/BattleManager';
import { addCreature } from '../state/CreatureListManager';
import {
  addNoteToCreature,
  addTotalSpellSlots,
  addUsedSpellSlots,
  damageCreature,
  hideCreature,
  hideCreatureHitPoints,
  setAlias,
  showCreatureHitPoints,
} from '../state/CreatureManager';
import { nextInitiative } from '../state/InitiativeManager';
import { projectSharedBattle } from '../sharing/projection';
import type { Battle, Creature, DisplayedCreature } from '../domain/types';
import type { PlayerStatus } from '../sharing/playerClient';

export type Variant = 'A' | 'B' | 'C';
export const VARIANTS: Variant[] = ['A', 'B', 'C'];
export const VARIANT_NAMES: Record<Variant, string> = {
  A: 'In place: your cards are the full card',
  B: 'Dock: a Your Creatures panel',
  C: 'Sheet: tap your card, edit, Send',
};

export const ME = 'a7f31c08';
const OTHER = 'b2e94077';

export type Toast = { key: number; text: string; tone: 'info' | 'problem' };

type State = {
  variant: Variant;
  dm: Battle;
  /** Creature id → Player ID: the real thing is `controllerId` on the Creature. */
  controllers: Record<number, string>;
  status: PlayerStatus;
  /** null until the Player names themselves; "" when they chose no name. */
  displayName: string | null;
  /** `${creatureId}` → what is on its way, e.g. ["HP", "Poisoned"]. */
  pending: Record<number, string[]>;
  toasts: Toast[];
  log: string[];
  seq: number;
  latencyMs: number;
};

function initialVariant(): Variant {
  const v = new URLSearchParams(window.location.search).get('variant');
  return VARIANTS.includes(v as Variant) ? (v as Variant) : 'A';
}

type Seed = { name: string; init: number; hp: number; ac: number; quantity?: number };
const seeds: Seed[] = [
  { name: 'Aria Thornwood', init: 19, hp: 45, ac: 15 },
  { name: 'Dire Wolf', init: 17, hp: 37, ac: 14 },
  { name: 'Young Green Dragon', init: 16, hp: 136, ac: 18 },
  { name: 'Goblin', init: 14, hp: 7, ac: 15, quantity: 2 },
  { name: 'Owl Familiar', init: 13, hp: 1, ac: 11 },
  { name: 'Brother Tomas', init: 12, hp: 31, ac: 18 },
  { name: 'Ogre', init: 8, hp: 59, ac: 11 },
];

function seedBattle(): { dm: Battle; controllers: Record<number, string> } {
  let b = newBattleState();
  for (const { name, init, hp, ac, quantity } of seeds) {
    b = addCreature(b, {
      name,
      quantity,
      initiative: () => ({
        result: init,
        terms: [{ type: 'dice', term: '1d20', rolls: [String(init)] }],
      }),
      healthPoints: () => hp,
      armorClass: ac,
    });
  }
  const id = (name: string) => b.creatures.find((c) => c.name === name)!.id;
  b = nextInitiative(b);
  b = nextInitiative(b);
  b = damageCreature(b, id('Aria Thornwood'), 17);
  b = addNoteToCreature(b, id('Aria Thornwood'), 'Poisoned', true);
  b = addNoteToCreature(b, id('Aria Thornwood'), 'Bless from Tomas, 1 min', false);
  b = addTotalSpellSlots(b, id('Aria Thornwood'), '1st', 4);
  b = addTotalSpellSlots(b, id('Aria Thornwood'), '2nd', 2);
  b = addUsedSpellSlots(b, id('Aria Thornwood'), '1st', 1);
  b = damageCreature(b, id('Goblin #2'), 3);
  b = damageCreature(b, id('Young Green Dragon'), 41);
  // The Dire Wolf goes by an Alias: its Controller sees "Wolf" too.
  b = setAlias(b, id('Dire Wolf'), 'Wolf');
  b = damageCreature(b, id('Dire Wolf'), 9);
  // The Owl Familiar is hidden from Players, HP and all: only its Controller sees it.
  b = hideCreature(b, id('Owl Familiar'));
  b = hideCreatureHitPoints(b, id('Owl Familiar'));
  b = hideCreature(b, id('Ogre'));
  for (const name of ['Aria Thornwood', 'Brother Tomas']) {
    b = showCreatureHitPoints(b, id(name));
  }
  const controllers = {
    [id('Aria Thornwood')]: ME,
    [id('Dire Wolf')]: ME,
    [id('Owl Familiar')]: ME,
    [id('Brother Tomas')]: OTHER,
  };
  return { dm: { ...b, ariaAnnouncements: [] }, controllers };
}

let state: State = {
  variant: initialVariant(),
  ...seedBattle(),
  status: 'live',
  displayName: null,
  pending: {},
  toasts: [],
  log: [],
  seq: 0,
  latencyMs: 700,
};

const listeners = new Set<() => void>();
function set(update: Partial<State>) {
  state = { ...state, ...update };
  listeners.forEach((l) => l());
}

export function usePlayerProto() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export const active = import.meta.env.DEV;

export function setVariant(variant: Variant) {
  const url = new URL(window.location.href);
  url.searchParams.set('variant', variant);
  window.history.replaceState(null, '', url);
  set({ variant });
}

function toast(text: string, tone: Toast['tone'] = 'info') {
  const key = state.seq + 1;
  set({ seq: key, toasts: [...state.toasts, { key, text, tone }] });
  setTimeout(() => dismissToast(key), 5000);
}
export function dismissToast(key: number) {
  set({ toasts: state.toasts.filter((t) => t.key !== key) });
}

function log(line: string) {
  set({ log: [line, ...state.log].slice(0, 12) });
}

export const isMine = (creatureId: number, s = state) => s.controllers[creatureId] === ME;

/** What the Controller sees of a Creature they Control: all of it, the Alias as its name. */
function controllerCopy(c: Creature): Creature {
  return { ...c, name: c.alias || c.name, alias: null, selected: false };
}

/**
 * The Player's view: the Shared Battle, with each Creature they Control
 * replaced by their complete copy (hidden ones put back in order), and the
 * real turn while one of theirs has it.
 */
export function playerBattle(s = state) {
  const shared = projectSharedBattle(s.dm as Parameters<typeof projectSharedBattle>[0]);
  const byId = new Map(shared.creatures.map((c) => [c.id, c]));
  const creatures: DisplayedCreature[] = s.dm.creatures
    .filter((c) => isMine(c.id, s) || byId.has(c.id))
    .map((c) => (isMine(c.id, s) ? controllerCopy(c) : (byId.get(c.id) as DisplayedCreature)));
  const real = s.dm.creatures[s.dm.activeCreature ?? -1];
  const mineHasTurn = real && isMine(real.id, s) && !real.shownToPlayers;
  return {
    battleId: shared.battleId,
    round: mineHasTurn ? s.dm.round : shared.round,
    activeCreatureId: mineHasTurn ? real.id : shared.activeCreatureId,
    creatures,
  };
}

export function myCreatures(s = state) {
  return s.dm.creatures.filter((c) => isMine(c.id, s)).map(controllerCopy);
}

/**
 * A Controller's intent: marked pending, "sent", applied to the Dungeon
 * Master's Battle after the round trip (Control checked when it arrives),
 * then the next Shared Battle shows it. Dropped while the Dungeon Master is away.
 */
export function sendIntent(
  creatureId: number,
  what: string,
  apply: (b: Battle) => Battle,
): boolean {
  const name = state.dm.creatures.find((c) => c.id === creatureId);
  const label = name ? name.alias || name.name : '?';
  if (state.status !== 'live') {
    log(`✗ dropped (dungeon-master-away): ${label} ${what}`);
    toast(`Not sent: the Dungeon Master is away. ${label}'s ${what} is unchanged.`, 'problem');
    return false;
  }
  log(`→ sent: ${label} ${what}`);
  set({ pending: { ...state.pending, [creatureId]: [...(state.pending[creatureId] ?? []), what] } });
  setTimeout(() => {
    const rest = (state.pending[creatureId] ?? []).filter((w, i, all) => i !== all.indexOf(what));
    const pending = { ...state.pending, [creatureId]: rest };
    if (!isMine(creatureId)) {
      log(`✗ rejected (no Control): ${label} ${what}`);
      set({ pending });
      return;
    }
    log(`✓ applied: ${label} ${what}`);
    set({ dm: apply(state.dm), pending });
  }, state.latencyMs);
  return true;
}

export function releaseControl(creatureId: number) {
  const c = state.dm.creatures.find((x) => x.id === creatureId);
  if (state.status !== 'live') {
    toast("Not sent: the Dungeon Master is away. You still Control it.", 'problem');
    return;
  }
  log(`→ sent: releaseControl ${c?.alias || c?.name}`);
  const controllers = { ...state.controllers };
  delete controllers[creatureId];
  setTimeout(() => {
    set({ controllers });
    toast(`You released Control of ${c?.alias || c?.name}. Only the Dungeon Master can give it back.`);
  }, state.latencyMs);
}

export function setDisplayName(name: string) {
  log(`→ hello: display name "${name}"`);
  set({ displayName: name.trim() });
}

// ---- the Dungeon Master's side, simulated ----

export function dmToggleAway() {
  const status: PlayerStatus = state.status === 'live' ? 'waiting' : 'live';
  log(status === 'live' ? 'DM is back' : 'DM away (or Suspended)');
  set({ status });
}

export function dmNextTurn() {
  set({ dm: nextInitiative(state.dm) });
}

export function dmDamageAria() {
  const aria = state.dm.creatures.find((c) => c.name === 'Aria Thornwood');
  if (!aria) return;
  log('DM: Aria takes 6');
  set({ dm: damageCreature(state.dm, aria.id, 6) });
}

export function dmToggleControl(name: string) {
  const c = state.dm.creatures.find((x) => x.name === name);
  if (!c) return;
  const controllers = { ...state.controllers };
  const shown = c.alias || c.name;
  if (controllers[c.id] === ME) {
    delete controllers[c.id];
    toast(`The Dungeon Master took back Control of ${shown}.`);
  } else {
    controllers[c.id] = ME;
    toast(`The Dungeon Master gave you Control of ${shown}.`);
  }
  set({ controllers });
}

export function resetName() {
  set({ displayName: null });
}

export function setLatency(latencyMs: number) {
  set({ latencyMs });
}

export function stateSummary(s = state) {
  return {
    status: s.status,
    displayName: s.displayName,
    youControl: myCreatures(s).map((c) => c.name),
    pending: Object.fromEntries(Object.entries(s.pending).filter(([, v]) => v.length)),
    relay: s.log,
  };
}
