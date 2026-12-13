import { healthState } from './health';

const conditions = (...texts: string[]) => texts.map((text) => ({ text }));

describe('healthState', () => {
  it('is down when the Creature is not alive', () => {
    expect(
      healthState({ alive: false, hp: 5, maxHp: 10, showHitPoints: true, conditions: [] }),
    ).toBe('down');
  });

  it('is stabilized when alive but Unconscious', () => {
    expect(
      healthState({
        alive: true,
        hp: 0,
        maxHp: 10,
        showHitPoints: false,
        conditions: conditions('Unconscious'),
      }),
    ).toBe('stable');
  });

  it.each([
    [10, 'fine'],
    [9, 'hurt'],
    [5, 'hurt'],
    [4, 'injured'],
    [3, 'injured'],
    [2, 'critical'],
  ] as const)('shows %i of 10 hit points as %s', (hp, state) => {
    expect(healthState({ alive: true, hp, maxHp: 10, showHitPoints: true, conditions: [] })).toBe(
      state,
    );
  });

  it('never tells a viewer without the hit points how wounded a Creature is', () => {
    expect(
      healthState({ alive: true, hp: 1, maxHp: 10, showHitPoints: false, conditions: [] }),
    ).toBe('unknown');
  });

  it('is unknown without hit points', () => {
    expect(
      healthState({
        alive: true,
        hp: undefined,
        maxHp: undefined,
        showHitPoints: true,
        conditions: [],
      }),
    ).toBe('unknown');
  });
});
