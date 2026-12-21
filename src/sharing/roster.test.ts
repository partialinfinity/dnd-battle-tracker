import { MAX_ROSTER_PLAYERS, heardFrom, playerLabels, rosterView } from './roster';
import type { Roster } from './roster';

const hello = (playerId: string, displayName = '') => ({ playerId, displayName });

describe('The roster', () => {
  it('lists every Player heard from, in order of first hello', () => {
    let roster: Roster = [];
    roster = heardFrom(roster, hello('a', 'Alice'));
    roster = heardFrom(roster, hello('b', 'Bob'));
    roster = heardFrom(roster, hello('a', 'Alice'));
    expect(roster.map(({ playerId }) => playerId)).toEqual(['a', 'b']);
  });

  it('takes a new display name from a new hello, keeping the Player in place', () => {
    let roster: Roster = [hello('a', 'Alice'), hello('b', 'Bob')];
    roster = heardFrom(roster, hello('a', 'Alicia'));
    expect(roster).toEqual([hello('a', 'Alicia'), hello('b', 'Bob')]);
  });

  it('keeps at most 50 Players, dropping the oldest first', () => {
    let roster: Roster = [];
    for (let i = 0; i <= MAX_ROSTER_PLAYERS; i += 1) roster = heardFrom(roster, hello(`p${i}`));
    expect(MAX_ROSTER_PLAYERS).toBe(50);
    expect(roster).toHaveLength(50);
    expect(roster[0].playerId).toBe('p1');
    expect(roster[49].playerId).toBe(`p${MAX_ROSTER_PLAYERS}`);
  });

  it('never drops a Controller to keep within 50, nor counts them', () => {
    const controllers = new Set(['c0', 'c1']);
    let roster: Roster = [hello('c0'), hello('c1')];
    for (let i = 0; i <= MAX_ROSTER_PLAYERS; i += 1) {
      roster = heardFrom(roster, hello(`p${i}`), (id) => controllers.has(id));
    }
    expect(roster).toHaveLength(52);
    expect(roster.slice(0, 3).map(({ playerId }) => playerId)).toEqual(['c0', 'c1', 'p1']);
  });

  it('is unchanged by a hello that changes nothing', () => {
    const roster: Roster = [hello('a', 'Alice')];
    expect(heardFrom(roster, hello('a', 'Alice'))).toBe(roster);
  });
});

describe('The roster the Dungeon Master sees', () => {
  const saved = (displayName: string) => ({ displayName, highWaterMark: 0 });

  it('puts Controllers first, then the rest, each in order of first hello', () => {
    const heard = [hello('a', 'Ann'), hello('b', 'Bea'), hello('c', 'Cy')];
    const view = rosterView(heard, { c: saved('Cy'), a: saved('Ann') });
    expect(view.map(({ playerId, controller }) => [playerId, controller])).toEqual([
      ['a', true],
      ['c', true],
      ['b', false],
    ]);
  });

  it('keeps saved Controllers not heard from since reload, marked so, by their saved name', () => {
    const view = rosterView([hello('b', 'Bea')], { z: saved('Zed') });
    expect(view).toEqual([
      { playerId: 'z', displayName: 'Zed', controller: true, heard: false },
      { playerId: 'b', displayName: 'Bea', controller: false, heard: true },
    ]);
  });
});

describe("A Player's label", () => {
  it('is their display name, or Unnamed Player when blank, with a short Player ID suffix', () => {
    const labels = playerLabels([hello('aaaa1', 'Alice'), hello('bbbb2', '')]);
    expect(labels.get('aaaa1')).toBe('Alice · aaaa');
    expect(labels.get('bbbb2')).toBe('Unnamed Player · bbbb');
  });

  it('carries the suffix for a single Player with a unique name', () => {
    expect(playerLabels([hello('Xy3_restOfId', 'Alice')]).get('Xy3_restOfId')).toBe('Alice · Xy3_');
  });

  it('tells apart look-alike names by their suffix', () => {
    const labels = playerLabels([hello('Xy3_restOfId', 'Alice'), hello('Qr9-restOfId', 'Аlice')]);
    expect(labels.get('Xy3_restOfId')).not.toBe(labels.get('Qr9-restOfId'));
  });

  it('carries the suffix when two names clash', () => {
    const labels = playerLabels([
      hello('Xy3_restOfId', 'Alice'),
      hello('Qr9-restOfId', 'Alice'),
      hello('aaaa', ''),
      hello('bbbb', ''),
      hello('cccc', 'Bob'),
    ]);
    expect(labels.get('Xy3_restOfId')).toBe('Alice · Xy3_');
    expect(labels.get('Qr9-restOfId')).toBe('Alice · Qr9-');
    expect(labels.get('aaaa')).toBe('Unnamed Player · aaaa');
    expect(labels.get('bbbb')).toBe('Unnamed Player · bbbb');
    expect(labels.get('cccc')).toBe('Bob · cccc');
  });
});
