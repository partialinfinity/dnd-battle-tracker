import { buildShareLink, displayShareLink, readShareLink } from './shareLink';

const BATTLE_ID = '6J1NFPRMG2BH4PVT764V82JX775X9HH2GF41APVJK0VMWQABTQ40';
const KEY = 'F4XodqcqClIBOd3s07y0XVI6b85mLWcdb5iFPF9oN6g';
const PAGE = 'https://tracker.example/app/?old=1#something';
const LINK = `https://tracker.example/app/?battle=${BATTLE_ID}#key=${KEY}`;

describe('A share link', () => {
  it('carries the Battle ID in the query and the Battle Key in the fragment', () => {
    expect(buildShareLink(PAGE, BATTLE_ID, KEY)).toBe(LINK);
  });

  it('is shown with the short Battle ID, and the key hidden', () => {
    expect(displayShareLink(PAGE, BATTLE_ID)).toBe(
      'tracker.example/app/?battle=6J1N-FPRM-G2BH#•••',
    );
  });

  it('is read back as the Battle ID and the Battle Key', () => {
    expect(readShareLink(LINK)).toEqual({ kind: 'join', battleId: BATTLE_ID, battleKey: KEY });
  });

  it('opens the Dungeon Master app when it has no Battle ID', () => {
    expect(readShareLink('https://tracker.example/app/')).toBeNull();
    expect(readShareLink(`https://tracker.example/app/#key=${KEY}`)).toBeNull();
  });

  it.each([
    ['an old-format Battle ID', 'https://tracker.example/?battle=QS2W-P9G5-QWVB'],
    [
      'an old-format Battle ID with a key',
      `https://tracker.example/?battle=QS2WP9G5QWVB#key=${KEY}`,
    ],
    ['no key', `https://tracker.example/?battle=${BATTLE_ID}`],
    ['an empty fragment', `https://tracker.example/?battle=${BATTLE_ID}#`],
  ])('is out of date with %s', (_, link) => {
    expect(readShareLink(link)).toEqual({ kind: 'outdated' });
  });

  it('cannot be read with a key that is not one', () => {
    expect(readShareLink(`https://tracker.example/?battle=${BATTLE_ID}#key=short`)).toEqual({
      kind: 'unreadable',
    });
  });

  it('is a bad link when its Battle ID is nonsense', () => {
    expect(readShareLink('https://tracker.example/?battle=nonsense')).toEqual({ kind: 'bad' });
  });
});
