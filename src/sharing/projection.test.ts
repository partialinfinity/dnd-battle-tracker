import { projectControllerViews, projectSharedBattle } from './projection';

type TestCreature = Parameters<typeof projectSharedBattle>[0]['creatures'][number];

const missiles = {
  id: 1,
  name: 'Magic Missile',
  usedAs: 'limitedUse',
  limit: { type: 'perDay' },
  total: 1,
  used: 0,
  srdMonster: 'mage',
  spells: [
    { id: 0, name: 'Magic Missile', srdSpell: 'magic-missile', level: 1, srdMonster: 'mage' },
  ],
} as const;

const tail = {
  id: 2,
  name: 'Tail',
  usedAs: 'legendaryAction',
  cost: 1,
  oncePerTurn: false,
  srdMonster: 'mage',
} as const;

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
    totalSpellSlots: { '1st': 2 },
    usedSpellSlots: { '1st': 1 },
    spellsAndAbilities: [missiles, tail],
    entryIdCount: 3,
    legendaryActions: { total: 3, used: 1 },
    legendaryResistance: { total: 2, used: 0 },
    srdMonster: 'mage',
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

  it('sends no links, even one held in memory: each device builds its own', () => {
    const linked = {
      ...creature(0, 'Wellby'),
      controllerId: 'alice',
      statBlock: 'https://evil.example/',
      conditions: [
        {
          text: 'Blinded',
          appliedAtRound: 0,
          appliedAtSeconds: 0,
          id: 'blinded-0',
          url: 'https://evil.example/',
        },
      ],
    } as unknown as TestCreature;
    const whole = battle([linked], 1, 0);
    const shared = projectSharedBattle(whole);
    const views = projectControllerViews(whole);
    for (const json of [JSON.stringify(shared), JSON.stringify(views)]) {
      expect(json).not.toContain('evil.example');
      expect(json).not.toContain('statBlock');
    }
    expect(shared.creatures[0].conditions).toEqual([
      { text: 'Blinded', appliedAtRound: 0, appliedAtSeconds: 0, id: 'blinded-0' },
    ]);
  });
  it('sends no Legendary Action cues, nor Legendary Actions', () => {
    const whole = { ...battle([creature(0, 'Wellby')], 2, 0), legendaryCuesSettled: [0] };
    const json = JSON.stringify(projectSharedBattle(whole));
    expect(json).not.toContain('legendary');
    expect(json).not.toContain('Tail');
  });

  it("sends nothing of a Creature's Reaction: only its Controller sees it", () => {
    const used = creature(0, 'Wellby', { reactionUsed: true, reactionRestoredInRound: 1 });
    expect(JSON.stringify(projectSharedBattle(battle([used])))).not.toContain('reaction');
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

describe("A Controller's view", () => {
  const controlled = (id: number, name: string, overrides: Record<string, unknown> = {}) =>
    creature(id, name, { controllerId: 'alice-id', ...overrides });

  it('holds each Creature the Player Controls whole, and no one else', () => {
    const views = projectControllerViews(
      battle([
        controlled(0, 'Owl'),
        creature(1, 'Goblin'),
        controlled(2, 'Wolf', { controllerId: 'bob-id' }),
      ]),
    );
    expect(Object.keys(views)).toEqual(['alice-id', 'bob-id']);
    expect(views['alice-id'].creatures).toEqual([
      {
        id: 0,
        name: 'Owl',
        initiative: 20,
        initiativeTieBreaker: null,
        healthPoints: 7,
        maxHealthPoints: 10,
        temporaryHealthPoints: 2,
        armorClass: 15,
        alive: true,
        conditions: [{ text: 'Prone', appliedAtRound: 1, appliedAtSeconds: 0 }],
        notes: [{ text: 'Shouts', appliedAtRound: 1, appliedAtSeconds: 0, id: 0 }],
        totalSpellSlots: { '1st': 2 },
        usedSpellSlots: { '1st': 1 },
        spellsAndAbilities: [missiles],
        srdMonster: 'mage',
        reactionUsed: false,
        shownToPlayers: true,
        hitPointsShownToPlayers: true,
      },
    ]);
  });

  it('carries whether their Creature has used its Reaction, and no turn bookkeeping', () => {
    const views = projectControllerViews(
      battle([controlled(0, 'Owl', { reactionUsed: true, reactionRestoredInRound: 2 })]),
    );
    expect(views['alice-id'].creatures[0].reactionUsed).toBe(true);
    expect(JSON.stringify(views)).not.toContain('reactionRestored');
  });

  it('includes hidden Creatures, and hit points not Shown to Players', () => {
    const views = projectControllerViews(
      battle([controlled(0, 'Owl', { shownToPlayers: false, hitPointsShownToPlayers: false })]),
    );
    expect(views['alice-id'].creatures[0]).toEqual(
      expect.objectContaining({
        shownToPlayers: false,
        hitPointsShownToPlayers: false,
        healthPoints: 7,
        temporaryHealthPoints: 2,
      }),
    );
  });

  it('names a Creature by its Alias, never the name behind it', () => {
    const views = projectControllerViews(battle([controlled(0, 'Ghost', { alias: 'Shape' })]));
    expect(views['alice-id'].creatures[0].name).toBe('Shape');
    expect(JSON.stringify(views)).not.toContain('Ghost');
  });

  it('sends no SRD monster for a Creature with an Alias, its own or its spells', () => {
    const views = projectControllerViews(battle([controlled(0, 'Ghost', { alias: 'Shape' })]));
    const [shape] = views['alice-id'].creatures;
    expect(shape).not.toHaveProperty('srdMonster');
    expect(JSON.stringify(views)).not.toContain('mage');
    expect(shape.spellsAndAbilities).toEqual([
      {
        id: 1,
        name: 'Magic Missile',
        usedAs: 'limitedUse',
        limit: { type: 'perDay' },
        total: 1,
        used: 0,
        spells: [{ id: 0, name: 'Magic Missile', srdSpell: 'magic-missile', level: 1 }],
      },
    ]);
  });

  it("carries their Creature's Recharges still asking for a roll, and no one else's", () => {
    const howl = {
      id: 5,
      name: 'Howl',
      usedAs: 'limitedUse',
      limit: { type: 'recharge', from: 5 },
      total: 1,
      used: 1,
      spells: [],
    };
    const owl = controlled(0, 'Owl', { spellsAndAbilities: [howl] });
    const restored = controlled(1, 'Wolf', { spellsAndAbilities: [{ ...howl, used: 0 }] });
    const views = projectControllerViews({
      ...battle([owl, restored, creature(2, 'Goblin', { spellsAndAbilities: [howl] })]),
      rechargePrompts: [
        { creatureId: 0, limitedUseId: 5 },
        { creatureId: 1, limitedUseId: 5 },
        { creatureId: 2, limitedUseId: 5 },
      ],
    });
    const [owlView, wolfView] = views['alice-id'].creatures;
    expect(owlView.rechargePrompts).toEqual([5]);
    expect(wolfView).not.toHaveProperty('rechargePrompts');
  });

  it('sends nothing about Legendary Actions or Legendary Resistance', () => {
    // The Dungeon Master's whole Battle, cues settled this turn included.
    const whole = { ...battle([controlled(0, 'Owl')]), legendaryCuesSettled: [0] };
    const views = projectControllerViews(whole);
    const json = JSON.stringify(views);
    expect(json).not.toContain('Tail');
    expect(json).not.toContain('legendary');
  });

  it('says whether a Creature has an Alias, so its Controller knows it keeps its name', () => {
    const views = projectControllerViews(
      battle([controlled(0, 'Ghost', { alias: 'Shape' }), controlled(1, 'Owl', { alias: '' })]),
    );
    expect(views['alice-id'].creatures.map(({ aliased }) => aliased)).toEqual([true, undefined]);
  });

  it('carries the real turn while one of their hidden Creatures has it', () => {
    const creatures = [creature(0, 'Wellby'), controlled(1, 'Owl', { shownToPlayers: false })];
    expect(projectControllerViews(battle(creatures, 2, 1))['alice-id'].turn).toEqual({
      round: 2,
      activeCreatureId: 1,
    });
  });

  it('carries no turn otherwise', () => {
    const creatures = [controlled(0, 'Wolf'), controlled(1, 'Owl', { shownToPlayers: false })];
    expect(projectControllerViews(battle(creatures, 2, 0))['alice-id']).not.toHaveProperty('turn');
    expect(projectControllerViews(battle(creatures, 0, null))['alice-id']).not.toHaveProperty(
      'turn',
    );
  });

  it('is absent for a Battle no one Controls any of', () => {
    expect(projectControllerViews(battle([creature(0, 'Goblin')]))).toEqual({});
  });
});
