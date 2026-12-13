import { partialCreature } from '../../test/fixtures/partialCreature';
import defaultState from '../../test/fixtures/battle';
import type { Battle, Creature } from '../domain/types';
import {
  conditionOnSelection,
  damageSelected,
  healSelected,
  removeSelected,
  selectionSummary,
  setSelectedDown,
  setSelectedHidden,
  setSelectedLocked,
  toggleConditionOnSelected,
} from './SelectionManager';

const creature = (id: number, name: string, fields: Partial<Creature> = {}) =>
  partialCreature({
    id,
    name,
    alive: true,
    conditions: [],
    notes: [],
    shownToPlayers: true,
    locked: false,
    selected: true,
    temporaryHealthPoints: null,
    ...fields,
  });

function battle(creatures: Creature[]): Battle {
  return { ...defaultState, creatures, ariaAnnouncements: [] };
}

const hp = ({ creatures }: Battle) =>
  Object.fromEntries(creatures.map(({ name, healthPoints }) => [name, healthPoints]));
const conditionsOf = ({ creatures }: Battle) =>
  Object.fromEntries(
    creatures.map(({ name, conditions }) => [name, conditions.map((c) => c.text)]),
  );

describe('damageSelected', () => {
  it('damages every selected Creature, and no other', () => {
    const state = battle([
      creature(0, 'Goblin #1', { healthPoints: 7, maxHealthPoints: 7 }),
      creature(1, 'Goblin #2', { healthPoints: 5, maxHealthPoints: 7 }),
      creature(2, 'Wellby', { healthPoints: 20, maxHealthPoints: 20, selected: false }),
    ]);
    const result = damageSelected(state, 3);
    expect(hp(result)).toEqual({ 'Goblin #1': 4, 'Goblin #2': 2, Wellby: 20 });
    expect(result.ariaAnnouncements).toEqual(['damaged 2 Creatures by 3']);
  });

  it('skips Creatures without hit points', () => {
    const state = battle([
      creature(0, 'Goblin', { healthPoints: 7, maxHealthPoints: 7 }),
      creature(1, 'Ghost'),
    ]);
    const result = damageSelected(state, 3);
    expect(hp(result)).toEqual({ Goblin: 4, Ghost: undefined });
    expect(result.ariaAnnouncements).toEqual(['damaged 1 Creature by 3']);
  });

  it('changes nothing when none of the selection has hit points', () => {
    const state = battle([creature(0, 'Ghost')]);
    expect(damageSelected(state, 3)).toBe(state);
  });
});

describe('healSelected', () => {
  it('heals every selected Creature, up to its max', () => {
    const state = battle([
      creature(0, 'Goblin #1', { healthPoints: 1, maxHealthPoints: 7 }),
      creature(1, 'Goblin #2', { healthPoints: 6, maxHealthPoints: 7 }),
    ]);
    const result = healSelected(state, 4);
    expect(hp(result)).toEqual({ 'Goblin #1': 5, 'Goblin #2': 7 });
    expect(result.ariaAnnouncements).toEqual(['healed 2 Creatures by 4']);
  });
});

describe('conditions on a selection', () => {
  const blinded = (id: number, name: string) =>
    creature(id, name, {
      conditions: [
        { text: 'Blinded', appliedAtRound: 0, appliedAtSeconds: 0, url: '', id: 'blinded' },
      ],
    });

  it('says whether all, some or none of the selection have a condition', () => {
    expect(conditionOnSelection([blinded(0, 'A'), blinded(1, 'B')], 'Blinded')).toBe('all');
    expect(conditionOnSelection([blinded(0, 'A'), creature(1, 'B')], 'Blinded')).toBe('some');
    expect(conditionOnSelection([creature(0, 'A')], 'Blinded')).toBe('none');
    const unselected = [blinded(0, 'A'), { ...blinded(1, 'B'), selected: false }];
    expect(conditionOnSelection(unselected, 'Blinded')).toBe('all');
  });

  it('adds a condition to those of the selection without it', () => {
    const state = battle([
      blinded(0, 'A'),
      creature(1, 'B'),
      creature(2, 'C', { selected: false }),
    ]);
    const result = toggleConditionOnSelected(state, 'Blinded');
    expect(conditionsOf(result)).toEqual({ A: ['Blinded'], B: ['Blinded'], C: [] });
    expect(result.ariaAnnouncements).toEqual(['Blinded condition added to 1 Creature']);
  });

  it('removes a condition every one of the selection has', () => {
    const state = battle([blinded(0, 'A'), blinded(1, 'B')]);
    const result = toggleConditionOnSelected(state, 'Blinded');
    expect(conditionsOf(result)).toEqual({ A: [], B: [] });
    expect(result.ariaAnnouncements).toEqual(['Blinded condition removed from 2 Creatures']);
  });
});

