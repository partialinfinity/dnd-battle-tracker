import { setReactionUsed } from './ReactionManager';
import { nextInitiative, previousInitiative } from './InitiativeManager';
import defaultState from '../../test/fixtures/battle';
import type { Battle } from '../domain/types';

// The fixture's order: Wellby (0), Goblin #1 (1), Goblin #2 (2).
const goblin = (battle: Battle) => battle.creatures.find(({ id }) => id === 1)!;
const started = () => nextInitiative({ ...defaultState, round: 0 });
const turnOf = (battle: Battle) => battle.turn;

describe('setReactionUsed', () => {
  it("marks a Creature's Reaction used, and restores it", () => {
    const used = setReactionUsed(defaultState, 1, true);
    expect(goblin(used).reactionUsed).toBe(true);
    expect(goblin(setReactionUsed(used, 1, false)).reactionUsed).toBe(false);
  });

  it('leaves the Battle as it was for a Creature it has not got, or no change', () => {
    expect(setReactionUsed(defaultState, 99, true)).toBe(defaultState);
    expect(setReactionUsed(defaultState, 1, false)).toBe(defaultState);
  });

  it('takes only true or false', () => {
    expect(setReactionUsed(defaultState, 1, 'yes' as unknown as boolean)).toBe(defaultState);
  });
});

describe('The Reaction and the turn', () => {
  it("comes back as its Creature's turn starts, not as the round changes", () => {
    const battle = setReactionUsed(started(), 1, true);
    expect(turnOf(battle)).toBe(0);
    const goblinsTurn = nextInitiative(battle);
    expect(turnOf(goblinsTurn)).toBe(1);
    expect(goblin(goblinsTurn).reactionUsed).toBe(false);
  });

  it("stays used through other Creatures' turns and the round's change", () => {
    let battle = nextInitiative(started());
    battle = setReactionUsed(battle, 1, true);
    battle = nextInitiative(battle); // Goblin #2
    battle = nextInitiative(battle); // Wellby, round 2
    expect(battle.round).toBe(2);
    expect(goblin(battle).reactionUsed).toBe(true);
  });

  it('is marked used again by Previous turn when the Next turn it steps back over restored it', () => {
    const used = setReactionUsed(started(), 1, true);
    const restored = nextInitiative(used);
    const back = previousInitiative(restored);
    expect(turnOf(back)).toBe(0);
    expect(goblin(back).reactionUsed).toBe(true);
  });

  it('is left alone by Previous turn when that Next turn restored nothing', () => {
    const back = previousInitiative(nextInitiative(started()));
    expect(goblin(back).reactionUsed ?? false).toBe(false);
  });

  it('is left alone by Previous turn once it was marked by hand after the restore', () => {
    const restored = nextInitiative(setReactionUsed(started(), 1, true));
    const markedAgain = setReactionUsed(setReactionUsed(restored, 1, true), 1, false);
    expect(goblin(previousInitiative(markedAgain)).reactionUsed).toBe(false);
  });
});
