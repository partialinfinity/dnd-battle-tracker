import { INTENTS_PER_SECOND, intentRate } from './intentRate';

describe("A Player ID's intent rate", () => {
  const clock = (start = 0) => {
    const time = { now: start };
    return { time, now: () => time.now };
  };

  it(`allows ${INTENTS_PER_SECOND} intents a second and drops the 6th`, () => {
    const { now } = clock();
    const allow = intentRate(now);
    const allowed = Array.from({ length: 6 }, () => allow('alice'));
    expect(allowed).toEqual([true, true, true, true, true, false]);
  });

  it('allows the next one once the second has passed', () => {
    const { time, now } = clock();
    const allow = intentRate(now);
    for (let i = 0; i < 5; i += 1) allow('alice');
    time.now = 999;
    expect(allow('alice')).toBe(false);
    time.now = 1000;
    expect(allow('alice')).toBe(true);
  });

  it('counts over a sliding second, not a fixed one', () => {
    const { time, now } = clock();
    const allow = intentRate(now);
    time.now = 900;
    for (let i = 0; i < 5; i += 1) allow('alice');
    time.now = 1100;
    expect(allow('alice')).toBe(false);
  });

  it('counts each Player ID apart', () => {
    const { now } = clock();
    const allow = intentRate(now);
    for (let i = 0; i < 5; i += 1) allow('alice');
    expect(allow('alice')).toBe(false);
    expect(allow('bob')).toBe(true);
  });

  it('does not count a dropped intent', () => {
    const { time, now } = clock();
    const allow = intentRate(now);
    for (let i = 0; i < 5; i += 1) allow('alice');
    time.now = 500;
    for (let i = 0; i < 20; i += 1) allow('alice');
    time.now = 1000;
    expect(allow('alice')).toBe(true);
  });
});
