import { main, parseArguments, repositoryOf, type Shell } from './update-screenshots';

describe('repositoryOf', () => {
  it('reads owner/name from an https remote', () => {
    expect(repositoryOf('https://github.com/someone/dnd-battle-tracker.git')).toBe(
      'someone/dnd-battle-tracker',
    );
  });

  it('reads owner/name from an scp-style ssh remote', () => {
    expect(repositoryOf('git@github.com:someone/dnd-battle-tracker.git\n')).toBe(
      'someone/dnd-battle-tracker',
    );
  });

  it('reads owner/name from an ssh:// remote', () => {
    expect(repositoryOf('ssh://git@github.com/someone/dnd-battle-tracker')).toBe(
      'someone/dnd-battle-tracker',
    );
  });

  it('refuses a remote that is not on GitHub', () => {
    expect(() => repositoryOf('https://gitlab.com/someone/repo.git')).toThrow(/GitHub/);
  });

  it('refuses a host that only mentions github.com', () => {
    expect(() => repositoryOf('https://notgithub.com/someone/repo.git')).toThrow(/GitHub/);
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
});

const REPO = 'someone/dnd-battle-tracker';

type Reply = string | string[] | Error;

/**
 * A pretend machine. Each command is matched, as one string, against the keys
 * of `replies` by the longest key it starts with; an array reply is used up one
 * item per call, its last item repeating. Unmatched commands print nothing.
 */
function fakeShell(replies: Record<string, Reply> = {}, existing: string[] = []) {
  const calls: string[] = [];
  const answer = (command: string, args: string[]) => {
    const line = [command, ...args].join(' ');
    calls.push(line);
    const key = Object.keys(replies)
      .filter((prefix) => line.startsWith(prefix))
      .sort((a, b) => b.length - a.length)[0];
    const reply = key === undefined ? '' : replies[key];
    if (reply instanceof Error) throw reply;
    if (Array.isArray(reply)) return reply.length > 1 ? (reply.shift() as string) : reply[0];
    return reply;
  };
  const shell: Shell = {
    capture: answer,
    inherit: (command, args) => {
      answer(command, args);
    },
    exists: (path) => existing.includes(path),
  };
  return { shell, calls };
}

/** A clean checkout of `start`, with each branch pushed, and one run per branch. */
function pushed(branches: string[], extra: Record<string, Reply> = {}): Record<string, Reply> {
  const replies: Record<string, Reply> = {
    'git status --porcelain': '',
    'git remote get-url origin': `https://github.com/${REPO}.git`,
    'git branch --show-current': 'start',
    'git rev-parse --git-path rebase-merge': '.git/rebase-merge',
    'git rev-parse --git-path rebase-apply': '.git/rebase-apply',
  };
  branches.forEach((branch, index) => {
    replies[`git rev-parse --verify --quiet refs/heads/${branch}`] = `local-${branch}`;
    replies[`git rev-parse --verify --quiet refs/remotes/origin/${branch}`] = `local-${branch}`;
    replies[`gh workflow run update-screenshots.yml -R ${REPO} --ref ${branch}`] =
      `https://github.com/${REPO}/actions/runs/${100 + index}`;
  });
  return { ...replies, ...extra };
}

/** The workflow commits to the branch: origin moves on after its run. */
const committed = (branch: string): Record<string, Reply> => ({
  [`git rev-parse --verify --quiet refs/remotes/origin/${branch}`]: [
    `local-${branch}`,
    `local-${branch}`,
    `bot-${branch}`,
  ],
});

const stackView = (branches: { name: string; needsRebase?: boolean }[]) =>
  JSON.stringify({
    trunk: 'main',
    branches: branches.map(({ name, needsRebase = false }) => ({
      name,
      isMerged: false,
      needsRebase,
    })),
  });

describe('main', () => {
  it('refuses main, where the workflow does not run, before running anything', async () => {
    const { shell, calls } = fakeShell();
    await expect(main(['main'], shell)).rejects.toThrow(/main/);
    expect(calls).toEqual([]);
  });

  it('refuses an option it does not know before running anything', async () => {
    const { shell, calls } = fakeShell();
    await expect(main(['--force', 'top'], shell)).rejects.toThrow(/--force/);
    expect(calls).toEqual([]);
  });

  it('refuses a working tree with changes before running anything', async () => {
    const { shell, calls } = fakeShell({ 'git status --porcelain': ' M README.md' });
    await expect(main(['top'], shell)).rejects.toThrow(/Commit or stash/);
    expect(calls).toEqual(['git status --porcelain']);
  });

  it('refuses an origin that is not on GitHub', async () => {
    const { shell } = fakeShell({
      ...pushed(['top']),
      'git remote get-url origin': 'https://gitlab.com/someone/repo.git',
    });
    await expect(main(['top'], shell)).rejects.toThrow(/GitHub/);
  });

  it('refuses a branch that is not pushed, and dispatches nothing for any branch', async () => {
    const { shell, calls } = fakeShell(
      pushed(['first', 'second'], {
        'git rev-parse --verify --quiet refs/heads/second': 'unpushed',
      }),
    );
    await expect(main(['first', 'second'], shell)).rejects.toThrow(
      /second.*origin\/second.*push or pull/,
    );
    expect(calls).toContain('git fetch origin second');
    expect(calls.some((call) => call.startsWith('gh workflow run'))).toBe(false);
  });

  it('refuses a branch with no local copy', async () => {
    const { shell, calls } = fakeShell(
      pushed(['top'], {
        'git rev-parse --verify --quiet refs/heads/top': new Error('exit 1'),
      }),
    );
    await expect(main(['top'], shell)).rejects.toThrow(/top/);
    expect(calls.some((call) => call.startsWith('gh workflow run'))).toBe(false);
  });

  it('watches the run that gh workflow run printed', async () => {
    const { shell, calls } = fakeShell(pushed(['top']));
    await main(['top'], shell);
    expect(calls).toContain(`gh run watch 100 -R ${REPO} --exit-status`);
    expect(calls.some((call) => call.startsWith('gh run list'))).toBe(false);
  });

  it('stops when gh workflow run prints no run', async () => {
    const { shell, calls } = fakeShell(
      pushed(['top'], {
        [`gh workflow run update-screenshots.yml -R ${REPO} --ref top`]: 'Created event',
      }),
    );
    await expect(main(['top'], shell)).rejects.toThrow(/run/);
    expect(calls.some((call) => call.startsWith('gh run watch'))).toBe(false);
  });

  it('pushes nothing when the images were up to date', async () => {
    const { shell, calls } = fakeShell(pushed(['top']));
    await main(['top'], shell);
    expect(calls.some((call) => call.startsWith('git commit'))).toBe(false);
    expect(calls.some((call) => call.startsWith('git push'))).toBe(false);
    expect(calls.at(-1)).toBe('git switch start');
  });

  it('brings in new images and pushes an empty commit to start the checks', async () => {
    const { shell, calls } = fakeShell(pushed(['top'], committed('top')));
    await main(['top'], shell);
    const after = calls.slice(calls.indexOf(`gh run watch 100 -R ${REPO} --exit-status`) + 1);
    expect(after).toEqual([
      'git fetch origin top',
      'git rev-parse --verify --quiet refs/remotes/origin/top',
      'git switch top',
      'git merge --ff-only origin/top',
      'git commit --allow-empty -m Start the checks after Update screenshots',
      'git push origin top',
      'git switch start',
    ]);
  });

  it('names the failed run and how to read its log, then switches back', async () => {
    const { shell, calls } = fakeShell(
      pushed(['top'], { [`gh run watch 100 -R ${REPO}`]: new Error('exit 1') }),
    );
    await expect(main(['top'], shell)).rejects.toThrow(
      `Update screenshots failed on top: gh run view 100 -R ${REPO} --log-failed`,
    );
    expect(calls.at(-1)).toBe('git switch start');
  });

  describe('with --stack', () => {
    const layers = ['bottom', 'middle', 'top'];

    it('rebases the layers above a layer with new images, and pushes them', async () => {
      const { shell, calls } = fakeShell(
        pushed(layers, {
          ...committed('bottom'),
          'gh stack view --json': stackView(layers.map((name) => ({ name }))),
        }),
      );
      await main(['--stack', ...layers], shell);
      const bottom = calls.slice(
        calls.indexOf('git merge --ff-only origin/bottom'),
        calls.indexOf(`gh workflow run update-screenshots.yml -R ${REPO} --ref middle`),
      );
      expect(bottom).toEqual([
        'git merge --ff-only origin/bottom',
        'git commit --allow-empty -m Start the checks after Update screenshots',
        'gh stack rebase --upstack',
        'gh stack push',
        'git rev-parse --verify --quiet refs/remotes/origin/middle',
      ]);
      // Middle and top had nothing new: nothing more to rebase or push.
      expect(calls.filter((call) => call.startsWith('gh stack rebase'))).toHaveLength(1);
      expect(calls.filter((call) => call.startsWith('gh stack push'))).toHaveLength(1);
      expect(calls.at(-1)).toBe('git switch start');
    });

    it('refuses layers given out of order before dispatching', async () => {
      const { shell, calls } = fakeShell(
        pushed(layers, {
          'gh stack view --json': stackView(layers.map((name) => ({ name }))),
        }),
      );
      await expect(main(['--stack', 'top', 'bottom'], shell)).rejects.toThrow(/bottom.*first/);
      expect(calls.some((call) => call.startsWith('gh workflow run'))).toBe(false);
      expect(calls.at(-1)).toBe('git switch start');
    });

    it('refuses a branch that is not a layer of the stack', async () => {
      const { shell, calls } = fakeShell(
        pushed(['bottom', 'elsewhere'], {
          'gh stack view --json': stackView(layers.map((name) => ({ name }))),
        }),
      );
      await expect(main(['--stack', 'bottom', 'elsewhere'], shell)).rejects.toThrow(
        /elsewhere.*stack/,
      );
      expect(calls.some((call) => call.startsWith('gh workflow run'))).toBe(false);
    });

    it('refuses a stack that needs rebasing before dispatching', async () => {
      const { shell, calls } = fakeShell(
        pushed(layers, {
          'gh stack view --json': stackView([
            { name: 'bottom' },
            { name: 'middle', needsRebase: true },
            { name: 'top' },
          ]),
        }),
      );
      await expect(main(['--stack', ...layers], shell)).rejects.toThrow(/middle.*gh stack rebase/);
      expect(calls.some((call) => call.startsWith('gh workflow run'))).toBe(false);
    });

    it('leaves a stopped rebase alone and says how to recover', async () => {
      const { shell, calls } = fakeShell(
        pushed(layers, {
          ...committed('bottom'),
          'gh stack view --json': stackView(layers.map((name) => ({ name }))),
          'gh stack rebase --upstack': new Error('exit 3'),
        }),
        ['.git/rebase-merge'],
      );
      const run = main(['--stack', ...layers], shell);
      await expect(run).rejects.toThrow(/git checkout --theirs/);
      await expect(run).rejects.toThrow(/gh stack rebase --continue/);
      await expect(run).rejects.toThrow(/gh stack rebase --abort/);
      expect(calls.at(-1)).not.toMatch(/^git switch/);
      expect(calls.some((call) => call.startsWith('gh stack push'))).toBe(false);
    });

    it('switches back when the rebase fails without stopping', async () => {
      const { shell, calls } = fakeShell(
        pushed(layers, {
          ...committed('bottom'),
          'gh stack view --json': stackView(layers.map((name) => ({ name }))),
          'gh stack rebase --upstack': new Error('exit 1'),
        }),
      );
      await expect(main(['--stack', ...layers], shell)).rejects.toThrow(/exit 1/);
      expect(calls.at(-1)).toBe('git switch start');
    });
  });
});
