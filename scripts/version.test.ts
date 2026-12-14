import { nextBuild, previewVersion, releaseDate, releaseVersion } from './version';

describe('releaseDate', () => {
  it('is the zero-padded day in New York', () => {
    expect(releaseDate(new Date('2027-01-05T15:00:00Z'))).toBe('2027.01.05');
  });

  it('is still the previous day in New York on a UTC evening', () => {
    expect(releaseDate(new Date('2026-12-15T03:30:00Z'))).toBe('2026.12.14');
  });
});

describe('nextBuild', () => {
  it('is 1 for the first release of the day', () => {
    expect(nextBuild('2026.12.14', ['refs/tags/v2026.12.13-4', 'refs/tags/v5.127.4'])).toBe(1);
  });

  it('is one past the highest release that day', () => {
    const tags = ['refs/tags/v2026.12.14-1', 'refs/tags/v2026.12.14-3', 'v2026.12.14-2'];
    expect(nextBuild('2026.12.14', tags)).toBe(4);
  });

  it('ignores tags that only start like the day', () => {
    expect(nextBuild('2026.12.14', ['v2026.12.14-pr9', 'v2026.12.14-2x', 'v2026x12x14-7'])).toBe(1);
  });
});

describe('releaseVersion', () => {
  it('gives the tag and the full version with the short commit', () => {
    expect(releaseVersion('2026.12.14', ['refs/tags/v2026.12.14-1'], 'a1b2c3d4e5f6')).toEqual({
      tag: 'v2026.12.14-2',
      version: '2026.12.14-2+a1b2c3d',
    });
  });
});

describe('previewVersion', () => {
  it('names the PR instead of a release number', () => {
    expect(previewVersion('2026.12.14', '42', 'a1b2c3d4e5f6')).toBe('2026.12.14-pr42+a1b2c3d');
  });
});
