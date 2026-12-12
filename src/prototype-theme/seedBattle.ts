// PROTOTYPE (throwaway, branch prototype/visual-theme): a realistic Battle for
// judging theme directions. Built with the real state managers.
import { newBattleState } from '../state/BattleManager';
import { addCreature } from '../state/CreatureListManager';
import {
  addNoteToCreature,
  addTemporaryHealthToCreature,
  damageCreature,
  killCreature,
  stabilizeCreature,
  shareCreatureHitPoints,
} from '../state/CreatureManager';
import { nextInitiative } from '../state/InitiativeManager';
import type { Battle } from '../domain/types';

type Seed = { name: string; init: number; hp: number; ac: number; quantity?: number };

const seeds: Seed[] = [
  { name: 'Aria Thornwood', init: 19, hp: 45, ac: 15 },
  { name: 'Young Green Dragon', init: 16, hp: 136, ac: 18 },
  { name: 'Goblin', init: 14, hp: 7, ac: 15, quantity: 3 },
  { name: 'Brother Tomas', init: 12, hp: 31, ac: 18 },
  { name: 'Ogre', init: 8, hp: 59, ac: 11 },
  { name: 'Pip Underbough', init: 6, hp: 24, ac: 13 },
];

export default function seedBattle(): Battle {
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

  // Round 1 plays out; round 2 is on the dragon's turn.
  state = nextInitiative(state);
  state = nextInitiative(state);
  state = damageCreature(state, id('Aria Thornwood'), 17);
  state = addNoteToCreature(state, id('Aria Thornwood'), 'Poisoned', true);
  state = addNoteToCreature(state, id('Aria Thornwood'), "Concentrating on Hunter's Mark", false);
  state = damageCreature(state, id('Goblin #1'), 7);
  state = damageCreature(state, id('Goblin #2'), 3);
  state = addNoteToCreature(state, id('Goblin #3'), 'Frightened', true);
  state = addNoteToCreature(state, id('Ogre'), 'Prone', true);
  state = addNoteToCreature(state, id('Ogre'), 'Grappled', true);
  state = damageCreature(state, id('Ogre'), 22);
  state = damageCreature(state, id('Young Green Dragon'), 41);
  state = addNoteToCreature(
    state,
    id('Young Green Dragon'),
    'Breath weapon recharges on 5–6',
    false,
  );
  state = addTemporaryHealthToCreature(state, id('Brother Tomas'), 5);
  // PROTOTYPE (active-creature): one of each health state on the cards.
  state = damageCreature(state, id('Brother Tomas'), 23);
  state = killCreature(state, id('Goblin #3'));
  state = stabilizeCreature(state, id('Goblin #1'));
  state = damageCreature(state, id('Pip Underbough'), 20);
  for (const name of ['Aria Thornwood', 'Brother Tomas', 'Pip Underbough', 'Ogre']) {
    state = shareCreatureHitPoints(state, id(name));
  }
  for (let i = 0; i < seeds.length + 2; i += 1) state = nextInitiative(state);

  return {
    ...state,
    ariaAnnouncements: [],
    battleId: 'K7Q2M9XR4T1B',
    battleSecret: '0123456789abcdef0123456789abcdef',
    // PROTOTYPE (sharing-controls): the real sharing stays off; a stub drives it.
    sharing: 'notShared',
  };
}
