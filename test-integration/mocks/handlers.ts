import { http, HttpResponse } from 'msw';

export default [
  http.get('https://www.dnd5eapi.co/api/2024/monsters', () =>
    HttpResponse.json({
      results: [
        { index: 'goblin', name: 'Goblin', url: '/api/2024/monsters/goblin' },
        { index: 'hobgoblin', name: 'Hobgoblin', url: '/api/2024/monsters/hobgoblin' },
        { index: 'mage', name: 'Mage', url: '/api/2024/monsters/mage' },
        { index: 'couatl', name: 'Couatl', url: '/api/2024/monsters/couatl' },
        { index: 'lich', name: 'Lich', url: '/api/2024/monsters/lich' },
        {
          index: 'adult-red-dragon',
          name: 'Adult Red Dragon',
          url: '/api/2024/monsters/adult-red-dragon',
        },
      ],
    }),
  ),

  http.get('https://www.dnd5eapi.co/api/2024/monsters/goblin', () =>
    HttpResponse.json({
      index: 'goblin',
      name: 'Goblin',
      hit_points: 7,
      hit_points_roll: '2d6',
      dexterity: 14,
      armor_class: [
        {
          type: 'armor',
          value: 15,
          armor: [
            {
              index: 'leather-armor',
              name: 'Leather Armor',
              url: '/api/2024/equipment/leather-armor',
            },
            {
              index: 'shield',
              name: 'Shield',
              url: '/api/2024/equipment/shield',
            },
          ],
        },
      ],
    }),
  ),

  http.get('https://www.dnd5eapi.co/api/2024/monsters/mage', () =>
    HttpResponse.json({
      index: 'mage',
      name: 'Mage',
      hit_points: 40,
      hit_points_roll: '9d8',
      dexterity: 14,
      armor_class: [
        {
          type: 'dex',
          value: 12,
        },
        {
          type: 'spell',
          value: 15,
          spell: {
            index: 'mage-armor',
            name: 'Mage Armor',
            url: '/api/2024/spells/mage-armor',
          },
        },
      ],
      actions: [
        {
          name: 'Spellcasting',
          spellcasting: {
            spells: [
              { name: 'Mage Hand', level: 0, usage: { type: 'at will' } },
              { name: 'Fireball', level: 4, usage: { type: 'per day', times: 2 } },
            ],
          },
        },
      ],
      reactions: [
        {
          name: 'Protective Magic',
          usage: { type: 'per day', times: 3, rest_types: [] },
          spellcasting: {
            spells: [
              { name: 'Counterspell', level: 3 },
              { name: 'Shield', level: 1 },
            ],
          },
        },
      ],
    }),
  ),

  http.get('https://www.dnd5eapi.co/api/2024/monsters/lich', () =>
    HttpResponse.json({
      index: 'lich',
      name: 'Lich',
      hit_points: 315,
      hit_points_roll: '42d8+126',
      dexterity: 16,
      armor_class: [{ type: 'natural', value: 20 }],
      special_abilities: [
        {
          name: 'Legendary Resistance',
          desc: 'If the lich fails a saving throw, it can choose to succeed instead.',
          usage: { type: 'per day', times: 4, times_in_lair: 5, rest_types: [] },
        },
      ],
      legendary_actions: [
        {
          name: 'Deathly Teleport',
          desc: 'The lich teleports up to 60 feet. The lich can’t take this action again until the start of its next turn.',
        },
        {
          name: 'Disrupt Life',
          desc: 'Constitution Saving Throw: DC 20, each creature that isn’t an Undead in a 20-foot Emanation.',
        },
      ],
    }),
  ),

  http.get('https://www.dnd5eapi.co/api/2024/monsters/adult-red-dragon', () =>
    HttpResponse.json({
      index: 'adult-red-dragon',
      name: 'Adult Red Dragon',
      hit_points: 256,
      hit_points_roll: '19d12+133',
      dexterity: 10,
      armor_class: [{ type: 'natural', value: 19 }],
      special_abilities: [
        {
          name: 'Legendary Resistance',
          desc: 'If the dragon fails a saving throw, it can choose to succeed instead.',
          usage: { type: 'per day', times: 3, times_in_lair: 4, rest_types: [] },
        },
      ],
      actions: [
        { name: 'Multiattack', desc: 'The dragon makes three Rend attacks.' },
        {
          name: 'Fire Breath',
          desc: 'Dexterity Saving Throw: DC 21, each creature in a 60-foot Cone.',
          usage: { type: 'recharge on roll', dice: '1d6', min_value: 5 },
        },
      ],
      legendary_actions: [
        {
          name: 'Pounce',
          desc: 'The dragon moves up to half its Speed, and it makes one Rend attack.',
        },
      ],
    }),
  ),

  http.get('https://www.dnd5eapi.co/api/2024/monsters/couatl', () =>
    HttpResponse.json({
      index: 'couatl',
      name: 'Couatl',
      hit_points: 97,
      hit_points_roll: '13d8+39',
      dexterity: 20,
      armor_class: [
        {
          type: 'natural',
          value: 19,
        },
      ],
      actions: [
        {
          spellcasting: {
            spells: [
              {
                name: 'Detect Evil and Good',
                level: 1,
                url: '/api/2024/spells/detect-evil-and-good',
                notes: 'Self only',
                usage: {
                  type: 'at will',
                  rest_types: [],
                },
              },
              {
                name: 'Bless',
                level: 1,
                url: '/api/2024/spells/bless',
                usage: {
                  type: 'per day',
                  times: 3,
                  rest_types: [],
                },
              },
              {
                name: 'Dream',
                level: 5,
                url: '/api/2024/spells/dream',
                usage: {
                  type: 'per day',
                  times: 1,
                  rest_types: [],
                },
              },
            ],
          },
        },
      ],
    }),
  ),

  http.get('https://www.dnd5eapi.co/api/2024/spells', () =>
    HttpResponse.json({
      results: [
        {
          index: 'acid-arrow',
          name: 'Acid Arrow',
          level: 2,
          url: '/api/2024/spells/acid-arrow',
        },
        {
          index: 'acid-splash',
          name: 'Acid Splash',
          level: 0,
          url: '/api/2024/spells/acid-splash',
        },
        {
          index: 'aid',
          name: 'Aid',
          level: 2,
          url: '/api/2024/spells/aid',
        },
        {
          index: 'fireball',
          name: 'Fireball',
          level: 3,
          url: '/api/2024/spells/fireball',
        },
        {
          index: 'light',
          name: 'Light',
          level: 0,
          url: '/api/2024/spells/light',
        },
        {
          index: 'shield',
          name: 'Shield',
          level: 1,
          url: '/api/2024/spells/shield',
        },
        {
          index: 'teleport',
          name: 'Teleport',
          level: 7,
          url: '/api/2024/spells/teleport',
        },
      ],
    }),
  ),

  http.get('https://www.dnd5eapi.co/api/2024/spells/:index', ({ params }) => {
    const spell = spellTexts[String(params.index)];
    return spell ? HttpResponse.json(spell) : new HttpResponse(null, { status: 404 });
  }),
];

