import { getDamageLevel, shouldShowHitPoints } from './displayLogic';

describe('getDamageLevel', () => {
  it('returns fine if the creature is at full health', () => {
    const damageLevel = getDamageLevel(8, 8);
    const expectedDamageLevel = { level: 'fine', display: 'Fine' };
    expect(damageLevel).toEqual(expectedDamageLevel);
  });

  it('returns fine if the creature has 1 HP and is at full health', () => {
    const damageLevel = getDamageLevel(1, 1);
    const expectedDamageLevel = { level: 'fine', display: 'Fine' };
    expect(damageLevel).toEqual(expectedDamageLevel);
  });

  it('handles floating point health values', () => {
    const damageLevel = getDamageLevel(8.1, 8.1);
    const expectedDamageLevel = { level: 'fine', display: 'Fine' };
    expect(damageLevel).toEqual(expectedDamageLevel);
  });

  it('returns damaged if the creature is below full health', () => {
    const damageLevel = getDamageLevel(7, 8);
    const expectedDamageLevel = { level: 'damaged', display: 'Damaged' };
    expect(damageLevel).toEqual(expectedDamageLevel);
  });

  it('returns damaged if the creature is at half health', () => {
    const damageLevel = getDamageLevel(4, 8);
    const expectedDamageLevel = { level: 'damaged', display: 'Damaged' };
    expect(damageLevel).toEqual(expectedDamageLevel);
  });

  it('returns injured if the creature is below half health', () => {
    const damageLevel = getDamageLevel(3, 8);
    const expectedDamageLevel = { level: 'injured', display: 'Injured' };
    expect(damageLevel).toEqual(expectedDamageLevel);
  });

  it('returns injured if the creature is at quarter health', () => {
    const damageLevel = getDamageLevel(2, 8);
    const expectedDamageLevel = { level: 'injured', display: 'Injured' };
    expect(damageLevel).toEqual(expectedDamageLevel);
  });

  it('returns injured and displays badly injured if the creature is below quarter health', () => {
    const damageLevel = getDamageLevel(1, 8);
    const expectedDamageLevel = { level: 'injured', display: 'Badly injured' };
    expect(damageLevel).toEqual(expectedDamageLevel);
  });

  it('returns injured and displays 0 if the creature is on 0 health', () => {
    const damageLevel = getDamageLevel(0, 8);
    const expectedDamageLevel = { level: 'injured', display: '0' };
    expect(damageLevel).toEqual(expectedDamageLevel);
  });

  it('returns injured and displays 0 if the creature has 0 max health', () => {
    const damageLevel = getDamageLevel(0, 0);
    const expectedDamageLevel = { level: 'injured', display: '0' };
    expect(damageLevel).toEqual(expectedDamageLevel);
  });

  it('returns if the creature has negative max health', () => {
    const damageLevel = getDamageLevel(-1, -1);
    const expectedDamageLevel = { level: 'injured', display: 'Badly injured' };
    expect(damageLevel).toEqual(expectedDamageLevel);
  });

  it('returns injured and displays Badly injured if the creature has negative health', () => {
    const damageLevel = getDamageLevel(-1, 8);
    const expectedDamageLevel = { level: 'injured', display: 'Badly injured' };
    expect(damageLevel).toEqual(expectedDamageLevel);
  });
});

describe('shouldShowHitPoints', () => {
  it('returns true if hit points are defined and shared in a player session', () => {
    expect(shouldShowHitPoints(10, true, true)).toBe(true);
  });

  it('returns true if hit points are defined and not shared in a DM session', () => {
    expect(shouldShowHitPoints(10, false, false)).toBe(true);
  });

  it('returns true if hit points are defined and shared in a DM session', () => {
    expect(shouldShowHitPoints(10, true, false)).toBe(true);
  });

  it('returns false if hit points are defined but not shared in a player session', () => {
    expect(shouldShowHitPoints(10, false, true)).toBe(false);
  });

  it('returns false if hit points are null', () => {
    expect(shouldShowHitPoints(null, true, true)).toBe(false);
  });

  it('returns false if hit points are undefined', () => {
    expect(shouldShowHitPoints(undefined, true, true)).toBe(false);
  });
});
