import { armorClassFrom } from './armorClass';

describe('armorClassFrom', () => {
  // The create creature form gives the text typed; older saves kept it (#283).
  test.each([
    [20, 20],
    ['20', 20],
    [' 20 ', 20],
    ['20.0', 20],
    ['+20', 20],
  ])('takes %j as %j', (value, armorClass) => {
    expect(armorClassFrom(value)).toBe(armorClass);
  });

  test.each([null, undefined, '', ' ', '0', '-3', '1.5', 'abc', 0, 1.5, Infinity, {}])(
    'takes %j as none',
    (value) => {
      expect(armorClassFrom(value)).toBeNull();
    },
  );
});
