import '@testing-library/jest-dom/vitest';
import server from './test-integration/mocks/server';

// The bundle's compile-time constants (vite.config.mjs `define`), as globals
// a test can stub. Tests see the hosted build with sharing off.
globalThis.__BUILD_TIME__ = undefined;
globalThis.__SHARING__ = false;
globalThis.__OFFLINE__ = false;
globalThis.__HOSTED_URL__ = 'https://dnd-battle-tracker.example';

window.HTMLElement.prototype.scrollIntoView = () => {};
window.scrollTo = () => {};

beforeAll(() => server.listen());
beforeEach(() => {
  server.resetHandlers();
  window.localStorage.clear();
});
afterAll(() => server.close());
