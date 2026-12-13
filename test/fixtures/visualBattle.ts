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
  shared: true,
  hitPointsShared: true,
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
};

export default visualBattle;
