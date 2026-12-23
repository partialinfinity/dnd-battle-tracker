// Waits until a deployed address serves the build in dist/. For some seconds
// after a deploy, Cloudflare can still answer with the version before, or with
// the new page but not yet its script, and a smoke test then fails or tests the
// wrong version.
//
// Run by the Checks and Deploy workflows with Node's type stripping:
//   node scripts/wait-for-deploy.ts <address>
import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const TIME_LIMIT = 120_000;
const INTERVAL = 1_000;
// Requests can reach servers that got the deploy at different times, so one
// good answer isn't enough.
const IN_A_ROW = 5;

/** The scripts and stylesheets a page loads. Their names change with each build. */
export function pageAssets(html: string): string[] {
  return [...html.matchAll(/\b(?:src|href)="(\/assets\/[^"]+)"/g)].map(([, asset]) => asset);
}

/** Why the address doesn't serve the build yet, or nothing if it does. */
export async function notServed(
  address: string,
  assets: string[],
  get: typeof fetch = fetch,
): Promise<string | undefined> {
  const load = (path: string) =>
    get(new URL(path, address), { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
  try {
    const page = await load('/');
    if (!page.ok) return `the page answers ${page.status}`;
    const served = pageAssets(await page.text());
    if (served.join() !== assets.join()) return 'the page is from another build';
    for (const asset of assets) {
      const response = await load(asset);
      if (!response.ok) return `${asset} answers ${response.status}`;
      // A missing file is answered with the app's page and status 200.
      const type = response.headers.get('content-type') ?? '';
      if (type.includes('text/html')) return `${asset} isn't there yet`;
    }
    return undefined;
  } catch (error) {
    return `the request failed: ${String(error)}`;
  }
}

/** Resolves once the check passes several times in a row, and rejects at the time limit. */
export async function waitUntilServed(
  check: () => Promise<string | undefined>,
  { limit = TIME_LIMIT, interval = INTERVAL, inARow = IN_A_ROW } = {},
): Promise<void> {
  const start = Date.now();
  let passes = 0;
  let last: string | undefined;
  while (Date.now() - start < limit) {
    const reason = await check();
    passes = reason ? 0 : passes + 1;
    if (passes === inARow) return;
    if (reason && reason !== last) console.log(`Waiting: ${reason}`);
    last = reason ?? last;
    await sleep(interval);
  }
  throw new Error(`Not served after ${limit / 1000} s. Last problem: ${last ?? 'none'}`);
}

async function main(address: string | undefined) {
  if (!address) throw new Error('Usage: node scripts/wait-for-deploy.ts <address>');
  const assets = pageAssets(readFileSync('dist/index.html', 'utf8'));
  if (!assets.length) throw new Error('dist/index.html names no assets to wait for');
  const start = Date.now();
  await waitUntilServed(() => notServed(address, assets));
  console.log(`${address} serves this build, after ${Math.round((Date.now() - start) / 1000)} s`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv[2]);
}