describe('selectionSummary', () => {
  it('counts the selection and says which labels to flip', () => {
    const summary = selectionSummary([
      creature(0, 'A', { alive: false, locked: true, shownToPlayers: false }),
      creature(1, 'B', { alive: false, locked: true, shownToPlayers: false }),
      creature(2, 'C', { selected: false }),
    ]);
    expect(summary).toEqual({
      count: 2,
      locked: 2,
      allDown: true,
      allLocked: true,
      allHidden: true,
    });
  });

  it('flips a label only when all of the selection agree', () => {
    const summary = selectionSummary([
      creature(0, 'A', { alive: false, locked: true }),
      creature(1, 'B'),
    ]);
    expect(summary).toEqual({
      count: 2,
      locked: 1,
      allDown: false,
      allLocked: false,
      allHidden: false,
    });
  });
});

describe('Down, Lock and Hide on a selection', () => {
  const names = (state: Battle, has: (c: Creature) => boolean) =>
    state.creatures.filter(has).map(({ name }) => name);

  it('downs and stabilizes the selection', () => {
    const state = battle([
      creature(0, 'A'),
      creature(1, 'B'),
      creature(2, 'C', { selected: false }),
    ]);
    const down = setSelectedDown(state, true);
    expect(names(down, ({ alive }) => !alive)).toEqual(['A', 'B']);
    expect(names(setSelectedDown(down, false), ({ alive }) => !alive)).toEqual([]);
  });

  it('locks and unlocks the selection', () => {
    const state = battle([creature(0, 'A'), creature(1, 'B', { selected: false })]);
    const locked = setSelectedLocked(state, true);
    expect(names(locked, ({ locked }) => locked)).toEqual(['A']);
    expect(names(setSelectedLocked(locked, false), ({ locked }) => locked)).toEqual([]);
  });

  it('hides and shows the selection', () => {
    const state = battle([creature(0, 'A'), creature(1, 'B', { selected: false })]);
    const hidden = setSelectedHidden(state, true);
    expect(names(hidden, ({ shownToPlayers }) => !shownToPlayers)).toEqual(['A']);
    expect(
      names(setSelectedHidden(hidden, false), ({ shownToPlayers }) => !shownToPlayers),
    ).toEqual([]);
  });

  it('changes nothing without a selection', () => {
    const state = battle([creature(0, 'A', { selected: false })]);
    expect(setSelectedDown(state, true)).toBe(state);
  });
});

describe('removeSelected', () => {
  it('removes the selection, leaving the locked ones selected', () => {
    const state = battle([
      creature(0, 'A'),
      creature(1, 'B', { locked: true }),
      creature(2, 'C', { selected: false }),
    ]);
    const result = removeSelected(state);
    expect(result.creatures.map(({ name, selected }) => [name, selected])).toEqual([
      ['B', true],
      ['C', false],
    ]);
    expect(result.ariaAnnouncements).toEqual(['1 Creature removed from battle; 1 locked stays']);
  });

  it('keeps the Active Creature active when others are removed', () => {
    const state = {
      ...battle([creature(0, 'A'), creature(1, 'B', { selected: false })]),
      round: 1,
      activeCreature: 1,
    };
    const result = removeSelected(state);
    expect(result.creatures[result.activeCreature as number].name).toBe('B');
  });
});
