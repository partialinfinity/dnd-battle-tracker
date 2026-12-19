import type { Battle } from './types';
import { partialCreature } from '../../test/fixtures/partialCreature';
import Creature from './creature';
import defaultState from '../../test/fixtures/battle';
import conditionsData from './conditions';

describe('toggleSelect', () => {
  it('selects a creature that is unselected', () => {
    const creature = new Creature(defaultState.creatures[0]);
    const newCreature = creature.toggleSelect();
    expect(newCreature.selected).toBe(true);
  });

  it('selects a creature that does not have a selected field', () => {
    const state = {
      ...defaultState.creatures[0],
      selected: undefined,
    };
    const creature = new Creature(state);
    const newCreature = creature.toggleSelect();
    expect(newCreature.selected).toBe(true);
  });

  it('unselects a creature that is selected', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          selected: true,
        },
        defaultState.creatures[2],
      ],
    };
    const creature = new Creature(state.creatures[1]);
    const newCreature = creature.toggleSelect();
    expect(newCreature.selected).toBe(false);
  });
});

describe('unselect', () => {
  it('does nothing to a creature that is unselected', () => {
    const creature = new Creature(defaultState.creatures[0]);
    const newCreature = creature.unselect();
    expect(newCreature.selected).toBe(false);
  });

  it('unselects a creature that does not have a selected field', () => {
    const state = {
      ...defaultState.creatures[0],
      selected: undefined,
    };
    const creature = new Creature(state);
    const newCreature = creature.unselect();
    expect(newCreature.selected).toBe(false);
  });

  it('unselects a creature that is selected', () => {
    const state: Battle = {
      ...defaultState,
      creatures: [
        defaultState.creatures[0],
        {
          ...defaultState.creatures[1],
          selected: true,
        },
        defaultState.creatures[2],
      ],
    };
    const creature = new Creature(state.creatures[1]);
    const newCreature = creature.unselect();
    expect(newCreature.selected).toBe(false);
  });
});

describe('kill', () => {
  it('sets alive to false', () => {
    const creature = new Creature(defaultState.creatures[0]);
    const newCreature = creature.kill(0);
    expect(newCreature.alive).toBe(false);
  });

  it('adds the unconscious condition', () => {
    const creature = new Creature(defaultState.creatures[0]);
    const newCreature = creature.kill(2);
    const unconsciousCondition = {
      text: conditionsData.Unconscious.text,
      appliedAtRound: 2,
      appliedAtSeconds: 6,
      url: conditionsData.Unconscious.url,
      id: `${conditionsData.Unconscious.id}-${creature.id}`,
    };
    expect(newCreature.conditions).toEqual([unconsciousCondition]);
  });

  it('does not add the unconscious condition if called multiple times', () => {
    const creature = new Creature(defaultState.creatures[0]);
    const newCreature = creature.kill(2).kill(2);
    const unconsciousCondition = {
      text: conditionsData.Unconscious.text,
      appliedAtRound: 2,
      appliedAtSeconds: 6,
      url: conditionsData.Unconscious.url,
      id: `${conditionsData.Unconscious.id}-${creature.id}`,
    };
    expect(newCreature.conditions).toEqual([unconsciousCondition]);
  });

  it('does not duplicate an unconscious condition added through the conditions tool', () => {
    const creatureState = {
      ...defaultState.creatures[0],
      conditions: [
        {
          text: conditionsData.Unconscious.text,
          appliedAtRound: 1,
          appliedAtSeconds: 3,
          url: conditionsData.Unconscious.url,
          id: `${conditionsData.Unconscious.id}-${defaultState.creatures[0].id}`,
        },
      ],
    };
    const creature = new Creature(creatureState);
    const newCreature = creature.kill(2);

    expect(newCreature.conditions).toEqual(creatureState.conditions);
  });

  it('does not duplicate a legacy unconscious condition', () => {
    const creatureState = {
      ...defaultState.creatures[0],
      conditions: [
        {
          text: conditionsData.Unconscious.text,
          appliedAtRound: 1,
          appliedAtSeconds: 3,
          url: conditionsData.Unconscious.url,
          id: conditionsData.Unconscious.id,
        },
      ],
    };
    const creature = new Creature(creatureState);
    const newCreature = creature.kill(2);

    expect(newCreature.conditions).toEqual(creatureState.conditions);
  });

  it('does not modify health points if the creature has none', () => {
    const creature = new Creature(defaultState.creatures[0]);
    const newCreature = creature.kill(0);
    expect(newCreature.healthPoints).toBeUndefined();
  });

  it('sets health points to 0 if the creature has them', () => {
    const creature = new Creature(defaultState.creatures[1]);
    const newCreature = creature.kill(0);
    expect(newCreature.healthPoints).toBe(0);
  });
});

describe('stabilize', () => {
  it('stabilizes a creature who is dead with 0 hit points', () => {
    const creatureState = {
      ...defaultState.creatures[1],
      alive: false,
      healthPoints: 0,
    };

    const creature = new Creature(creatureState);

    const newCreature = creature.stabilize();
    expect(newCreature.alive).toBe(true);
    expect(newCreature.healthPoints).toBe(0);
  });

  it('stabilizes a creature who is dead with no hit points', () => {
    const creatureState = {
      ...defaultState.creatures[0],
      alive: false,
    };

    const creature = new Creature(creatureState);

    const newCreature = creature.stabilize();
    expect(newCreature.alive).toBe(true);
    expect(newCreature.healthPoints).toBeUndefined();
  });

  it('stabilizes a creature who is already alive', () => {
    const creature = new Creature(defaultState.creatures[0]);
    const newCreature = creature.stabilize();
    expect(newCreature.alive).toBe(true);
  });
});

