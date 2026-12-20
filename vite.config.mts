import { execFileSync } from 'node:child_process';
import { readFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { licenseComment } from './scripts/license.ts';
import { maintainer, repositoryUrl, type Source } from './scripts/repository.ts';

// Where the hosted app lives. The Offline Download points Dungeon Masters
// there for sharing. CI sets it for a release; any other build points at
// `wrangler dev`.
const HOSTED_URL = process.env.HOSTED_URL || 'http://localhost:3000';
const OFFLINE_FILE = 'dnd-battle-tracker.html';

// The app's version (scripts/version.ts). CI sets APP_VERSION for a release
// or a preview; any other build is dev+<commit>, or dev outside git.
function appVersion(): string {
  if (process.env.APP_VERSION) return process.env.APP_VERSION;
  try {
    const sha = execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return `dev+${sha}`;
  } catch {
    return 'dev';
  }
}

// The `origin` remote's URL, which names the repository outside GitHub Actions.
function originUrl(): string | undefined {
  try {
    return execFileSync('git', ['remote', 'get-url', 'origin'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return undefined;
  }
}

// Who this copy belongs to (scripts/repository.ts): from GitHub Actions, the
// optional MAINTAINER_NAME variable, or the `origin` remote.
function thisCopy() {
  const source: Source = { ...process.env, origin: originUrl() };
  return { repository: repositoryUrl(source), maintainer: maintainer(source) };
}

// The license ships with the app (scripts/license.ts): at the top of every
// HTML page, and of every JS entry chunk.
const LICENSE = readFileSync('LICENSE', 'utf8');

function shipLicense(): Plugin {
  return {
    name: 'ship-license',
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        html.replace(/^(<!doctype html>\s*)/i, `$1${licenseComment(LICENSE, 'html')}`),
    },
    // Last, after Vite has added its own lines to the top of each chunk.
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        for (const chunk of Object.values(bundle)) {
          if (chunk.type === 'chunk' && chunk.isEntry) {
            chunk.code = licenseComment(LICENSE, 'js') + chunk.code;
          }
        }
      },
    },
  };
}

// <meta name="author"> names the maintainer, and is left out when none is known.
function authorMeta(name: string): Plugin {
  return {
    name: 'author-meta',
    transformIndexHtml: () =>
      name ? [{ tag: 'meta', attrs: { name: 'author', content: name }, injectTo: 'head' }] : [],
  };
}

// The single-file output is named after the HTML entry: rename it once written.
function renameEntry(fileName: string): Plugin {
  return {
    name: 'rename-offline-entry',
    writeBundle({ dir }) {
      // Vite always passes the output directory to writeBundle.
      renameSync(join(dir as string, 'index.html'), join(dir as string, fileName));
    },
  };
}

// The Offline Download is one file: drop links to the hosted site's other files.
function dropPublicFileLinks() {
  return {
    name: 'drop-public-file-links',
    transformIndexHtml: (html: string) =>
      html
        .replace(/\s*<link rel="manifest"[^>]*>/, '')
        .replace(/\s*<link rel="shortcut icon"[^>]*>/, ''),
  };
}

export default defineConfig(({ mode }) => {
  const offline = mode === 'offline';
  const { repository, maintainer: maintainedBy } = thisCopy();

  // Compile-time constants. Tests set them as globals instead
  // (vitest.setup.ts), so a test can vary them.
  const define = {
    __APP_VERSION__: JSON.stringify(appVersion()),
    __BUILD_TIME__: JSON.stringify(Date.now()),
    // On for the hosted build, off for the Offline Download, where the
    // bundler drops the code it guards.
    __SHARING__: JSON.stringify(!offline),
    __OFFLINE__: JSON.stringify(offline),
    __HOSTED_URL__: JSON.stringify(HOSTED_URL),
    __REPOSITORY_URL__: JSON.stringify(repository),
    __MAINTAINER__: JSON.stringify(maintainedBy),
  };

  const shared = [react(), authorMeta(maintainedBy), shipLicense()];
  return {
    plugins: offline
      ? [...shared, dropPublicFileLinks(), viteSingleFile(), renameEntry(OFFLINE_FILE)]
      : shared,
    define: process.env.VITEST ? {} : define,
    base: offline ? './' : '/',
    // The Offline Download has no service worker, manifest or other files.
    publicDir: offline ? false : 'public',
    build: {
      // Browsers from 2024 onward (ADR 0002): light-dark() stays as written, so it
      // follows the theme setting's color-scheme, not only the OS.
      cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'],
      outDir: offline ? 'dist-offline' : 'dist',
      emptyOutDir: true,
    },
    // e2e tests run here: answer as the Worker's static assets do in production.
    preview: {
      port: 3000,
      strictPort: true,
      headers: { 'Cache-Control': 'public, must-revalidate, max-age=0' },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      include: [
        'src/**/*.test.{js,jsx,ts,tsx}',
        'test-integration/**/*.test.{js,jsx,ts,tsx}',
        'scripts/**/*.test.ts',
      ],
      setupFiles: ['./vitest.setup.ts'],
      unstubGlobals: true,
    },
  };
});
