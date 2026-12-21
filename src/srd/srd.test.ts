import { http, HttpResponse } from 'msw';
import msw from '../../test-integration/mocks/server';
import initiativeBonuses from './initiativeBonuses.json';
import adultBlackDragon from '../../test/fixtures/srd/adult-black-dragon.json';
import mage from '../../test/fixtures/srd/mage.json';
import fireballResponse from '../../test/fixtures/srd/fireball.json';
import {
  clearSrdCache,
  getMonster,
  getSpell,
  listMonsters,
  listSpells,
  monsterSpellNotes,
} from '.';

const API = 'https://www.dnd5eapi.co/api/2024';
const goblins = [{ id: 'goblin', name: 'Goblin' }];

/** Answers a path, counting the requests it gets. */
function serve(path: string, respond: () => Response) {
  const count = { requests: 0 };
  msw.use(
    http.get(`${API}${path}`, () => {
      count.requests += 1;
      return respond();
    }),
  );
  return count;
}

const list = (results: object[]) => () => HttpResponse.json({ results });
const goblinList = list([{ index: 'goblin', name: 'Goblin' }]);
const failure = () => new HttpResponse(null, { status: 500 });
const monster = (fields: object) => () => HttpResponse.json({ index: 'x', name: 'X', ...fields });

describe('caching', () => {
  it('shares one request between callers', async () => {
    const served = serve('/monsters', goblinList);

    const [first, second] = await Promise.all([listMonsters(), listMonsters()]);
    await listMonsters();

    expect(first).toEqual(goblins);
    expect(second).toEqual(goblins);
    expect(served.requests).toBe(1);
  });

  it('asks again after a failed request', async () => {
    serve('/monsters', failure);
    await expect(listMonsters()).rejects.toThrow('500');

    serve('/monsters', goblinList);
    await expect(listMonsters()).resolves.toEqual(goblins);
  });

  it('uses what was saved when the SRD is out of reach', async () => {
    serve('/monsters', goblinList);
    await listMonsters();

    clearSrdCache();
    msw.use(http.get(`${API}/monsters`, () => HttpResponse.error()));

    await expect(listMonsters()).resolves.toEqual(goblins);
  });

  it('refreshes what was saved once per load, without waiting for it', async () => {
    serve('/monsters', goblinList);
    await listMonsters();
    clearSrdCache();
    const served = serve('/monsters', list([{ index: 'ogre', name: 'Ogre' }]));

    await expect(listMonsters()).resolves.toEqual(goblins);
    await vi.waitFor(async () =>
      expect(await listMonsters()).toEqual([{ id: 'ogre', name: 'Ogre' }]),
    );
    expect(served.requests).toBe(1);
  });

  it('works from memory when storage is unavailable', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    const served = serve('/spells', list([{ index: 'aid', name: 'Aid' }]));

    await listSpells();
    await expect(listSpells()).resolves.toEqual([{ id: 'aid', name: 'Aid', level: null }]);
    expect(served.requests).toBe(1);
    vi.restoreAllMocks();
  });
});

