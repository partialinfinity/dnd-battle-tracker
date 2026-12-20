import { main, parseArguments, repositoryOf } from './update-screenshots';

describe('repositoryOf', () => {
  it('reads owner/name from an https remote', () => {
    expect(repositoryOf('https://github.com/someone/dnd-battle-tracker.git')).toBe(
      'someone/dnd-battle-tracker',
    );
  });

  it('reads owner/name from an ssh remote', () => {
    expect(repositoryOf('git@github.com:someone/dnd-battle-tracker.git\n')).toBe(
      'someone/dnd-battle-tracker',
    );
  });

  it('refuses a remote that is not on GitHub', () => {
    expect(() => repositoryOf('https://gitlab.com/someone/repo.git')).toThrow(/GitHub/);
  });
});

describe('parseArguments', () => {
  it('takes the branches in the order given', () => {
    expect(parseArguments(['bottom', 'top'])).toEqual({
      stack: false,
      branches: ['bottom', 'top'],
    });
  });

  it('reads --stack wherever it stands', () => {
    expect(parseArguments(['bottom', '--stack', 'top'])).toEqual({
      stack: true,
      branches: ['bottom', 'top'],
    });
  });

  it('needs a branch', () => {
    expect(() => parseArguments(['--stack'])).toThrow(/branch/);
  });

  it('refuses main, where the workflow does not run', () => {
    expect(() => parseArguments(['main'])).toThrow(/main/);
  });

  it('refuses an option it does not know', () => {
    expect(() => parseArguments(['--force', 'top'])).toThrow(/--force/);
  });
});

describe('main', () => {
  it('runs nothing in CI while the working tree has changes', async () => {
    const calls: string[][] = [];
    const sh = (command: string, args: string[]) => {
      calls.push([command, ...args]);
      return command === 'git' && args[0] === 'status' ? ' M README.md' : '';
    };
    await expect(main(['top'], sh)).rejects.toThrow(/Commit or stash/);
    expect(calls).toEqual([['git', 'status', '--porcelain']]);
  });
});