describe('serialize', () => {
  it('returns the creature as JSON', () => {
    const creature = new Creature(defaultState.creatures[0]);
    expect(creature.serialize()).toEqual(defaultState.creatures[0]);
  });

  it('keeps its spells and abilities and the counters beside them', () => {
    const spellcasting = {
      spellsAndAbilities: [
        {
          id: 0,
          name: 'Tail',
          usedAs: 'legendaryAction' as const,
          cost: 2,
          oncePerTurn: true,
          usedThisTurn: true,
        },
      ],
      entryIdCount: 1,
      legendaryActions: { total: 3, used: 2 },
      legendaryResistance: { total: 3, used: 1 },
      srdMonster: 'adult-red-dragon',
    };
    const creature = new Creature({ ...defaultState.creatures[0], ...spellcasting });
    expect(creature.kill(1).lock().serialize()).toMatchObject(spellcasting);
  });
});

describe('lock', () => {
  it('locks a creature that is unlocked', () => {
    const creature = new Creature(defaultState.creatures[0]);
    const newCreature = creature.lock();
    expect(newCreature.locked).toBe(true);
  });

  it('does nothing to a creature that is already locked', () => {
    const creature = new Creature(defaultState.creatures[1]);
    const newCreature = creature.lock();
    expect(newCreature.locked).toBe(true);
  });

  it('locks a creature that does not have a locked field', () => {
    const state = partialCreature({
      ...defaultState.creatures[0],
      locked: undefined,
    });
    const creature = new Creature(state);
    const newCreature = creature.lock();
    expect(newCreature.locked).toBe(true);
  });
});

describe('unlock', () => {
  it('unlocks a creature that is locked', () => {
    const creature = new Creature(defaultState.creatures[1]);
    const newCreature = creature.unlock();
    expect(newCreature.locked).toBe(false);
  });

  it('does nothing to a creature that is already unlocked', () => {
    const creature = new Creature(defaultState.creatures[0]);
    const newCreature = creature.unlock();
    expect(newCreature.locked).toBe(false);
  });

  it('unlocks a creature that does not have a locked field', () => {
    const state = partialCreature({
      ...defaultState.creatures[0],
      locked: undefined,
    });
    const creature = new Creature(state);
    const newCreature = creature.unlock();
    expect(newCreature.locked).toBe(false);
  });
});

describe('show', () => {
  it('shows a hidden creature to Players', () => {
    const creature = new Creature(defaultState.creatures[1]);
    const newCreature = creature.show();
    expect(newCreature.shownToPlayers).toBe(true);
  });

  it('does nothing to a creature already shown to Players', () => {
    const creature = new Creature(defaultState.creatures[0]);
    const newCreature = creature.show();
    expect(newCreature.shownToPlayers).toBe(true);
  });

  it('shows a creature that has no shownToPlayers field', () => {
    const state = partialCreature({
      ...defaultState.creatures[0],
      shownToPlayers: undefined,
    });
    const creature = new Creature(state);
    const newCreature = creature.show();
    expect(newCreature.shownToPlayers).toBe(true);
  });
});

describe('hide', () => {
  it('hides a creature shown to Players', () => {
    const creature = new Creature(defaultState.creatures[0]);
    const newCreature = creature.hide();
    expect(newCreature.shownToPlayers).toBe(false);
  });

  it('does nothing to a creature already hidden from Players', () => {
    const creature = new Creature(defaultState.creatures[1]);
    const newCreature = creature.hide();
    expect(newCreature.shownToPlayers).toBe(false);
  });

  it('hides a creature that has no shownToPlayers field', () => {
    const state = partialCreature({
      ...defaultState.creatures[0],
      shownToPlayers: undefined,
    });
    const creature = new Creature(state);
    const newCreature = creature.hide();
    expect(newCreature.shownToPlayers).toBe(false);
  });
});

describe('showHitPoints', () => {
  it("shows a creature's HP when it is hidden", () => {
    const creature = new Creature(defaultState.creatures[1]);
    const newCreature = creature.showHitPoints();
    expect(newCreature.hitPointsShownToPlayers).toBe(true);
  });

  it('does nothing to a creature whose HP is already shown', () => {
    const creature = new Creature(defaultState.creatures[0]);
    const newCreature = creature.showHitPoints();
    expect(newCreature.hitPointsShownToPlayers).toBe(true);
  });

  it("shows a creature's HP when it has no hitPointsShownToPlayers field", () => {
    const state = partialCreature({
      ...defaultState.creatures[0],
      hitPointsShownToPlayers: undefined,
    });
    const creature = new Creature(state);
    const newCreature = creature.showHitPoints();
    expect(newCreature.hitPointsShownToPlayers).toBe(true);
  });
});

describe('hideHitPoints', () => {
  it("hides a creature's HP when it is shown", () => {
    const creature = new Creature(defaultState.creatures[0]);
    const newCreature = creature.hideHitPoints();
    expect(newCreature.hitPointsShownToPlayers).toBe(false);
  });

  it("does nothing to a creature's HP when it is already hidden", () => {
    const creature = new Creature(defaultState.creatures[1]);
    const newCreature = creature.hideHitPoints();
    expect(newCreature.hitPointsShownToPlayers).toBe(false);
  });

  it("hides a creature's HP when it has no hitPointsShownToPlayers field", () => {
    const state = partialCreature({
      ...defaultState.creatures[0],
      hitPointsShownToPlayers: undefined,
    });
    const creature = new Creature(state);
    const newCreature = creature.hideHitPoints();
    expect(newCreature.hitPointsShownToPlayers).toBe(false);
  });
});
