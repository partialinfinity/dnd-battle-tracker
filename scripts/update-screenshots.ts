// Remakes the screenshot reference images of one or more pull request branches
// in CI, and starts their checks again (CONTRIBUTING.md, "Screenshots").
//
//   npm run screenshots:update -- <branch>...
//   npm run screenshots:update -- --stack <branch>...
//
// For each branch, in the order given: run the Update screenshots workflow on
// it and wait for it, bring its commit into the local branch, then push an
// empty commit, since the workflow's own push starts no checks. With --stack
// the branches are layers of a gh stack, bottom first: after each one, the
// layers above it are rebased onto it (`gh stack rebase --upstack`) and pushed
// (`gh stack push`), so each layer's images are made with what is below it.
//
// It runs against the repository that `origin` points to, never another.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const WORKFLOW = 'update-screenshots.yml';
const POLL_MS = 3000;
const FIND_RUN_TRIES = 40;

type Run = (command: string, args: string[]) => string;

const run: Run = (command, args) =>
  execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();

/** owner/name from a GitHub remote URL, https or ssh. */
export function repositoryOf(remoteUrl: string): string {
  const match = /github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(remoteUrl.trim());
  if (!match) throw new Error(`origin isn't a GitHub repository: ${remoteUrl}`);
  return match[1];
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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The workflow run started on the branch at or after the given time. */
async function findRun(sh: Run, repo: string, branch: string, since: Date): Promise<string> {
  for (let tries = 0; tries < FIND_RUN_TRIES; tries += 1) {
    const runs = JSON.parse(
      sh('gh', [
        'run',
        'list',
        '-R',
        repo,
        '--workflow',
        WORKFLOW,
        '--branch',
        branch,
        '--event',
        'workflow_dispatch',
        '--limit',
        '5',
        '--json',
        'databaseId,createdAt',
      ]),
    ) as { databaseId: number; createdAt: string }[];
    const started = runs.find(({ createdAt }) => new Date(createdAt) >= since);
    if (started) return String(started.databaseId);
    await sleep(POLL_MS);
  }
  throw new Error(`No ${WORKFLOW} run started on ${branch}`);
}

async function updateBranch(sh: Run, repo: string, branch: string, stack: boolean) {
  console.log(`\n== ${branch}`);
  // A second early, as GitHub's clock and this one may differ.
  const since = new Date(Date.now() - 1000);
  sh('gh', ['workflow', 'run', WORKFLOW, '-R', repo, '--ref', branch]);
  const id = await findRun(sh, repo, branch, since);
  console.log(`Waiting for run ${id}`);
  try {
    execFileSync('gh', ['run', 'watch', id, '-R', repo, '--exit-status'], { stdio: 'inherit' });
  } catch {
    throw new Error(
      `Update screenshots failed on ${branch}: gh run view ${id} -R ${repo} --log-failed`,
    );
  }

  sh('git', ['fetch', 'origin', branch]);
  sh('git', ['switch', branch]);
  const before = sh('git', ['rev-parse', 'HEAD']);
  sh('git', ['merge', '--ff-only', `origin/${branch}`]);
  if (sh('git', ['rev-parse', 'HEAD']) === before) {
    console.log('Its reference images were up to date');
    return;
  }
  sh('git', ['commit', '--allow-empty', '-m', 'Start the checks after Update screenshots']);
  if (stack) {
    execFileSync('gh', ['stack', 'rebase', '--upstack'], { stdio: 'inherit' });
    execFileSync('gh', ['stack', 'push'], { stdio: 'inherit' });
  } else {
    sh('git', ['push', 'origin', branch]);
  }
}

export async function main(args: string[], sh: Run = run) {
  const { stack, branches } = parseArguments(args);
  if (sh('git', ['status', '--porcelain']) !== '') {
    throw new Error('Commit or stash your changes first: this switches branches');
  }
  const repo = repositoryOf(sh('git', ['remote', 'get-url', 'origin']));
  const start = sh('git', ['branch', '--show-current']);
  try {
    for (const branch of branches) await updateBranch(sh, repo, branch, stack);
  } finally {
    // Back where it started, even when a run fails.
    if (start) sh('git', ['switch', start]);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
