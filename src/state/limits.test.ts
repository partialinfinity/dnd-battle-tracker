import defaultState from '../../test/fixtures/battle';
import { addCreature } from './CreatureListManager';
import { addNoteToCreature, updateNoteForCreature } from './CreatureManager';
import { toSaved } from './SaveManager';
import { readBattle } from '../domain/battleSchema';
import {
  MAX_CREATURES,
  MAX_CREATURE_NAME_LENGTH,
  MAX_NOTES,
  MAX_NOTE_LENGTH,
} from '../domain/limits';
import type { Battle } from '../domain/types';

const empty: Battle = { ...defaultState, creatures: [], creatureIdCount: 0 };

const add = (battle: Battle, name: string, quantity: number, alias = '') =>
  addCreature(battle, {
    name,
    alias,
    quantity,
    initiative: () => ({ result: 10 }),
    healthPoints: () => 7,
    armorClass: 12,
    stats: null,
  });

const passes = (battle: Battle) => readBattle(JSON.parse(JSON.stringify(toSaved(battle))));

describe('A Battle the app makes', () => {
  it(`holds at most ${MAX_CREATURES} Creatures, and says so`, () => {
    const full = add(add(empty, 'Goblin', 30), 'Orc', 20);
    expect(full.creatures).toHaveLength(MAX_CREATURES);
    const over = add(full, 'Wolf', 1);
    expect(over.creatures).toHaveLength(MAX_CREATURES);
    expect(over.errors).toEqual([
      `A battle holds at most ${MAX_CREATURES} creatures, so no more can be added.`,
    ]);
    expect(add(add(empty, 'Goblin', 45), 'Orc', 6).errors).toEqual([
      `A battle holds at most ${MAX_CREATURES} creatures, so only 5 more can be added.`,
    ]);
    expect(passes(full)).not.toBeNull();
  });

  it('cuts a numbered name and Alias short to fit the name limit', () => {
    const long = 'x'.repeat(MAX_CREATURE_NAME_LENGTH);
    const group = add(empty, long, 12, long);
    for (const { name, alias } of group.creatures) {
      expect(name.length).toBeLessThanOrEqual(MAX_CREATURE_NAME_LENGTH);
      expect(alias!.length).toBeLessThanOrEqual(MAX_CREATURE_NAME_LENGTH);
      expect(name).toMatch(/ #\d+$/);
    }
    expect(passes(group)).not.toBeNull();
  });

  it(`holds at most ${MAX_NOTES} notes on a Creature, each at most ${MAX_NOTE_LENGTH} characters`, () => {
    let battle = add(empty, 'Goblin', 1);
    const { id } = battle.creatures[0];
    for (let i = 0; i < MAX_NOTES + 5; i += 1) {
      battle = addNoteToCreature(battle, id, 'x'.repeat(MAX_NOTE_LENGTH), false);
    }
    expect(battle.creatures[0].notes).toHaveLength(MAX_NOTES);
    expect(
      addNoteToCreature(add(empty, 'Goblin', 1), id, 'x'.repeat(MAX_NOTE_LENGTH + 1), false),
    ).toEqual(add(empty, 'Goblin', 1));
    const noteId = battle.creatures[0].notes[0].id;
    expect(updateNoteForCreature(battle, id, noteId, 'x'.repeat(MAX_NOTE_LENGTH + 1))).toBe(battle);
    expect(passes(battle)).not.toBeNull();
  });
});
