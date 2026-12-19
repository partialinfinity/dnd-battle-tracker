import { http, HttpResponse } from 'msw';

export default [
  http.get('https://www.dnd5eapi.co/api/2024/monsters', () =>
    HttpResponse.json({
      results: [
        { index: 'goblin', name: 'Goblin', url: '/api/2024/monsters/goblin' },
        { index: 'hobgoblin', name: 'Hobgoblin', url: '/api/2024/monsters/hobgoblin' },
        { index: 'mage', name: 'Mage', url: '/api/2024/monsters/mage' },
        { index: 'couatl', name: 'Couatl', url: '/api/2024/monsters/couatl' },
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
      ],
    }),
  ),
];
