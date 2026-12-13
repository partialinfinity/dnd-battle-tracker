import { withControllerView } from './controlledBattle';
import type { ControlledCreature, SharedBattle, SharedCreature } from '../sharing/protocol';

const shared = (id: number, name: string, initiative: number): SharedCreature => ({
  id,
  name,
  initiative,
  alive: true,
  conditions: [],
  notes: [],
  shownToPlayers: true,
  hitPointsShownToPlayers: false,
});

const controlled = (
  id: number,
  name: string,
  initiative: number,
  overrides: Partial<ControlledCreature> = {},
): ControlledCreature => ({
  id,
  name,
  initiative,
  alive: true,
  conditions: [],
  notes: [],
  shownToPlayers: true,
  hitPointsShownToPlayers: false,
  healthPoints: 9,
  ...overrides,
});

const battle: SharedBattle = {
  battleId: 'B',
  round: 2,
  creatures: [shared(0, 'Wellby', 20), shared(1, 'Wolf', 15), shared(2, 'Goblin', 10)],
  activeCreatureId: 0,
};

describe('The battle a Controller sees', () => {
  it('is the Shared Battle when they Control nothing', () => {
    const seen = withControllerView(battle, null);
    expect(seen.creatures.map(({ name }) => name)).toEqual(['Wellby', 'Wolf', 'Goblin']);
    expect(seen.controlled.size).toBe(0);
  });

  it("takes their Creature's whole version in place of the Shared Battle's", () => {
    const seen = withControllerView(battle, { creatures: [controlled(1, 'Wolf', 15)] });
    expect(seen.creatures[1]).toEqual(expect.objectContaining({ id: 1, healthPoints: 9 }));
    expect([...seen.controlled]).toEqual([1]);
  });

  it('puts a hidden Creature of theirs in its place by initiative and tie-breaker', () => {
    const owl = controlled(7, 'Owl', 15, { shownToPlayers: false, initiativeTieBreaker: 1 });
    const seen = withControllerView(battle, { creatures: [owl] });
    expect(seen.creatures.map(({ name }) => name)).toEqual(['Wellby', 'Owl', 'Wolf', 'Goblin']);
  });

  it("takes the real turn from their part over the Shared Battle's", () => {
    const owl = controlled(7, 'Owl', 12, { shownToPlayers: false });
    const seen = withControllerView(battle, {
      creatures: [owl],
      turn: { round: 3, activeCreatureId: 7 },
    });
    expect([seen.round, seen.activeCreatureId]).toEqual([3, 7]);
  });

  it("keeps the Shared Battle's turn when their part carries none", () => {
    const seen = withControllerView(battle, { creatures: [controlled(1, 'Wolf', 15)] });
    expect([seen.round, seen.activeCreatureId]).toEqual([2, 0]);
  });
});
