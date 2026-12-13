import MissingInitiativeError from './MissingInitiativeError';
import Creatures from './creatures';

export default class Encounter {
  creatures: Creatures;
  round: number;
  turn: number | null;
  turns: number[];

  constructor(
    creatures: Creatures = new Creatures([]),
    round = 0,
    turn: number | null = null,
    turns: number[] = [],
  ) {
    this.round = round;
    this.turns = turns;
    this.turn = turn;
    this.creatures = creatures;
  }

  nextTurn(): Encounter {
    if (this.creatures.count() === 0) return this;

    const creatureWithoutInitiative = this.creatures.findFirst(
      ({ initiative }) => !Number.isInteger(initiative),
    );

    if (creatureWithoutInitiative) throw new MissingInitiativeError(creatureWithoutInitiative);

    const initiativeOrder = this.creatures.getInitiativeOrder();
    const currentCreatureIndex = initiativeOrder.getIndex(this.turn) || -1;
    const nextCreature = initiativeOrder.findFirst(
      ({ id }, i) => !this.turns.includes(id) && i > currentCreatureIndex,
    );
    if (nextCreature) {
      const { id } = nextCreature;
      const turns = [...this.turns, id];
      const round = this.round === 0 ? 1 : this.round;
      return new Encounter(initiativeOrder, round, id, turns);
    }

    // There is at least one Creature: count() was checked above.
    const turn = initiativeOrder.getFirst()!.id;
    return new Encounter(initiativeOrder, this.round + 1, turn, [turn]);
  }

  /**
   * Steps back to the Creature that had the turn before: within the round,
   * then to the last Creature of the round before, then to the battle not
   * started. Only the turn moves: nothing about the Creatures changes.
   * Creatures removed from the battle are skipped.
   */
  previousTurn(): Encounter {
    if (this.round === 0) return this;

    const initiativeOrder = this.creatures.getInitiativeOrder();
    const present = (id: number) => initiativeOrder.get(id) !== null;
    const turns = this.turns.filter(present);
    // The Active Creature's own entry comes off, unless it has been removed.
    const earlier = turns.at(-1) === this.turn ? turns.slice(0, -1) : turns;
    const previous = earlier.at(-1);
    if (previous !== undefined)
      return new Encounter(initiativeOrder, this.round, previous, earlier);

    if (this.round === 1 || initiativeOrder.count() === 0)
      return new Encounter(initiativeOrder, 0, null, []);

    // The round before: every Creature has had its turn, the last one now.
    const roundBefore = initiativeOrder.list.map(({ id }) => id);
    return new Encounter(initiativeOrder, this.round - 1, roundBefore.at(-1)!, roundBefore);
  }
}
