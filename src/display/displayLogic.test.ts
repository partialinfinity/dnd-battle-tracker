import { shouldShowHitPoints } from './displayLogic';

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