describe('monsters', () => {
  it('rejects a response that is not a monster', async () => {
    serve('/monsters/x', () => HttpResponse.json({ error: 'Not found' }));
    await expect(getMonster('x')).rejects.toThrow('malformed');
  });

  it('takes the initiative bonus from the table, not from Dexterity', async () => {
    serve('/monsters/adult-red-dragon', monster({ index: 'adult-red-dragon', dexterity: 10 }));
    await expect(getMonster('adult-red-dragon')).resolves.toMatchObject({
      initiativeModifier: 12,
    });
  });

  it('falls back to Dexterity for a monster the table does not have', async () => {
    serve('/monsters/x', monster({ dexterity: 7 }));
    await expect(getMonster('x')).resolves.toMatchObject({ initiativeModifier: -2 });
  });

  it('reads spells per day from every kind of action', async () => {
    const perDay = (name: string) => ({
      spellcasting: { spells: [{ name, usage: { type: 'per day', times: 1 } }] },
    });
    serve(
      '/monsters/x',
      monster({
        special_abilities: [perDay('A')],
        actions: [perDay('B')],
        bonus_actions: [perDay('C')],
        reactions: [perDay('D')],
      }),
    );

    const { spellsPerDay } = await getMonster('x');

    expect(spellsPerDay.map(({ name }) => name)).toEqual(['A', 'B', 'C', 'D']);
  });

  it("applies an action's limit to its spell, shared between several", async () => {
    const limited = (spells: object[]) => ({
      usage: { type: 'per day', times: 3 },
      spellcasting: { spells },
    });
    serve(
      '/monsters/x',
      monster({
        bonus_actions: [limited([{ name: 'Misty Step' }])],
        reactions: [limited([{ name: 'Counterspell' }, { name: 'Shield' }])],
      }),
    );

    await expect(getMonster('x')).resolves.toMatchObject({
      spellsPerDay: [
        { name: 'Misty Step', times: 3, spells: [{ name: 'Misty Step' }] },
        {
          name: 'Counterspell / Shield',
          times: 3,
          spells: [{ name: 'Counterspell' }, { name: 'Shield' }],
        },
      ],
    });
  });

  it('says which of its spells and abilities are from its Reactions section', async () => {
    const limited = (name: string) => ({ name, usage: { type: 'per day', times: 1 } });
    const casting = (name: string) => ({
      usage: { type: 'per day', times: 3 },
      spellcasting: { spells: [{ name }] },
    });
    serve(
      '/monsters/x',
      monster({
        actions: [limited('Fire Breath'), casting('Misty Step')],
        reactions: [limited('Shadow Step'), casting('Shield')],
      }),
    );

    const { abilities, spellsPerDay } = await getMonster('x');

    expect(abilities.map(({ name, reaction }) => [name, !!reaction])).toEqual([
      ['Fire Breath', false],
      ['Shadow Step', true],
    ]);
    expect(spellsPerDay.map(({ name, reaction }) => [name, !!reaction])).toEqual([
      ['Misty Step', false],
      ['Shield', true],
    ]);
  });

  it("gives each spell its SRD id and the monster's level for it", async () => {
    serve(
      '/monsters/x',
      monster({
        actions: [
          {
            spellcasting: {
              spells: [
                {
                  name: 'Dream',
                  level: 5,
                  url: '/api/2024/spells/dream',
                  usage: { type: 'per day', times: 1 },
                },
                { name: 'Homebrew', usage: { type: 'per day', times: 1 } },
              ],
            },
          },
        ],
      }),
    );

    const { spellsPerDay } = await getMonster('x');

    expect(spellsPerDay.map(({ spells }) => spells)).toEqual([
      [{ name: 'Dream', srdSpell: 'dream', level: 5 }],
      [{ name: 'Homebrew', srdSpell: null, level: null }],
    ]);
  });

  it('lists each spell with its level', async () => {
    serve(
      '/spells',
      list([
        { index: 'light', name: 'Light', level: 0 },
        { index: 'aid', name: 'Aid', level: 2 },
      ]),
    );
    await expect(listSpells()).resolves.toEqual([
      { id: 'light', name: 'Light', level: 0 },
      { id: 'aid', name: 'Aid', level: 2 },
    ]);
  });

  it('reads the spells a monster casts at will', async () => {
    serve(
      '/monsters/x',
      monster({
        actions: [
          {
            spellcasting: {
              spells: [
                {
                  name: 'Light',
                  level: 0,
                  url: '/api/2024/spells/light',
                  usage: { type: 'at will' },
                },
                { name: 'Fireball', level: 4, usage: { type: 'per day', times: 1 } },
              ],
            },
          },
        ],
      }),
    );
    await expect(getMonster('x')).resolves.toMatchObject({
      atWill: [{ name: 'Light', srdSpell: 'light', level: 0 }],
    });
  });

  it('counts no spells that are cast at will or recharge', async () => {
    serve(
      '/monsters/x',
      monster({
        actions: [
          { spellcasting: { spells: [{ name: 'Light', usage: { type: 'at will' } }] } },
          { usage: { type: 'recharge on roll' }, spellcasting: { spells: [{ name: 'Web' }] } },
          { spellcasting: {} },
          {},
        ],
      }),
    );

    await expect(getMonster('x')).resolves.toMatchObject({ spellsPerDay: [] });
  });

  it('reads its Recharge, per-rest and per-day abilities with their text, wherever they are', async () => {
    serve(
      '/monsters/x',
      monster({
        special_abilities: [
          {
            name: 'Legendary Resistance',
            desc: 'It succeeds instead.',
            usage: { type: 'per day', times: 3, times_in_lair: 4 },
          },
          { name: 'Amphibious', desc: 'It can breathe air and water.' },
        ],
        actions: [
          { name: 'Multiattack', desc: 'It makes three attacks.' },
          {
            name: 'Fire Breath',
            desc: 'It exhales fire.',
            usage: { type: 'recharge on roll', dice: '1d6', min_value: 5 },
          },
        ],
        bonus_actions: [
          {
            name: 'Phantasms',
            desc: 'It creates illusory duplicates.',
            usage: { type: 'recharge after rest', rest_types: ['short', 'long'] },
          },
        ],
        reactions: [
          { name: 'Shadow Step', desc: 'It teleports.', usage: { type: 'per day', times: 2 } },
        ],
      }),
    );

    await expect(getMonster('x')).resolves.toMatchObject({
      abilities: [
        {
          name: 'Fire Breath',
          limit: { type: 'recharge', from: 5 },
          total: 1,
          description: 'It exhales fire.',
        },
        {
          name: 'Phantasms',
          limit: { type: 'perRest' },
          total: 1,
          description: 'It creates illusory duplicates.',
        },
        {
          name: 'Shadow Step',
          limit: { type: 'perDay' },
          total: 2,
          description: 'It teleports.',
        },
      ],
    });
  });

  it('reads its Legendary Actions, once a turn from their text, and its Legendary Resistance out of lair', async () => {
    serve(
      '/monsters/x',
      monster({
        special_abilities: [
          {
            name: 'Legendary Resistance',
            desc: 'It succeeds instead.',
            usage: { type: 'per day', times: 4, times_in_lair: 5 },
          },
        ],
        legendary_actions: [
          {
            name: 'Deathly Teleport',
            desc: 'It teleports. The lich can’t take this action again until the start of its next turn.',
          },
          { name: 'Disrupt Life', desc: 'Necrotic damage.' },
          { desc: 'Nameless.' },
        ],
      }),
    );

    await expect(getMonster('x')).resolves.toMatchObject({
      legendaryActions: [
        {
          name: 'Deathly Teleport',
          description:
            'It teleports. The lich can’t take this action again until the start of its next turn.',
          oncePerTurn: true,
        },
        { name: 'Disrupt Life', description: 'Necrotic damage.', oncePerTurn: false },
      ],
      legendaryResistance: 4,
    });
  });

  it('has no Legendary Actions or Resistance when its stat block has none', async () => {
    serve('/monsters/x', monster({}));
    await expect(getMonster('x')).resolves.toMatchObject({
      legendaryActions: [],
      legendaryResistance: null,
    });
  });

  it('counts no spellcasting, nameless or malformed limit as an ability', async () => {
    serve(
      '/monsters/x',
      monster({
        actions: [
          {
            name: 'Spellcasting',
            desc: 'It casts.',
            usage: { type: 'per day', times: 3 },
            spellcasting: { spells: [{ name: 'Shield' }] },
          },
          { desc: 'Nameless.', usage: { type: 'per day', times: 1 } },
          { name: 'Odd', desc: 'Odd.', usage: { type: 'recharge on roll', min_value: 9 } },
          { name: 'None', desc: 'None.', usage: { type: 'per day', times: 0 } },
        ],
      }),
    );

    await expect(getMonster('x')).resolves.toMatchObject({ abilities: [] });
  });

  it('reads the notes on how a monster casts a spell', async () => {
    serve(
      '/monsters/x',
      monster({
        actions: [
          {
            spellcasting: {
              spells: [
                { name: 'Mage Armor', index: 'mage-armor', level: 1, notes: 'Included in AC' },
                { name: 'Light', index: 'light', level: 0, notes: '' },
              ],
            },
          },
        ],
      }),
    );
    const stats = await getMonster('x');
    expect(monsterSpellNotes(stats, 'mage-armor')).toBe('Included in AC');
    expect(monsterSpellNotes(stats, 'light')).toBeNull();
    expect(monsterSpellNotes(stats, 'fireball')).toBeNull();
  });

  it('has an initiative bonus for all 341 SRD monsters, shapeshifters included', () => {
    expect(Object.keys(initiativeBonuses)).toHaveLength(341);
    // Open5e has one Vampire: each of dnd5eapi's forms takes its bonus.
    expect([initiativeBonuses['vampire-bat'], initiativeBonuses['vampire-mist']]).toEqual([14, 14]);
  });
});

