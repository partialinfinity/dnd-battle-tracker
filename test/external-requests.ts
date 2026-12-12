import {
  test as base,
  expect,
  type BrowserContext,
  type BrowserContextOptions,
} from '@playwright/test';

// The only external requests the app may make in tests, each answered with a stub.
const emptyList = { contentType: 'application/json', body: '{"count":0,"results":[]}' };
const stubs: { url: string | RegExp; response: { contentType?: string; body: string } }[] = [
  { url: /^https:\/\/cdn\.ko-fi\.com\/cdn\/kofi\d\.png\?v=3$/, response: { body: '' } },
  {
    url: 'https://fonts.googleapis.com/css2?family=IM+Fell+Great+Primer+SC&family=Open+Sans&display=swap',
    response: { body: '' },
  },
  { url: 'https://www.dnd5eapi.co/api/monsters', response: emptyList },
  { url: 'https://www.dnd5eapi.co/api/spells', response: emptyList },
];

const findStub = (url: string) =>
  stubs.find((stub) => (typeof stub.url === 'string' ? stub.url === url : stub.url.test(url)));

// Every request to an origin other than the app's own is stubbed or aborted,
// and noted in the returned set.
async function guardExternalRequests(context: BrowserContext, baseURL: string | undefined) {
  const appOrigin = new URL(baseURL as string).origin;
  const unexpectedOrigins = new Set<string>();

  await context.route(
    () => true,
    async (route) => {
      const url = route.request().url();
      // The Offline Download opens from disk.
      if (url.startsWith('file:')) return route.fallback();
      const { origin } = new URL(url);
      if (origin === appOrigin) return route.fallback();
      const stub = findStub(url);
      if (stub) return route.fulfill(stub.response);
      unexpectedOrigins.add(origin);
      return route.abort('blockedbyclient');
    },
  );

  return unexpectedOrigins;
}

const expectNoUnexpectedOrigins = (unexpectedOrigins: Set<string>) =>
  expect([...unexpectedOrigins], 'requests reached unexpected external origins').toEqual([]);

export type NewContext = (options?: BrowserContextOptions) => Promise<BrowserContext>;

// An aborted request fails the test, naming its origin. newContext opens
// another guarded browser context, such as a Player's beside the Dungeon Master's.
export const test = base.extend<{ newContext: NewContext }>({
  context: async ({ context, baseURL }, use) => {
    const unexpectedOrigins = await guardExternalRequests(context, baseURL);
    await use(context);
    expectNoUnexpectedOrigins(unexpectedOrigins);
  },
  newContext: async ({ browser, baseURL }, use) => {
    const opened: { context: BrowserContext; unexpectedOrigins: Set<string> }[] = [];
    await use(async (options = {}) => {
      const context = await browser.newContext({ baseURL, ...options });
      opened.push({ context, unexpectedOrigins: await guardExternalRequests(context, baseURL) });
      return context;
    });
    for (const { context, unexpectedOrigins } of opened) {
      await context.close();
      expectNoUnexpectedOrigins(unexpectedOrigins);
    }
  },
});

export { expect };
