import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test, expect } from './external-requests';

// The MIT license's notice ships with every copy of the app, word for word.
// Build both first: npm run build && npm run build:offline
const root = path.join(__dirname, '..');
const license = readFileSync(path.join(root, 'LICENSE'), 'utf8').replace(/\r\n/g, '\n').trimEnd();

test('The hosted app starts its page and its script with the license', async ({ request }) => {
  const html = await (await request.get('/')).text();
  expect(html.startsWith(`<!doctype html>\n<!--\n${license}\n-->`)).toBe(true);

  const script = /<script type="module" crossorigin src="([^"]+)"/.exec(html)?.[1];
  expect(script).toBeDefined();
  const js = await (await request.get(script as string)).text();
  expect(js.startsWith(`/*!\n${license}\n*/`)).toBe(true);
});

test('The Offline Download starts with the license', () => {
  const html = readFileSync(path.join(root, 'dist-offline', 'dnd-battle-tracker.html'), 'utf8');
  expect(html.startsWith(`<!doctype html>\n<!--\n${license}\n-->`)).toBe(true);
});
