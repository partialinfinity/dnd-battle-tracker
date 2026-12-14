// The battle tracker's version: YYYY.MM.DD-N+sha, where the date is the day
// in New York and N counts that day's releases from 1. Every production deploy
// is a release, tagged vYYYY.MM.DD-N. A PR preview is YYYY.MM.DD-prN+sha, a
// local build dev+sha (vite.config.mts).
//
// Run by the Deploy and Checks workflows with Node's type stripping:
//   node scripts/version.ts today
//   <tag refs on stdin> | node scripts/version.ts release <YYYY.MM.DD> <sha>
//   node scripts/version.ts preview <pr number> <sha>
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const TIME_ZONE = 'America/New_York';

const shortSha = (sha: string) => sha.slice(0, 7);

/** The release day in New York: YYYY.MM.DD, zero-padded so tags sort as text. */
export function releaseDate(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${part('year')}.${part('month')}.${part('day')}`;
}

/** The next release number on a day, one past the highest of its tags (refs/tags/ or bare). */
export function nextBuild(date: string, tags: string[]): number {
  const prefix = `v${date}-`;
  const builds = tags
    .map((tag) => tag.trim().replace(/^refs\/tags\//, ''))
    .filter((tag) => tag.startsWith(prefix))
    .map((tag) => tag.slice(prefix.length))
    .filter((build) => /^\d+$/.test(build))
    .map(Number);
  return Math.max(0, ...builds) + 1;
}

export function releaseVersion(date: string, tags: string[], sha: string) {
  const build = nextBuild(date, tags);
  return { tag: `v${date}-${build}`, version: `${date}-${build}+${shortSha(sha)}` };
}

export function previewVersion(date: string, pr: string, sha: string): string {
  return `${date}-pr${pr}+${shortSha(sha)}`;
}

function main([command, ...args]: string[]) {
  const today = releaseDate(new Date());
  if (command === 'today') return today;
  if (command === 'release') {
    const [date, sha] = args;
    const tags = readFileSync(0, 'utf8').split('\n').filter(Boolean);
    const { tag, version } = releaseVersion(date, tags, sha);
    return `tag=${tag}\nversion=${version}`;
  }
  if (command === 'preview') {
    const [pr, sha] = args;
    return previewVersion(today, pr, sha);
  }
  throw new Error(`Unknown command: ${command}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(main(process.argv.slice(2)));
}
