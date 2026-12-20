import '@testing-library/jest-dom/vitest';
import server from './test-integration/mocks/server';
import { clearSrdCache } from './src/srd';

// The bundle's compile-time constants (vite.config.mts `define`), as globals
// a test can stub. Tests see the hosted build with sharing off.
globalThis.__APP_VERSION__ = 'test';
globalThis.__BUILD_TIME__ = undefined;
globalThis.__SHARING__ = false;
globalThis.__OFFLINE__ = false;
globalThis.__HOSTED_URL__ = 'https://dnd-battle-tracker.example';
globalThis.__REPOSITORY_URL__ = 'https://github.example/owner/repo';
globalThis.__MAINTAINER__ = 'Example Maintainer';

window.HTMLElement.prototype.scrollIntoView = () => {};
window.scrollTo = () => {};

// jsdom has no modal dialogs. The stub opens and closes the dialog, and records
// the calls so tests can assert a dialog was shown modally.
HTMLDialogElement.prototype.showModal = vi.fn(function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '');
});
HTMLDialogElement.prototype.close = vi.fn(function close(this: HTMLDialogElement) {
  this.removeAttribute('open');
});

beforeAll(() => server.listen());
beforeEach(() => {
  vi.mocked(HTMLDialogElement.prototype.showModal).mockClear();
  vi.mocked(HTMLDialogElement.prototype.close).mockClear();
  server.resetHandlers();
  window.localStorage.clear();
  clearSrdCache();
});
afterAll(() => server.close());
