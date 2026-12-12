import Creature from './creature';
import type { Creature as CreatureData } from './types';

export default class Creatures {
  list: Creature[];

  constructor(creatures: CreatureData[] | Creature[], deserialize = true) {
    this.list = deserialize
      ? (creatures as CreatureData[]).map((creature) => new Creature(creature))
      : (creatures as Creature[]);
  }

  getInitiativeOrder() {
    const initiativeOrder = this.list.sort((creatureA, creatureB) => {
      const initiativeA = creatureA.initiative ?? 0;
      const initiativeB = creatureB.initiative ?? 0;

      if (initiativeA === initiativeB) {
        const tieBreakerA = creatureA.initiativeTieBreaker || 0;
        const tieBreakerB = creatureB.initiativeTieBreaker || 0;
        return tieBreakerB - tieBreakerA;
      }

      return initiativeB - initiativeA;
    });

    return new Creatures(initiativeOrder, false);
  }

  updateCreature(id: number, fn: (creature: Creature) => Creature) {
    const newList = this.list.map((creature) => {
      if (creature.id === id) return fn(creature);
      return creature;
    });
    return new Creatures(newList, false);
  }

  updateCreatureAndSelected(id: number, fn: (creature: Creature) => Creature) {
    const newList = this.list.map((creature) => {
      if (creature.id === id || creature.selected) return fn(creature);
      return creature;
    });
    return new Creatures(newList, false);
  }

  updateAll(fn: (creature: Creature) => Creature) {
    const newList = this.list.map(fn);
    return new Creatures(newList, false);
  }

  getFirst() {
    return this.list[0] || null;
  }

  findFirst(fn: (creature: Creature, index: number) => boolean) {
    return this.list.find(fn) || null;
  }

  getIndex(id: number | null | undefined) {
    const index = this.list.findIndex((creature) => creature.id === id);
    return index > -1 ? index : null;
  }

  get(id: number | null | undefined) {
    return this.list.find((creature) => creature.id === id) || null;
  }

  getAndSelected(id: number) {
    return this.list.filter((creature) => creature.id === id || creature.selected);
  }

  countSelected() {
    return this.list.filter((creature) => creature.selected).length;
  }

  count() {
    return this.list.length;
  }

  serialize() {
    return this.list.map((creature) => creature.serialize());
  }
}
