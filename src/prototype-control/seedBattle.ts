// PROTOTYPE (throwaway, branch prototype/grant-control): a Battle with
// Player Characters to hand out, built with the real state managers.
import { newBattleState } from '../state/BattleManager';
import { addCreature } from '../state/CreatureListManager';
import {
  addNoteToCreature,
  damageCreature,
  hideCreature,
  showCreatureHitPoints,
} from '../state/CreatureManager';
import { nextInitiative } from '../state/InitiativeManager';
import type { Battle } from '../domain/types';

type Seed = { name: string; init: number; hp: number; ac: number; quantity?: number };

const seeds: Seed[] = [
  { name: 'Aria Thornwood', init: 19, hp: 45, ac: 15 },
  { name: 'Wolf', init: 17, hp: 11, ac: 13 },
  { name: 'Young Green Dragon', init: 16, hp: 136, ac: 18 },
  { name: 'Goblin', init: 14, hp: 7, ac: 15, quantity: 3 },
  { name: 'Brother Tomas', init: 12, hp: 31, ac: 18 },
  { name: 'Kael', init: 10, hp: 38, ac: 16 },
  { name: 'Ogre', init: 8, hp: 59, ac: 11 },
  { name: 'Pip Underbough', init: 6, hp: 24, ac: 13 },
];

export default function seedBattle(current: Battle): Battle {
  let state = newBattleState();
  for (const { name, init, hp, ac, quantity } of seeds) {
    state = addCreature(state, {
      name,
      quantity,
      initiative: () => ({
        result: init,
        terms: [
          { type: 'dice', term: '1d20', rolls: [String(init - 2)] },
          { type: 'operator', term: '+' },
          { type: 'integer', term: '2' },
        ],
      }),
      healthPoints: () => hp,
      armorClass: ac,
    });
  }
  const id = (name: string) => state.creatures.find((c) => c.name === name)!.id;

  state = nextInitiative(state);
  state = nextInitiative(state);
  state = damageCreature(state, id('Aria Thornwood'), 17);
  state = addNoteToCreature(state, id('Aria Thornwood'), 'Poisoned', true);
  state = damageCreature(state, id('Goblin #2'), 3);
  state = damageCreature(state, id('Young Green Dragon'), 41);
  state = hideCreature(state, id('Ogre'));
  for (const name of ['Aria Thornwood', 'Wolf', 'Brother Tomas', 'Kael', 'Pip Underbough']) {
    state = showCreatureHitPoints(state, id(name));
  }

  // Keep the page's sharing as it was: the roster is stubbed either way.
  return {
    ...state,
    ariaAnnouncements: [],
    battleId: current.battleId,
    battleSecret: current.battleSecret,
    sharing: current.sharing,
  };
}
