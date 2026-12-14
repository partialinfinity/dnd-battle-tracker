import packageInfo from '../../package.json';
import type { Battle, Creature } from '../../src/domain/types';

// A fixed battle for the screenshot and axe states: every roll is already
// made, so nothing random reaches the page.
const creature = (overrides: Partial<Creature> & Pick<Creature, 'id' | 'name'>): Creature => ({
  initiative: undefined,
  initiativeRoll: undefined,
  initiativeTieBreaker: null,
  healthPoints: undefined,
  maxHealthPoints: undefined,
  temporaryHealthPoints: null,
  alive: true,
  conditions: [],
  notes: [],
  locked: false,
  shownToPlayers: true,
  hitPointsShownToPlayers: true,
  statBlock: null,
  armorClass: null,
  totalSpellSlots: null,
  usedSpellSlots: null,
  spells: {},
  selected: false,
  ...overrides,
});

const visualBattle: Battle = {
  creatures: [
    creature({
      id: 0,
      name: 'Wellby',
      initiative: 17,
      initiativeRoll: { result: 17 },
      healthPoints: 24,
      maxHealthPoints: 31,
      armorClass: 15,
      locked: true,
    }),
    creature({
      id: 1,
      name: 'Goblin #1',
      initiative: 12,
      initiativeRoll: { result: 12 },
      healthPoints: 3,
      maxHealthPoints: 7,
      armorClass: 15,
      statBlock: 'https://www.dndbeyond.com/monsters/goblin',
    }),
    creature({
      id: 2,
      name: 'Goblin #2',
      initiative: 9,
      initiativeRoll: { result: 9 },
      healthPoints: 7,
      maxHealthPoints: 7,
      armorClass: 15,
      statBlock: 'https://www.dndbeyond.com/monsters/goblin',
    }),
  ],
  creatureIdCount: 3,
  activeCreature: null,
  focusedCreature: undefined,
  round: 0,
  ariaAnnouncements: [],
  errors: [],
  sharing: 'notShared',
  battleTrackerVersion: packageInfo.version,
  saveFormatVersion: 5,
};

export default visualBattle;

// The same battle in round 2: Wellby has gone and Goblin #1 has the turn,
// with a stabilized Creature and a down one further on.
export const midRoundBattle: Battle = {
  ...visualBattle,
  creatures: [
    ...visualBattle.creatures.slice(0, 2),
    creature({
      id: 2,
      name: 'Goblin #2',
      initiative: 9,
      initiativeRoll: { result: 9 },
      healthPoints: 0,
      maxHealthPoints: 7,
      armorClass: 15,
      conditions: [
        {
          text: 'Unconscious',
          appliedAtRound: 1,
          appliedAtSeconds: 6,
          url: 'https://www.dndbeyond.com/sources/basic-rules/appendix-a-conditions#Unconscious',
          id: 'unconscious',
        },
      ],
    }),
    creature({
      id: 3,
      name: 'Bugbear',
      initiative: 6,
      initiativeRoll: { result: 6 },
      healthPoints: 0,
      maxHealthPoints: 27,
      armorClass: 16,
      alive: false,
    }),
  ],
  creatureIdCount: 4,
  activeCreature: 1,
  focusedCreature: 1,
  round: 2,
  turn: 1,
  turns: [0, 1],
};

// Round 0, part way through entering initiative: the Goblins are tied, an Ogre
// still needs its roll (with its modifier) and a Player Character their number.
export const roundZeroBattle: Battle = {
  ...visualBattle,
  creatures: [
    visualBattle.creatures[0],
    { ...visualBattle.creatures[1], initiativeTieBreaker: 2 },
    creature({
      id: 2,
      name: 'Goblin #2',
      initiative: 12,
      initiativeRoll: { result: 12 },
      initiativeTieBreaker: 1,
      healthPoints: 7,
      maxHealthPoints: 7,
      armorClass: 15,
      statBlock: 'https://www.dndbeyond.com/monsters/goblin',
    }),
    creature({
      id: 3,
      name: 'Ogre',
      initiativeModifier: -1,
      healthPoints: 59,
      maxHealthPoints: 59,
      armorClass: 11,
      statBlock: 'https://www.dndbeyond.com/monsters/ogre',
    }),
    creature({ id: 4, name: 'Morwen', armorClass: 16 }),
  ],
  creatureIdCount: 5,
};