describe('spells', () => {
  const fireball = {
    index: 'fireball',
    name: 'Fireball',
    level: 3,
    school: { name: 'Evocation' },
    casting_time: 'Action',
    range: '150 feet',
    components: ['V', 'S', 'M'],
    material: 'a ball of bat guano and sulfur',
    duration: 'Instantaneous',
    concentration: false,
    ritual: false,
    description: 'A bright streak flashes.\n  Flammable objects start burning.',
    higher_level: 'The damage increases by 1d6 for each spell slot level above 3.',
  };

  it('reads what a spell does, how it is cast, and what it does from a higher slot', async () => {
    serve('/spells/fireball', () => HttpResponse.json(fireball));
    await expect(getSpell('fireball')).resolves.toEqual({
      id: 'fireball',
      name: 'Fireball',
      level: 3,
      school: 'Evocation',
      castingTime: 'Action',
      reaction: false,
      range: '150 feet',
      components: 'V, S, M (a ball of bat guano and sulfur)',
      duration: 'Instantaneous',
      concentration: false,
      ritual: false,
      description: 'A bright streak flashes.\n  Flammable objects start burning.',
      higherLevel: 'The damage increases by 1d6 for each spell slot level above 3.',
    });
  });

  it('reads a spell with only its name and description', async () => {
    serve('/spells/x', () =>
      HttpResponse.json({ index: 'x', name: 'X', description: 'It happens.' }),
    );
    await expect(getSpell('x')).resolves.toEqual({
      id: 'x',
      name: 'X',
      level: null,
      school: null,
      castingTime: null,
      reaction: false,
      range: null,
      components: null,
      duration: null,
      concentration: false,
      ritual: false,
      description: 'It happens.',
      higherLevel: null,
    });
  });

  it('rejects a response that is not a spell', async () => {
    serve('/spells/x', () => HttpResponse.json({ name: 'X' }));
    await expect(getSpell('x')).rejects.toThrow('malformed');
  });

  it('keeps a spell it has read, for reading offline', async () => {
    serve('/spells/fireball', () => HttpResponse.json(fireball));
    await getSpell('fireball');
    clearSrdCache();
    msw.use(http.get(`${API}/spells/fireball`, () => HttpResponse.error()));
    await expect(getSpell('fireball')).resolves.toMatchObject({ name: 'Fireball' });
  });
});

