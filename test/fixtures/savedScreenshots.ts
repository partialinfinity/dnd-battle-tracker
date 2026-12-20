// SAVE_SCREENSHOTS=<folder>: each screenshot state is also saved there as a
// PNG, on any platform, to look at a change without a CI run (CONTRIBUTING.md,
// "Screenshots"). The folder must be outside the repository, so the images are
// never committed. They are kept by spec file, as the reference images are, and
// each run clears the spec files' folders first, so none is left from before.
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const repository = path.resolve(__dirname, '..', '..');
const testDir = path.join(repository, 'test');

/** The folder to save to, or null when SAVE_SCREENSHOTS isn't set. */
export function savedScreenshotsFolder(): string | null {
  const folder = process.env.SAVE_SCREENSHOTS;
  if (!folder) return null;
  const resolved = path.resolve(folder);
  const inside = path.relative(repository, resolved);
  if (!inside.startsWith('..') && !path.isAbsolute(inside)) {
    throw new Error(
      `SAVE_SCREENSHOTS is inside the repository (${resolved}): choose a folder outside it, such as ../shots`,
    );
  }
  return resolved;
}

/** Where a state's image is saved: its spec file's folder, like the reference images. */
export function savedScreenshotPath(folder: string, specFile: string, name: string): string {
  return path.join(folder, path.basename(specFile), name);
}

/** Playwright's globalSetup: checks the folder and clears what earlier runs saved. */
export default function clearSavedScreenshots() {
  const folder = savedScreenshotsFolder();
  if (!folder) return;
  mkdirSync(folder, { recursive: true });
  for (const spec of readdirSync(testDir).filter((file) => file.endsWith('.spec.ts'))) {
    rmSync(path.join(folder, spec), { recursive: true, force: true });
  }
}
