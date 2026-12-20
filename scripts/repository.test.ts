import { maintainer, repositoryUrl } from './repository';

describe('repositoryUrl', () => {
  test('is the Actions repository on its server', () => {
    expect(
      repositoryUrl({
        GITHUB_SERVER_URL: 'https://github.com',
        GITHUB_REPOSITORY: 'someone/their-fork',
      }),
    ).toBe('https://github.com/someone/their-fork');
  });

  test.each([
    ['an HTTPS remote', 'https://github.com/someone/their-fork.git'],
    ['an HTTPS remote without .git', 'https://github.com/someone/their-fork'],
    ['an HTTPS remote with credentials', 'https://someone:token@github.com/someone/their-fork.git'],
    ['an scp-style SSH remote', 'git@github.com:someone/their-fork.git'],
    ['an ssh:// remote', 'ssh://git@github.com/someone/their-fork.git'],
  ])('is the origin remote outside Actions, from %s', (_, origin) => {
    expect(repositoryUrl({ origin })).toBe('https://github.com/someone/their-fork');
  });

  test.each([
    ['nothing is known', {}],
    ['the origin is a local path', { origin: '/home/someone/repos/tracker' }],
    ['Actions names no repository', { GITHUB_SERVER_URL: 'https://github.com' }],
  ])('is empty when %s', (_, source) => {
    expect(repositoryUrl(source)).toBe('');
  });
});

describe('maintainer', () => {
  const actions = {
    GITHUB_REPOSITORY_OWNER: 'someone',
    origin: 'git@github.com:someone-else/tracker.git',
  };

  test('is MAINTAINER_NAME when it is set', () => {
    expect(maintainer({ ...actions, MAINTAINER_NAME: 'Sam Someone' })).toBe('Sam Someone');
  });

  test('is the Actions repository owner without MAINTAINER_NAME', () => {
    expect(maintainer({ ...actions, MAINTAINER_NAME: '' })).toBe('someone');
  });

  test("is the origin remote's owner outside Actions", () => {
    expect(maintainer({ origin: 'https://github.com/someone-else/tracker.git' })).toBe(
      'someone-else',
    );
  });

  test('is empty when nothing is known', () => {
    expect(maintainer({ origin: '/home/someone/repos/tracker' })).toBe('');
  });
});
