// PROTOTYPE (throwaway, branch prototype/grant-control): an in-memory stub of
// the roster and of Control, for "How should the Dungeon Master see joined
// Players and grant or revoke Control?". Nothing here talks to the relay.
import { useSyncExternalStore } from 'react';
import type { Creature } from '../domain/types';

export type Variant = 'A' | 'B' | 'C';
export const VARIANTS: Variant[] = ['A', 'B', 'C'];
export const VARIANT_NAMES: Record<Variant, string> = {
  A: 'Creature first: More menu',
  B: 'Player first: Players panel',
  C: 'Ambient: roster strip + card pill',
};

export type Player = {
  id: string;
  name: string | null;
  /** False for a saved Controller not heard from since this page loaded. */
  heard: boolean;
};

export type Notice = {
  key: number;
  playerId: string;
  creatureId: number;
  creatureName: string;
  turn: string;
};

type State = {
  variant: Variant;
  players: Player[];
  /** Creature id → Player ID: the real thing is `controllerId` on the Creature. */
  controllers: Record<number, string>;
  notices: Notice[];
  unread: number;
  spotlight: string | null;
  creatures: Creature[];
  turn: string;
  seq: number;
};

function initialVariant(): Variant {
  const v = new URLSearchParams(window.location.search).get('variant');
  return VARIANTS.includes(v as Variant) ? (v as Variant) : 'A';
}

let state: State = {
  variant: initialVariant(),
  players: [
    { id: 'a7f31c08', name: 'Alice', heard: true },
    { id: 'b2e94077', name: 'Bram', heard: true },
    { id: '9c1e5d21', name: 'Sam', heard: true },
    { id: '3f2a88e4', name: 'Sam', heard: true },
    { id: 'd41b07c9', name: null, heard: true },
    { id: 'e8c3aa51', name: 'Cass', heard: false },
  ],
  controllers: {},
  notices: [],
  unread: 0,
  spotlight: null,
  creatures: [],
  turn: '',
  seq: 0,
};

const listeners = new Set<() => void>();
function set(update: Partial<State>) {
  state = { ...state, ...update };
  listeners.forEach((l) => l());
}

export function useControl() {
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
  set({ variant, spotlight: null });
}

/** "Alice", "Unnamed Player", or "Sam ·9c1e" when two names clash. */
export function playerLabel(player: Player, players = state.players) {
  const base = player.name ?? 'Unnamed Player';
  const clash = players.some((p) => p.id !== player.id && (p.name ?? 'Unnamed Player') === base);
  return clash ? `${base} ·${player.id.slice(0, 4)}` : base;
}

export function findPlayer(id: string | undefined) {
  return state.players.find((p) => p.id === id);
}

export function controlledBy(playerId: string, s = state) {
  return s.creatures.filter((c) => s.controllers[c.id] === playerId);
}

/** Controllers first, then the rest in order of first hello. */
export function roster(s = state) {
  const isController = (p: Player) => controlledBy(p.id, s).length > 0;
  return [...s.players.filter(isController), ...s.players.filter((p) => !isController(p))];
}

/** A saved Controller never heard from goes once they Control nothing. */
function prune(controllers: Record<number, string>) {
  const held = new Set(Object.values(controllers));
  return state.players.filter((p) => p.heard || held.has(p.id));
}

export function grant(creatureId: number, playerId: string) {
  const controllers = { ...state.controllers, [creatureId]: playerId };
  set({ controllers, players: prune(controllers) });
}

export function revoke(creatureId: number) {
  const controllers = { ...state.controllers };
  delete controllers[creatureId];
  set({ controllers, players: prune(controllers) });
}

/** Simulates a Controller's `releaseControl` intent arriving. */
export function simulateRelease() {
  const ids = Object.keys(state.controllers).map(Number);
  if (ids.length === 0) return;
  const creatureId = ids[Math.floor(Math.random() * ids.length)];
  const creature = state.creatures.find((c) => c.id === creatureId);
  const playerId = state.controllers[creatureId];
  const controllers = { ...state.controllers };
  delete controllers[creatureId];
  const seq = state.seq + 1;
  // Their intent arrived, so they have been heard from.
  state = {
    ...state,
    players: state.players.map((p) => (p.id === playerId ? { ...p, heard: true } : p)),
  };
  set({
    controllers,
    players: prune(controllers),
    seq,
    unread: state.unread + 1,
    notices: [
      ...state.notices,
      {
        key: seq,
        playerId,
        creatureId,
        creatureName: creature?.name ?? 'a Creature',
        turn: state.turn,
      },
    ],
  });
}

const JOINERS = ['Dana', null, 'Eli', 'Fenna', 'Alice', null, 'Gus'];
export function simulateJoin() {
  const name = JOINERS[state.seq % JOINERS.length];
  const id = Math.random().toString(16).slice(2, 10);
  set({ seq: state.seq + 1, players: [...state.players, { id, name, heard: true }] });
}

export function dismissNotice(key: number) {
  set({ notices: state.notices.filter((n) => n.key !== key) });
}

export function markRead() {
  if (state.unread) set({ unread: 0 });
}

export function setSpotlight(playerId: string | null) {
  set({ spotlight: state.spotlight === playerId ? null : playerId });
}

export function reportCreatures(creatures: Creature[]) {
  const live = new Set(creatures.map((c) => c.id));
  const controllers = Object.fromEntries(
    Object.entries(state.controllers).filter(([id]) => live.has(Number(id))),
  );
  set({ creatures, controllers });
}

export function reportTurn(turn: string) {
  if (turn !== state.turn) set({ turn });
}

/** After seeding: hand out Control by Creature name. */
export function seedControl(creatures: Creature[]) {
  const byName = (name: string) => creatures.find((c) => c.name === name)?.id;
  const pairs: [string, string][] = [
    ['Aria Thornwood', 'a7f31c08'],
    ['Wolf', 'a7f31c08'],
    ['Brother Tomas', 'b2e94077'],
    ['Pip Underbough', '9c1e5d21'],
    ['Kael', 'e8c3aa51'],
  ];
  const controllers: Record<number, string> = {};
  for (const [name, player] of pairs) {
    const id = byName(name);
    if (id !== undefined) controllers[id] = player;
  }
  set({ creatures, controllers, notices: [], unread: 0 });
}
