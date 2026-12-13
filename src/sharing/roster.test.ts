import { MAX_ROSTER_PLAYERS, heardFrom, playerLabels } from './roster';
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

  it('is unchanged by a hello that changes nothing', () => {
    const roster: Roster = [hello('a', 'Alice')];
    expect(heardFrom(roster, hello('a', 'Alice'))).toBe(roster);
  });
});

describe("A Player's label", () => {
  it('is their display name, or Unnamed Player when blank', () => {
    const labels = playerLabels([hello('aaaa1', 'Alice'), hello('bbbb2', '')]);
    expect(labels.get('aaaa1')).toBe('Alice');
    expect(labels.get('bbbb2')).toBe('Unnamed Player');
  });

  it('carries a short Player ID suffix when two names clash', () => {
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
    expect(labels.get('cccc')).toBe('Bob');
  });
});
