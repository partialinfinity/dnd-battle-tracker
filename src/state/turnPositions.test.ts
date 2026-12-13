import defaultState from '../../test/fixtures/battle';
import { partialCreature } from '../../test/fixtures/partialCreature';
import { nextInitiative } from './InitiativeManager';
import { getTurnPositions, getTurnPositionsByOrder } from './turnPositions';
import { killCreature } from './CreatureManager';
import type { Battle } from '../domain/types';

// Wellby (13), Goblin #1 (12), Goblin #2 (12).
const startOfBattle = (): Battle => nextInitiative(structuredClone(defaultState));

describe('getTurnPositions', () => {
  it('has every Creature still to come in round 0', () => {
    expect(getTurnPositions(defaultState)).toEqual({ 0: 'todo', 1: 'todo', 2: 'todo' });
  });

  it('marks the Active Creature and whoever Next turn moves to', () => {
    expect(getTurnPositions(startOfBattle())).toEqual({ 0: 'active', 1: 'next', 2: 'todo' });
  });

  it('marks the Creatures that have had their turn this round as done', () => {
    const battle = nextInitiative(startOfBattle());
    expect(getTurnPositions(battle)).toEqual({ 0: 'done', 1: 'active', 2: 'next' });
  });

  it('has the first Creature up next at the end of the round', () => {
    const battle = nextInitiative(nextInitiative(startOfBattle()));
    expect(getTurnPositions(battle)).toEqual({ 0: 'next', 1: 'done', 2: 'active' });
  });

  it('can have a down Creature up next', () => {
    const battle = killCreature(startOfBattle(), 1);
    expect(getTurnPositions(battle)[1]).toBe('next');
  });

  it('follows the turn engine for a Creature added mid-round', () => {
    const battle = nextInitiative(startOfBattle());
    const latecomer = partialCreature({ id: 3, name: 'Latecomer', initiative: 20 });
    const added: Battle = { ...battle, creatures: [latecomer, ...battle.creatures] };
    // Goblin #2 still goes next; the latecomer's turn comes next round.
    expect(getTurnPositions(added)).toEqual({ 0: 'done', 1: 'active', 2: 'next', 3: 'todo' });
  });

  it('has no one up next when a lone Creature has the turn', () => {
    const lone: Battle = { ...defaultState, creatures: [defaultState.creatures[0]] };
    expect(getTurnPositions(nextInitiative(lone))).toEqual({ 0: 'active' });
  });

  it('leaves the Battle as it was', () => {
    const battle = nextInitiative(startOfBattle());
    const before = structuredClone(battle);
    getTurnPositions(battle);
    expect(battle).toEqual(before);
  });
});

describe('getTurnPositionsByOrder', () => {
  it('has every Creature to come before the battle starts', () => {
    expect(getTurnPositionsByOrder([4, 5, 6], null)).toEqual({ 4: 'todo', 5: 'todo', 6: 'todo' });
  });

  it('puts those before the Active Creature as done, and the one after it next', () => {
    expect(getTurnPositionsByOrder([4, 5, 6, 7], 5)).toEqual({
      4: 'done',
      5: 'active',
      6: 'next',
      7: 'todo',
    });
  });

  it('wraps to the first Creature after the last', () => {
    expect(getTurnPositionsByOrder([4, 5, 6], 6)).toEqual({ 4: 'next', 5: 'done', 6: 'active' });
  });
});
