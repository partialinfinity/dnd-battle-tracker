// The pre-commit hook (.githooks/pre-commit): ESLint and Prettier on the files
// being committed, so a lint or format slip stops at the commit rather than in
// CI. It checks the files as they are on disk, which is what's staged unless
// you staged part of a file. `git commit --no-verify` skips it.
//
//   node scripts/pre-commit.ts          run by the hook
//   node scripts/pre-commit.ts install  run by `npm install` (prepare)
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const LINTED = /\.(?:[cm]?[jt]s|tsx|jsx)$/;

/** The staged paths ESLint checks; Prettier checks all of them, skipping what it can't format. */
export function lintable(paths: string[]): string[] {
  return paths.filter((file) => LINTED.test(file));
}

/** Staged files that still exist: added, copied, modified or renamed. */
function stagedFiles(): string[] {
  return execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'], {
    encoding: 'utf8',
  })
    .split('\0')
    .filter(Boolean);
}

function run(script: string, args: string[]): boolean {
  try {
    execFileSync(process.execPath, [script, ...args], { stdio: 'inherit' });
    return true;
  } catch {
    return false;
  }
}

function check(): number {
  const staged = stagedFiles();
  if (staged.length === 0) return 0;
  const scripts = lintable(staged);
  const linted =
    scripts.length === 0 ||
    run('node_modules/eslint/bin/eslint.js', [
      '--max-warnings',
      '0',
      '--no-warn-ignored',
      ...scripts,
    ]);
  const formatted = run('node_modules/prettier/bin/prettier.cjs', [
    '--check',
    '--ignore-unknown',
    ...staged,
  ]);
  if (linted && formatted) return 0;
  console.error('\nFix the above (npx prettier --write <file> formats one), then commit again.');
  return 1;
}

/** Points git at .githooks. Outside a git checkout, or in CI, it does nothing. */
function install(): number {
  if (process.env.CI) return 0;
  try {
    execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' });
  } catch {
    // Not a git checkout, such as an unpacked release: there's nothing to hook.
  }
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exit(process.argv[2] === 'install' ? install() : check());
}
