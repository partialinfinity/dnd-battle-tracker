import {
  test as base,
  expect,
  type BrowserContext,
  type BrowserContextOptions,
} from '@playwright/test';

// The only external requests the app may make in tests, each answered with a stub.
const emptyList = { contentType: 'application/json', body: '{"count":0,"results":[]}' };
const stubs: { url: string | RegExp; response: { contentType?: string; body: string } }[] = [
  { url: 'https://www.dnd5eapi.co/api/2024/monsters', response: emptyList },
  { url: 'https://www.dnd5eapi.co/api/2024/spells', response: emptyList },
];

const findStub = (url: string) =>
  stubs.find((stub) => (typeof stub.url === 'string' ? stub.url === url : stub.url.test(url)));

type Guard = { unexpectedOrigins: Set<string>; violations: string[] };

// Every request to an origin other than the app's own is stubbed or aborted,
// and noted in the returned set. Every Content Security Policy violation the
// page reports is noted too.
async function guardExternalRequests(
  context: BrowserContext,
  baseURL: string | undefined,
): Promise<Guard> {
  const appOrigin = new URL(baseURL as string).origin;
  const unexpectedOrigins = new Set<string>();
  const violations: string[] = [];

  await context.exposeBinding('reportCspViolation', (_, violation: string) => {
    violations.push(violation);
  });
  await context.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const report = (window as unknown as { reportCspViolation: (v: string) => void })
        .reportCspViolation;
      report(`${event.effectiveDirective} blocked ${event.blockedURI} (${event.sourceFile})`);
    });
  });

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

  return { unexpectedOrigins, violations };
}

function expectNoUnexpectedOrigins({ unexpectedOrigins, violations }: Guard) {
  expect([...unexpectedOrigins], 'requests reached unexpected external origins').toEqual([]);
  expect(violations, 'the Content Security Policy was violated').toEqual([]);
}

export type NewContext = (options?: BrowserContextOptions) => Promise<BrowserContext>;

// An aborted request fails the test, naming its origin. newContext opens
// another guarded browser context, such as a Player's beside the Dungeon Master's.
export const test = base.extend<{ newContext: NewContext }>({
  context: async ({ context, baseURL }, use) => {
    const guard = await guardExternalRequests(context, baseURL);
    await use(context);
    expectNoUnexpectedOrigins(guard);
  },
  newContext: async ({ browser, baseURL }, use) => {
    const opened: { context: BrowserContext; guard: Guard }[] = [];
    await use(async (options = {}) => {
      const context = await browser.newContext({ baseURL, ...options });
      opened.push({ context, guard: await guardExternalRequests(context, baseURL) });
      return context;
    });
    for (const { context, guard } of opened) {
      await context.close();
      expectNoUnexpectedOrigins(guard);
    }
  },
});

export { expect };