describe('A spell cast as a Reaction', () => {
  beforeEach(clearSrdCache);

  it('says so from its casting time', async () => {
    serve('/spells/shield', () =>
      HttpResponse.json({
        index: 'shield',
        name: 'Shield',
        casting_time: 'Reaction, which you take when you are hit by an attack roll',
        description: 'A barrier.',
      }),
    );
    await expect(getSpell('shield')).resolves.toMatchObject({ reaction: true });
  });
});

describe('A response of the wrong shape', () => {
  beforeEach(() => {
    clearSrdCache();
    localStorage.clear();
  });

  const saved = () => Object.keys(localStorage).filter((key) => key.startsWith('srd:'));

  it.each([
    ['the monster list', '/monsters', { results: 'all of them' }, listMonsters],
    ['the monster list', '/monsters', { results: [{ index: 7, name: 'Goblin' }] }, listMonsters],
    [
      'the spell list',
      '/spells',
      { results: [{ index: 'aid', name: 'Aid', level: 'one' }] },
      listSpells,
    ],
    ['a monster', '/monsters/x', { index: 'x', hit_points: '7' }, () => getMonster('x')],
    ['a monster', '/monsters/x', { index: 'x', actions: { name: 'Bite' } }, () => getMonster('x')],
    [
      'a monster',
      '/monsters/x',
      { index: 'x', actions: [{ usage: { times: '3' } }] },
      () => getMonster('x'),
    ],
    ['a spell', '/spells/x', { index: 'x', description: ['It happens.'] }, () => getSpell('x')],
    [
      'a spell',
      '/spells/x',
      { index: 'x', description: 'It happens.', components: 'V, S' },
      () => getSpell('x'),
    ],
  ])('is a failed lookup for %s, with nothing cached', async (_, path, body, lookup) => {
    serve(path, () => HttpResponse.json(body));
    await expect(lookup()).rejects.toThrow('malformed');
    expect(saved()).toEqual([]);
  });
});

