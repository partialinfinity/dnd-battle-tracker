import defaultState from '../../test/fixtures/battle';
import visualBattle from '../../test/fixtures/visualBattle';
import { projectControllerViews, projectSharedBattle } from './projection';
import { readControllerView, readDungeonMasterMessage, readRelayMessage } from './messageSchema';
import { MESSAGE_VERSION } from './protocol';
import type { Battle } from '../domain/types';

const BATTLE_ID = 'B'.repeat(52);

const controlled = (battle: Battle): Battle => ({
  ...battle,
  battleId: BATTLE_ID,
  creatures: battle.creatures.map((creature, i) =>
    i === 0 ? { ...creature, controllerId: 'alice' } : creature,
  ),
  controllers: { alice: { displayName: 'Alice', highWaterMark: 0 } },
});

const shared = projectSharedBattle(controlled(defaultState));
const view = projectControllerViews(controlled(defaultState)).alice;
const message = (more: object = {}) =>
  JSON.stringify({ type: 'battle', version: MESSAGE_VERSION, battle: shared, ...more });

describe('A message from the Dungeon Master', () => {
  it('passes as the Dungeon Master builds it', () => {
    for (const battle of [defaultState, visualBattle]) {
      const shown = projectSharedBattle(controlled(battle));
      expect(readDungeonMasterMessage(JSON.stringify({ type: 'battle', battle: shown }))).toEqual({
        type: 'battle',
        battle: shown,
      });
      expect(
        readControllerView(JSON.stringify(projectControllerViews(controlled(battle)).alice)),
      ).not.toBeNull();
    }
  });

  it.each([
    ['suspended', { type: 'suspended' }],
    ['stopped', { type: 'stopped' }],
  ])('passes when %s', (_, sent) => {
    expect(readDungeonMasterMessage(JSON.stringify(sent))).toEqual(sent);
  });

  it('passes with Controllers’ parts, null while a key is unknown', () => {
    expect(
      readDungeonMasterMessage(message({ controllers: { alice: 'abc', bob: null } })),
    ).not.toBeNull();
  });

  it.each([
    ['not JSON', '{'],
    ['a kind it does not know', JSON.stringify({ type: 'party' })],
    ['a battle with no Shared Battle', JSON.stringify({ type: 'battle' })],
    ['a Shared Battle with no Battle ID', message({ battle: { ...shared, battleId: undefined } })],
    ['a Battle ID that is not one', message({ battle: { ...shared, battleId: 'x' } })],
    ['creatures that are not a list', message({ battle: { ...shared, creatures: 'none' } })],
    ['a round that is text', message({ battle: { ...shared, round: '2' } })],
    [
      'a Creature hidden from Players',
      message({
        battle: { ...shared, creatures: [{ ...shared.creatures[0], shownToPlayers: false }] },
      }),
    ],
    [
      'a Creature name too long',
      message({
        battle: { ...shared, creatures: [{ ...shared.creatures[0], name: 'x'.repeat(51) }] },
      }),
    ],
    [
      'too many Creatures',
      message({
        battle: { ...shared, creatures: Array.from({ length: 51 }, () => shared.creatures[0]) },
      }),
    ],
    ['a version that is text', message({ version: '5' })],
    ['a part that is not text', message({ controllers: { alice: 7 } })],
  ])('is dropped with %s', (_, json) => {
    expect(readDungeonMasterMessage(json)).toBeNull();
  });
});

describe("A Controller's part", () => {
  const creature = view.creatures[0];
  const withCreature = (more: object) =>
    JSON.stringify({ ...view, creatures: [{ ...creature, ...more }] });

  it.each([
    ['not JSON', 'view'],
    ['creatures that are not a list', JSON.stringify({ creatures: {} })],
    ['a Creature with no name', withCreature({ name: undefined })],
    ['a huge spell slot count', withCreature({ totalSpellSlots: { '1st': 1e9 } })],
    ['a used spell slot count past its bound', withCreature({ usedSpellSlots: { '3rd': 4 } })],
    [
      'a huge Limited Use count',
      withCreature({
        spellsAndAbilities: [
          {
            id: 0,
            name: 'Bless',
            usedAs: 'limitedUse',
            limit: { type: 'perDay' },
            total: 1e9,
            used: 0,
            spells: [],
          },
        ],
      }),
    ],
    [
      'a Legendary Action',
      withCreature({
        spellsAndAbilities: [
          { id: 0, name: 'Tail', usedAs: 'legendaryAction', cost: 1, oncePerTurn: false },
        ],
      }),
    ],
    ['a turn with no round', JSON.stringify({ ...view, turn: { activeCreatureId: 1 } })],
  ])('is dropped with %s', (_, json) => {
    expect(readControllerView(json)).toBeNull();
  });
});

describe("The relay's own message", () => {
  it('passes when the Dungeon Master is away', () => {
    expect(readRelayMessage('{"type":"dungeon-master-away"}')).toEqual({
      type: 'dungeon-master-away',
    });
  });

  it.each([
    ['not JSON', 'away'],
    ['another kind', '{"type":"battle"}'],
  ])('is dropped as %s', (_, text) => {
    expect(readRelayMessage(text)).toBeNull();
  });
});
