import { notServed, pageAssets, waitUntilServed } from './wait-for-deploy';

const page = (build: string) => `<link rel="manifest" href="app.webmanifest" />
  <script type="module" crossorigin src="/assets/index-${build}.js"></script>
  <link rel="stylesheet" crossorigin href="/assets/index-${build}.css">`;
const assets = pageAssets(page('new'));

const answer = (body: string, type: string, status = 200) =>
  new Response(body, { status, headers: { 'content-type': type } });

/** A site that answers each path given, and any other with the app's page. */
function site(html: string, files: Record<string, Response> = {}) {
  return async (url: unknown) =>
    files[new URL(String(url)).pathname] ?? answer(html, 'text/html; charset=utf-8');
}

const script = () => answer('', 'text/javascript');
const stylesheet = () => answer('', 'text/css');

describe('pageAssets', () => {
  it("is the page's scripts and stylesheets, without its other files", () => {
    expect(assets).toEqual(['/assets/index-new.js', '/assets/index-new.css']);
  });
});

describe('notServed', () => {
  const check = (get: ReturnType<typeof site>) =>
    notServed('https://app.example', assets, get as typeof fetch);

  it('is nothing once the page and its assets are the build', async () => {
    const files = { '/assets/index-new.js': script(), '/assets/index-new.css': stylesheet() };
    expect(await check(site(page('new'), files))).toBeUndefined();
  });

  it('says when the page is still the build before', async () => {
    expect(await check(site(page('old')))).toBe('the page is from another build');
  });

  it("says when an asset is missing, though the app's page answers for it", async () => {
    const files = { '/assets/index-new.js': script() };
    expect(await check(site(page('new'), files))).toBe("/assets/index-new.css isn't there yet");
  });

  it('says when the page answers an error', async () => {
    expect(await check(async () => answer('', 'text/plain', 503))).toBe('the page answers 503');
  });

  it('says when the request fails', async () => {
    const fails = async () => {
      throw new Error('no network');
    };
    expect(await check(fails)).toContain('no network');
  });
});

describe('waitUntilServed', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('counts again from the start when a check fails in between', async () => {
    const check = vi
      .fn<() => Promise<string | undefined>>()
      .mockResolvedValue(undefined)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce('old');
    await waitUntilServed(check, { interval: 0, inARow: 3 });
    expect(check).toHaveBeenCalledTimes(5);
  });

  it('gives up at the time limit, with the last problem', async () => {
    await expect(
      waitUntilServed(async () => 'the page is from another build', { limit: 20, interval: 1 }),
    ).rejects.toThrow('the page is from another build');
  });
});
