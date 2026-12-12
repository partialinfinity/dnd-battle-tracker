import type Creature from './creature';

export default class MissingInitiativeError extends Error {
  creature: Creature;

  constructor(creature: Creature) {
    super();
    this.creature = creature;
  }
}
