import { addAnnouncements } from './announcements';
import type { Battle, Creature } from '../domain/types';
import {
  addNoteToCreature,
  damageCreature,
  healCreature,
  killCreature,
  lockCreature,
  removeNoteFromCreature,
  showCreature,
  stabilizeCreature,
  unlockCreature,
  hideCreature,
} from './CreatureManager';
import { removeCreature } from './CreatureListManager';
import { formatCreatureCount } from '../display/creatureCount';

// What the selection bar does to every selected Creature at once.

const selection = (creatures: Creature[]) => creatures.filter(({ selected }) => selected);

// Runs a one-Creature update over each of these Creatures, counting those it
// changed, and says what happened in one announcement instead of one each.
function eachCreature(
  state: Battle,
  ids: number[],
  update: (state: Battle, id: number) => Battle,
  announce: (changed: number) => string,
): Battle {
  let changed = 0;
  const updated = ids.reduce((current, id) => {
    const next = update(current, id);
    if (next !== current) changed += 1;
    return next;
  }, state);
  if (changed === 0) return state;
  return {
    ...updated,
    ariaAnnouncements: addAnnouncements(state.ariaAnnouncements, announce(changed)),
  };
}

const hasHitPoints = ({ healthPoints }: Creature) =>
  healthPoints !== null && healthPoints !== undefined;

const selectedIds = (state: Battle, include: (creature: Creature) => boolean = () => true) =>
  selection(state.creatures)
    .filter(include)
    .map(({ id }) => id);

export function damageSelected(state: Battle, damage: number): Battle {
  return eachCreature(
    state,
    selectedIds(state, hasHitPoints),
    (current, id) => damageCreature(current, id, damage),
    (changed) => `damaged ${formatCreatureCount(changed)} by ${damage}`,
  );
}

export function healSelected(state: Battle, health: number): Battle {
  return eachCreature(
    state,
    selectedIds(state, hasHitPoints),
    (current, id) => healCreature(current, id, health),
    (changed) => `healed ${formatCreatureCount(changed)} by ${health}`,
  );
}

const hasCondition = (creature: Creature, condition: string) =>
  creature.conditions.some(({ text }) => text === condition);

/** Whether all, some or none of the selection have a condition. */
export function conditionOnSelection(creatureList: Creature[], condition: string) {
  const selected = selection(creatureList);
  const withIt = selected.filter((creature) => hasCondition(creature, condition)).length;
  if (withIt === 0) return 'none';
  return withIt === selected.length ? 'all' : 'some';
}

/** Removes a condition all of the selection have; otherwise adds it to the rest. */
export function toggleConditionOnSelected(state: Battle, condition: string): Battle {
  if (conditionOnSelection(state.creatures, condition) === 'all') {
    return eachCreature(
      state,
      selectedIds(state),
      (current, id) => removeNoteFromCreature(current, id, { text: condition }, true),
      (changed) => `${condition} condition removed from ${formatCreatureCount(changed)}`,
    );
  }
  return eachCreature(
    state,
    selectedIds(state, (creature) => !hasCondition(creature, condition)),
    (current, id) => addNoteToCreature(current, id, condition, true),
    (changed) => `${condition} condition added to ${formatCreatureCount(changed)}`,
  );
}

/** How many are selected, and which of the bar's labels flip. */
export function selectionSummary(creatureList: Creature[]) {
  const selected = selection(creatureList);
  const all = (has: (creature: Creature) => boolean) => selected.length > 0 && selected.every(has);
  return {
    count: selected.length,
    locked: selected.filter(({ locked }) => locked).length,
    allDown: all(({ alive }) => !alive),
    allLocked: all(({ locked }) => locked),
    allHidden: all(({ shownToPlayers }) => !shownToPlayers),
  };
}

export type SelectionSummary = ReturnType<typeof selectionSummary>;

// Down, Lock and Hide already act on a Creature and everyone selected with it.
function withSelection(state: Battle, update: (state: Battle, id: number) => Battle) {
  const [first] = selection(state.creatures);
  return first ? update(state, first.id) : state;
}

export function setSelectedDown(state: Battle, down: boolean): Battle {
  return withSelection(state, down ? killCreature : stabilizeCreature);
}

export function setSelectedLocked(state: Battle, locked: boolean): Battle {
  return withSelection(state, locked ? lockCreature : unlockCreature);
}

export function setSelectedHidden(state: Battle, hidden: boolean): Battle {
  return withSelection(state, hidden ? hideCreature : showCreature);
}

/** Removes the selection; locked Creatures stay, still selected. */
export function removeSelected(state: Battle): Battle {
  const { locked } = selectionSummary(state.creatures);
  const stay = locked > 0 ? `; ${locked} locked stay${locked === 1 ? 's' : ''}` : '';
  return eachCreature(
    state,
    selectedIds(state, (creature) => !creature.locked),
    removeCreature,
    (changed) => `${formatCreatureCount(changed)} removed from battle${stay}`,
  );
}
