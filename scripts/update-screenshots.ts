// Remakes the screenshot reference images of one or more pull request branches
// in CI, and starts their checks again (CONTRIBUTING.md, "Screenshots").
//
//   npm run screenshots:update -- <branch>
//   npm run screenshots:update -- --stack <bottom> <middle> <top>
//
// Start it from a branch that has this script, such as main or the branch that
// adds it, with a clean working tree. It loads before it switches branches, so
// the branches it updates don't need it. Each one must already match its copy
// on origin: it checks them all before running anything in CI.
//
// For each branch, in the order given: run the Update screenshots workflow on
// it and wait for it. If the workflow committed new images, bring that commit
// into the local branch and push an empty commit, since the workflow's own push
// starts no checks. With --stack the branches are layers of one gh stack, bottom
// first, and none may need rebasing; after a layer gets new images, the layers
// above it are rebased onto it (`gh stack rebase --upstack`) and pushed
// (`gh stack push`), so each layer's images are made with what is below it. A
// layer with nothing new leaves the layers above as they are: they contain it.
//
// It runs against the repository that `origin` points to, never another.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseRemote } from './repository.ts';

const WORKFLOW = 'update-screenshots.yml';

/** Everything the script does outside itself, so tests can stand in for it. */
export interface Shell {
  /** Runs a command and returns what it prints, trimmed. Throws if it fails. */
  capture(command: string, args: string[]): string;
  /** Runs a command with its output shown as it goes. Throws if it fails. */
  inherit(command: string, args: string[]): void;
  exists(path: string): boolean;
}

const realShell: Shell = {
  capture: (command, args) =>
    execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim(),
  inherit: (command, args) => {
    execFileSync(command, args, { stdio: 'inherit' });
  },
  exists: existsSync,
};

/** owner/name of a github.com remote URL: https, ssh:// or scp-style. */
export function repositoryOf(remoteUrl: string): string {
  const remote = parseRemote(remoteUrl);
  if (remote?.host !== 'github.com') {
    throw new Error(`origin isn't a GitHub repository: ${remoteUrl.trim()}`);
  }
  return `${remote.owner}/${remote.name}`;
}

export function parseArguments(args: string[]): { stack: boolean; branches: string[] } {
  const stack = args.includes('--stack');
  const branches = args.filter((arg) => arg !== '--stack');
  const unknown = branches.find((arg) => arg.startsWith('-'));
  if (unknown) throw new Error(`Unknown option ${unknown}`);
  if (branches.length === 0) throw new Error('Name at least one branch');
  if (branches.includes('main')) throw new Error("The workflow doesn't run on main");
  return { stack, branches };
}

/** The commit a ref points to, or empty when there's no such ref. */
function commitOf(shell: Shell, ref: string): string {
  try {
    return shell.capture('git', ['rev-parse', '--verify', '--quiet', ref]);
  } catch {
    return '';
  }
}

const remoteCommit = (shell: Shell, branch: string) =>
  commitOf(shell, `refs/remotes/origin/${branch}`);

/** Each branch matches origin, so CI makes images from what is here. */
function checkPushed(shell: Shell, branches: string[]) {
  for (const branch of branches) {
    shell.capture('git', ['fetch', 'origin', branch]);
    const local = commitOf(shell, `refs/heads/${branch}`);
    if (!local) throw new Error(`There's no local branch ${branch}`);
    if (local !== remoteCommit(shell, branch)) {
      throw new Error(`${branch} differs from origin/${branch}: push or pull it first`);
    }
  }
}

interface StackView {
  branches: { name: string; isMerged: boolean; needsRebase: boolean }[];
}

