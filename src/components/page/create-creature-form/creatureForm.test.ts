import {
  cleared,
  EMPTY_FORM,
  forMonster,
  renamed,
  withoutStats,
  withQuantity,
  withStats,
} from './creatureForm';
import type { MonsterStats } from '../../../srd';

const goblin = {
  name: 'Goblin',
  hitPoints: 7,
  hitPointsRoll: '2d6',
  initiativeModifier: 2,
  armorClass: 15,
} as MonsterStats;

const filled = withStats(forMonster(EMPTY_FORM, 'Goblin'), goblin);

describe('the Add Creature form', () => {
  it("fills in a monster's stats, but not over what was typed meanwhile", () => {
    expect(filled).toMatchObject({ healthPoints: 7, initiative: '1d20+2', armorClass: 15 });
    const typed = withStats({ ...EMPTY_FORM, armorClass: '18' }, goblin);
    expect(typed).toMatchObject({ healthPoints: 7, armorClass: '18' });
  });

  it('takes the stats back out, HP turned to dice included, and leaves what was typed over them', () => {
    expect(withoutStats({ ...filled, healthPoints: '2d6', armorClass: '18' })).toMatchObject({
      healthPoints: '',
      initiative: '',
      armorClass: '18',
      stats: null,
    });
  });

  it('keeps the stats of a renamed monster, and drops them with its name', () => {
    expect(renamed(filled, 'Boss')).toMatchObject({ name: 'Boss', stats: goblin, armorClass: 15 });
    expect(renamed(filled, '')).toMatchObject({ name: '', stats: null, armorClass: '' });
  });

  it.each([
    ['1', false],
    ['2', true],
    ['1d4', true],
  ])('for a quantity of %s, More options opens: %s', (quantity, moreOptions) => {
    expect(withQuantity(EMPTY_FORM, quantity)).toMatchObject({ quantity, moreOptions });
  });

  it('clears the fields after Add, and keeps the switches', () => {
    expect(cleared({ ...filled, rollEachHp: true, moreOptions: true })).toEqual({
      ...EMPTY_FORM,
      rollEachHp: true,
      moreOptions: true,
    });
  });
});
