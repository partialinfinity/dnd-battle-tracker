import { projectSharedBattle } from './projection';

type TestCreature = Parameters<typeof projectSharedBattle>[0]['creatures'][number];

function creature(id: number, name: string, overrides: Record<string, unknown> = {}): TestCreature {
  return {
    name,
    id,
    initiative: 20 - id,
    initiativeRoll: { result: 20 - id, rolls: [20 - id] },
    initiativeTieBreaker: null,
    healthPoints: 7,
    maxHealthPoints: 10,
    temporaryHealthPoints: 2,
    armorClass: 15,
    alive: true,
    conditions: [{ text: 'Prone', appliedAtRound: 1, appliedAtSeconds: 0 }],
    notes: [{ text: 'Shouts', appliedAtRound: 1, appliedAtSeconds: 0, id: 0 }],
    locked: false,
    shownToPlayers: true,
    hitPointsShownToPlayers: true,
    statBlock: 'https://www.dndbeyond.com/monsters/goblin',
    totalSpellSlots: { 1: 2 },
    usedSpellSlots: { 1: 1 },
    spells: { 'magic missile': { total: 1, used: 0 } },
    selected: true,
    ...overrides,
  } as TestCreature;
}

function battle(creatures: TestCreature[], round = 0, activeCreature: number | null = null) {
  return {
    battleId: '6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40',
    creatures,
    round,
    activeCreature,
  };
}

describe('Shared Battle projection', () => {
  it('carries the Battle ID, the round, the Creatures and the active Creature', () => {
    const shared = projectSharedBattle(
      battle([creature(0, 'Wellby'), creature(1, 'Goblin')], 2, 1),
    );
    expect(shared.battleId).toBe('6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40');
    expect(shared.round).toBe(2);
    expect(shared.creatures.map(({ name }) => name)).toEqual(['Wellby', 'Goblin']);
    expect(shared.activeCreatureId).toBe(1);
  });

  it('drops Creatures that are not shared', () => {
    const shared = projectSharedBattle(
      battle([creature(0, 'Wellby'), creature(1, 'Ambusher', { shownToPlayers: false })]),
    );
    expect(shared.creatures.map(({ name }) => name)).toEqual(['Wellby']);
    expect(JSON.stringify(shared)).not.toContain('Ambusher');
  });

  it('keeps only what a Player would see at the table', () => {
    const [shared] = projectSharedBattle(battle([creature(0, 'Wellby')])).creatures;
    expect(shared).toEqual({
      id: 0,
      name: 'Wellby',
      initiative: 20,
      initiativeTieBreaker: null,
      alive: true,
      conditions: [{ text: 'Prone', appliedAtRound: 1, appliedAtSeconds: 0 }],
      notes: [{ text: 'Shouts', appliedAtRound: 1, appliedAtSeconds: 0, id: 0 }],
      shownToPlayers: true,
      hitPointsShownToPlayers: true,
      healthPoints: 7,
      maxHealthPoints: 10,
      temporaryHealthPoints: 2,
    });
  });

  it('leaves out hit points that are not shared', () => {
    const [shared] = projectSharedBattle(
      battle([creature(0, 'Goblin', { hitPointsShownToPlayers: false })]),
    ).creatures;
    expect(shared).not.toHaveProperty('healthPoints');
    expect(shared).not.toHaveProperty('maxHealthPoints');
    expect(shared).not.toHaveProperty('temporaryHealthPoints');
    expect(shared.hitPointsShownToPlayers).toBe(false);
  });

  it('has no active Creature before the Battle starts', () => {
    const shared = projectSharedBattle(battle([creature(0, 'Wellby')]));
    expect(shared.round).toBe(0);
    expect(shared.activeCreatureId).toBeNull();
  });

  it('shows the last visible Creature as active while a hidden one has the turn', () => {
    const creatures = [
      creature(0, 'Wellby'),
      creature(1, 'Goblin'),
      creature(2, 'Ambusher', { shownToPlayers: false }),
      creature(3, 'Ogre'),
    ];
    const shared = projectSharedBattle(battle(creatures, 3, 2));
    expect(shared.activeCreatureId).toBe(1);
    expect(shared.round).toBe(3);
  });

  it('wraps back to the previous round to find the last visible Creature', () => {
    const creatures = [
      creature(0, 'Ambusher', { shownToPlayers: false }),
      creature(1, 'Wellby'),
      creature(2, 'Ogre'),
    ];
    const shared = projectSharedBattle(battle(creatures, 3, 0));
    expect(shared.activeCreatureId).toBe(2);
    expect(shared.round).toBe(2);
  });

  it('shows no turn yet while hidden Creatures open the first round', () => {
    const creatures = [
      creature(0, 'Ambusher', { shownToPlayers: false }),
      creature(1, 'Lurker', { shownToPlayers: false }),
      creature(2, 'Wellby'),
    ];
    const shared = projectSharedBattle(battle(creatures, 1, 1));
    expect(shared.activeCreatureId).toBeNull();
    expect(shared.round).toBe(0);
  });

  it('shows no turn when every Creature is hidden', () => {
    const creatures = [
      creature(0, 'Ambusher', { shownToPlayers: false }),
      creature(1, 'Lurker', { shownToPlayers: false }),
    ];
    const shared = projectSharedBattle(battle(creatures, 4, 1));
    expect(shared.creatures).toEqual([]);
    expect(shared.activeCreatureId).toBeNull();
    expect(shared.round).toBe(0);
  });
});

describe('Alias', () => {
  it('sends the Alias in place of the name, and never the real name', () => {
    const shared = projectSharedBattle(
      battle([creature(0, 'Ghost', { alias: 'Mysterious glowing shape' }), creature(1, 'Wellby')]),
    );
    expect(shared.creatures.map(({ name }) => name)).toEqual([
      'Mysterious glowing shape',
      'Wellby',
    ]);
    expect(JSON.stringify(shared)).not.toContain('Ghost');
    expect(shared.creatures[0]).not.toHaveProperty('alias');
  });

  it('sends the name when the Alias is empty', () => {
    const shared = projectSharedBattle(battle([creature(0, 'Ghost', { alias: null })]));
    expect(shared.creatures[0].name).toBe('Ghost');
  });
});