describe('A bad value in the SRD cache', () => {
  beforeEach(() => {
    clearSrdCache();
    localStorage.clear();
  });

  it.each([
    ['monsters', listMonsters, '/monsters', goblinList, goblins],
    [
      'monster:x',
      () => getMonster('x'),
      '/monsters/x',
      monster({}),
      expect.objectContaining({ id: 'x' }),
    ],
    [
      'spell:x',
      () => getSpell('x'),
      '/spells/x',
      () => HttpResponse.json({ index: 'x', name: 'X', description: 'It happens.' }),
      expect.objectContaining({ id: 'x' }),
    ],
  ])('at %s is deleted when read, and fetched again', async (key, lookup, path, respond, fresh) => {
    for (const planted of ['{', '{"id":"x","hitPoints":"lots"}', '[{"id":1}]']) {
      clearSrdCache();
      localStorage.setItem(`srd:v7:${key}`, planted);
      const served = serve(path, respond);
      await expect(lookup()).resolves.toEqual(fresh);
      expect(served.requests).toBe(1);
      expect(localStorage.getItem(`srd:v7:${key}`)).not.toBe(planted);
    }
  });
});

describe('A monster whose index is a name every object has', () => {
  beforeEach(clearSrdCache);

  it.each(['__proto__', 'constructor', 'toString', 'hasOwnProperty'])(
    'takes its initiative from Dexterity when it is %s',
    async (index) => {
      serve(`/monsters/${index}`, monster({ index, dexterity: 14 }));
      await expect(getMonster(index)).resolves.toMatchObject({ id: index, initiativeModifier: 2 });
    },
  );

  it('keeps its spell notes, and looks up none that it lacks', async () => {
    serve(
      '/monsters/x',
      monster({
        actions: [{ spellcasting: { spells: [{ name: 'Odd', index: 'toString', notes: 'Odd' }] } }],
      }),
    );
    const stats = await getMonster('x');
    expect(monsterSpellNotes(stats, 'toString')).toBe('Odd');
    expect(monsterSpellNotes(stats, 'constructor')).toBeNull();
    expect(monsterSpellNotes(stats, '__proto__')).toBeNull();
  });
});

describe("dnd5eapi's real responses", () => {
  beforeEach(clearSrdCache);

  it.each([
    ['adult-black-dragon', adultBlackDragon],
    ['mage', mage],
  ])('pass for the %s', async (id, body) => {
    serve(`/monsters/${id}`, () => HttpResponse.json(body));
    const stats = await getMonster(id);
    expect(stats.id).toBe(id);
    expect(stats.hitPoints).toBeGreaterThan(0);
  });

  it('pass for Fireball', async () => {
    serve('/spells/fireball', () => HttpResponse.json(fireballResponse));
    await expect(getSpell('fireball')).resolves.toMatchObject({ level: 3, school: 'Evocation' });
  });
});
