// A save written by an older build loads, fitted to what this build keeps
// (ADR 0012): it worked yesterday, so it works today. Each fit keeps the
// meaning where it can. One that cuts something away says so, so the save as
// it was can be kept to download.

import { armorClassFrom } from '../domain/armorClass';
import {
  MAX_CREATURES,
  MAX_CREATURE_NAME_LENGTH,
  MAX_NOTES,
  MAX_NOTE_LENGTH,
} from '../domain/limits';
import { removeCreature } from './CreatureListManager';
import type { Battle } from '../domain/types';

/** A Battle, and whether fitting it cut anything away. */
export type Fitted<T> = { battle: T; shortened: boolean };

type Stored = Record<string, unknown>;

const isStored = (value: unknown): value is Stored =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Fits each value it is given, noting whether any was cut. A value of the
 * wrong kind is left as it is, for the schema to refuse.
 */
function fitter() {
  let shortened = false;
  const clipped = (value: unknown, max: number) => {
    if (typeof value !== 'string' || value.length <= max) return value;
    shortened = true;
    return value.slice(0, max);
  };
  const first = (list: unknown[], max: number) => {
    if (list.length > max) shortened = true;
    return list.slice(0, max);
  };
  return { clipped, first, shortened: () => shortened };
}

type Fitter = ReturnType<typeof fitter>;

function fitCreature(creature: Stored, { clipped, first }: Fitter): Stored {
  const { armorClass, name, alias, notes } = creature;
  return {
    ...creature,
    // Until #283 the create creature form kept a typed Armor Class as text:
    // the same Armor Class, so nothing is cut.
    armorClass: typeof armorClass === 'string' ? armorClassFrom(armorClass) : armorClass,
    // Until #259 a rename, an Alias and a group's " #N" weren't held to the length.
    name: clipped(name, MAX_CREATURE_NAME_LENGTH),
    alias: clipped(alias, MAX_CREATURE_NAME_LENGTH),
    // Until #259 the Dungeon Master's notes had no limits.
    notes: Array.isArray(notes)
      ? first(notes, MAX_NOTES).map((note) =>
          isStored(note) ? { ...note, text: clipped(note.text, MAX_NOTE_LENGTH) } : note,
        )
      : notes,
  };
}

/** A stored Battle, in this build's save format, with each Creature's values fitted. */
export function fitStoredValues(stored: Stored): Fitted<Stored> {
  const { creatures } = stored;
  if (!Array.isArray(creatures)) return { battle: stored, shortened: false };
  const fit = fitter();
  const battle = {
    ...stored,
    creatures: creatures.map((creature) =>
      isStored(creature) ? fitCreature(creature, fit) : creature,
    ),
  };
  return { battle, shortened: fit.shortened() };
}

/**
 * A loaded Battle brought within MAX_CREATURES (until #259 nothing stopped
 * one growing past it). The last in the initiative order go, as the Dungeon
 * Master's remove would take them, but never the Creature whose turn it is.
 */
export function fitCreatureCount(battle: Battle): Fitted<Battle> {
  const extra = battle.creatures.length - MAX_CREATURES;
  if (extra <= 0) return { battle, shortened: false };
  const active = battle.creatures[battle.activeCreature ?? -1];
  const removed = battle.creatures
    .filter((creature) => creature !== active)
    .slice(-extra)
    .map(({ id }) => id);
  const trimmed = removed.reduce(removeCreature, battle);
  const kept = new Set(trimmed.creatures.map(({ id }) => id));
  const { focusedCreature, turns } = trimmed;
  return {
    battle: {
      ...trimmed,
      turns: turns?.filter((id) => kept.has(id)),
      focusedCreature:
        focusedCreature != null && focusedCreature < trimmed.creatures.length
          ? focusedCreature
          : null,
      // The removals aren't the Dungeon Master's to hear: the load's line stays.
      ariaAnnouncements: battle.ariaAnnouncements,
    },
    shortened: true,
  };
}
