import { nowAndNext, playerHealth, sessionStatus } from './playerSession';

const creature = (id: number, name: string) => ({ id, name });

describe('Session status', () => {
  it.each([
    ['live', 'Live', 'live', false],
    ['connecting', 'Connecting…', 'waiting', false],
    ['waiting', 'Waiting', 'waiting', true],
    ['stopped', 'Ended', 'idle', true],
    ['unreachable', "Can't connect", 'problem', false],
    ['badlink', 'Bad link', 'problem', false],
    ['outdated', 'Old link', 'problem', false],
    ['unreadable', "Can't read", 'problem', false],
  ] as const)('%s reads %s', (status, pill, tone, stale) => {
    expect(sessionStatus(status)).toMatchObject({ pill, tone, stale });
  });

  it('has a notice for everything but Live', () => {
    expect(sessionStatus('live').notice).toBeNull();
    const others = [
      'connecting',
      'waiting',
      'stopped',
      'unreachable',
      'badlink',
      'outdated',
      'unreadable',
    ] as const;
    for (const status of others) expect(sessionStatus(status).notice).not.toBeNull();
    expect(sessionStatus('connecting').notice?.title).toBe('Joining the battle');
  });

  it('says a link from before end-to-end encryption is out of date', () => {
    expect(sessionStatus('outdated').notice).toMatchObject({
      title: 'This link is out of date',
      body: 'Ask your Dungeon Master for a new one.',
    });
  });

  it('says a Battle its key cannot open cannot be read', () => {
    expect(sessionStatus('unreadable').notice).toMatchObject({
      title: "Can't read this Battle — check your link",
      body: null,
    });
  });

  it('offers Retry only when the battle cannot be reached', () => {
    expect(sessionStatus('unreachable').notice?.retry).toBe(true);
    expect(sessionStatus('badlink').notice?.retry).toBe(false);
    expect(sessionStatus('outdated').notice?.retry).toBe(false);
    expect(sessionStatus('unreadable').notice?.retry).toBe(false);
    expect(sessionStatus('waiting').notice?.retry).toBe(false);
  });

  it('shows the battle while Live, Waiting or Ended, and not otherwise', () => {
    expect(sessionStatus('live').showsBattle).toBe(true);
    expect(sessionStatus('waiting').showsBattle).toBe(true);
    expect(sessionStatus('stopped').showsBattle).toBe(true);
    expect(sessionStatus('connecting').showsBattle).toBe(false);
    expect(sessionStatus('unreachable').showsBattle).toBe(false);
    expect(sessionStatus('badlink').showsBattle).toBe(false);
    expect(sessionStatus('outdated').showsBattle).toBe(false);
    expect(sessionStatus('unreadable').showsBattle).toBe(false);
  });
});

describe('Now and up next', () => {
  const creatures = [creature(1, 'Wellby'), creature(2, 'Goblin'), creature(3, 'Ogre')];

  it('names the active Creature and the next one', () => {
    expect(nowAndNext(creatures, 2)).toEqual({ now: 'Goblin', next: 'Ogre' });
  });

  it('wraps round to the first Creature after the last', () => {
    expect(nowAndNext(creatures, 3)).toEqual({ now: 'Ogre', next: 'Wellby' });
  });

  it('has no one up next when the active Creature is the only one', () => {
    expect(nowAndNext([creature(1, 'Wellby')], 1)).toEqual({ now: 'Wellby', next: null });
  });

  it('has no one before the battle starts', () => {
    expect(nowAndNext(creatures, null)).toEqual({ now: null, next: null });
  });
});

describe("A Player's health word", () => {
  it.each([
    [10, 10, 'Fine', 4],
    [9, 10, 'Damaged', 3],
    [4, 10, 'Injured', 2],
    [2, 10, 'Badly injured', 1],
    [0, 10, 'Badly injured', 1],
  ])('%d of %d is %s', (hp, max, word, step) => {
    expect(playerHealth(hp, max)).toEqual({ word, step });
  });

  it('is Fine with no maximum to compare', () => {
    expect(playerHealth(5, null)).toEqual({ word: 'Fine', step: 4 });
  });
});