/** The branches are layers of the stack the first one is in, bottom first, and it's rebased. */
function checkStack(shell: Shell, branches: string[]) {
  shell.capture('git', ['switch', branches[0]]);
  const view = JSON.parse(shell.capture('gh', ['stack', 'view', '--json'])) as StackView;
  const layers = view.branches.filter(({ isMerged }) => !isMerged);
  const names = layers.map(({ name }) => name);
  const stranger = branches.find((branch) => !names.includes(branch));
  if (stranger) throw new Error(`${stranger} isn't a layer of ${branches[0]}'s stack`);
  branches.forEach((branch, index) => {
    const below = branches[index - 1];
    if (below !== undefined && names.indexOf(below) > names.indexOf(branch)) {
      throw new Error(`Name the layers bottom first: ${branch} is below ${below}`);
    }
  });
  const stale = layers.filter(({ needsRebase }) => needsRebase).map(({ name }) => name);
  if (stale.length > 0) {
    throw new Error(`${stale.join(', ')} needs rebasing: run gh stack rebase and gh stack push`);
  }
}

/** Starts the workflow on the branch and returns its run's id. */
function dispatch(shell: Shell, repo: string, branch: string): string {
  const printed = shell.capture('gh', ['workflow', 'run', WORKFLOW, '-R', repo, '--ref', branch]);
  const id = /\/actions\/runs\/(\d+)/.exec(printed)?.[1];
  if (!id) {
    throw new Error(
      `Started ${WORKFLOW} on ${branch}, but gh printed no run to wait for: update gh, ` +
        `or follow the run in the Actions tab and push an empty commit after it`,
    );
  }
  return id;
}

/** A rebase stopped on a conflict, left for the person to finish. */
class RebaseStopped extends Error {}

function rebaseInProgress(shell: Shell): boolean {
  return ['rebase-merge', 'rebase-apply'].some((name) =>
    shell.exists(shell.capture('git', ['rev-parse', '--git-path', name])),
  );
}

function rebaseUpstack(shell: Shell, branch: string) {
  try {
    shell.inherit('gh', ['stack', 'rebase', '--upstack']);
  } catch (error) {
    if (!rebaseInProgress(shell)) throw error;
    throw new RebaseStopped(
      `Rebasing the layers above ${branch} stopped on a conflict. For a conflicted image, ` +
        `either side will do, as its layer's next run remakes it: git checkout --theirs <file> ` +
        `(or --ours), then git add <file>. Then gh stack rebase --continue, gh stack push, and ` +
        `run this again for the layers above ${branch}. Or give up with gh stack rebase --abort.`,
    );
  }
  shell.inherit('gh', ['stack', 'push']);
}

function updateBranch(shell: Shell, repo: string, branch: string, stack: boolean) {
  console.log(`\n== ${branch}`);
  const before = remoteCommit(shell, branch);
  const id = dispatch(shell, repo, branch);
  console.log(`Waiting for run ${id}`);
  try {
    shell.inherit('gh', ['run', 'watch', id, '-R', repo, '--exit-status']);
  } catch {
    throw new Error(
      `Update screenshots failed on ${branch}: gh run view ${id} -R ${repo} --log-failed`,
    );
  }

  shell.capture('git', ['fetch', 'origin', branch]);
  if (remoteCommit(shell, branch) === before) {
    console.log('Its reference images were up to date');
    return;
  }
  shell.capture('git', ['switch', branch]);
  shell.capture('git', ['merge', '--ff-only', `origin/${branch}`]);
  shell.capture('git', [
    'commit',
    '--allow-empty',
    '-m',
    'Start the checks after Update screenshots',
  ]);
  if (stack) rebaseUpstack(shell, branch);
  else shell.capture('git', ['push', 'origin', branch]);
}

export async function main(args: string[], shell: Shell = realShell) {
  const { stack, branches } = parseArguments(args);
  if (shell.capture('git', ['status', '--porcelain']) !== '') {
    throw new Error('Commit or stash your changes first: this switches branches');
  }
  const repo = repositoryOf(shell.capture('git', ['remote', 'get-url', 'origin']));
  const start = shell.capture('git', ['branch', '--show-current']);
  checkPushed(shell, branches);
  let switchBack = Boolean(start);
  try {
    if (stack) checkStack(shell, branches);
    for (const branch of branches) updateBranch(shell, repo, branch, stack);
  } catch (error) {
    // A stopped rebase can't be switched away from, and is left to finish.
    if (error instanceof RebaseStopped) switchBack = false;
    throw error;
  } finally {
    // Back where it started, even when a run fails.
    if (switchBack) shell.capture('git', ['switch', start]);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