/** What the SRD says of the spells the tests open. */
const spellTexts: Record<string, object> = {
  shield: {
    index: 'shield',
    name: 'Shield',
    level: 1,
    school: { name: 'Abjuration' },
    casting_time: 'Reaction, which you take when you are hit by an attack roll',
    range: 'Self',
    components: ['V', 'S'],
    duration: '1 round',
    concentration: false,
    ritual: false,
    description: 'An imperceptible barrier of magical force protects you.',
  },
  fireball: {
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
    description:
      'A bright streak flashes from you to a point you choose within range.\n  Flammable objects in the area start burning.',
    higher_level: 'The damage increases by 1d6 for each spell slot level above 3.',
  },
  'detect-evil-and-good': {
    index: 'detect-evil-and-good',
    name: 'Detect Evil and Good',
    level: 1,
    school: { name: 'Divination' },
    casting_time: 'Action',
    range: 'Self',
    components: ['V', 'S'],
    duration: 'Concentration, up to 10 minutes',
    concentration: true,
    ritual: false,
    description: 'For the duration, you sense the location of any Aberration.',
  },
  teleport: {
    index: 'teleport',
    name: 'Teleport',
    level: 7,
    school: { name: 'Conjuration' },
    casting_time: 'Action',
    range: '10 feet',
    components: ['V'],
    duration: 'Instantaneous',
    description:
      'This spell instantly transports you.\nTeleportation Outcome\n\n| Familiarity | Mishap | On Target |\n|---|---|---|\n| Permanent circle | — | 01-00 |\n| Seen casually | 01-33 | 54-00 |',
  },
};
