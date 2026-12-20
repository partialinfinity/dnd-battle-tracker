# Can a third party get a link, a key or script into the Hosted app?

Research for [#241](https://github.com/partialinfinity/dnd-battle-tracker/issues/241), part of the security audit map [#236](https://github.com/partialinfinity/dnd-battle-tracker/issues/236). Attackers (d), a third party with no link, and (h), hostile dnd5eapi responses.

Everything here was read from this repo's code at `origin/main` (`ce4df0b`) and from official docs. Behaviour was checked only locally, with `wrangler dev`, unit tests and the e2e suite. Nothing was sent to production, a PR preview, Cloudflare or dnd5eapi.

## Summary

No serious finding. Nothing found lets a third party read a Battle, act as the Dungeon Master or a Controller, or run script on someone's device. Nothing in this area needs a private advisory.

| # | Finding | Severity | Possible today? |
| --- | --- | --- | --- |
| 1 | No security headers: no CSP, frame protection, `nosniff` or `Referrer-Policy` | Moderate (hardening) | No injection point found, so there's nothing to exploit yet. But one bug would hand over everything in `localStorage` |
| 2 | `src/domain/dice.ts` evaluates dice totals with `eval`, which rules out a strict CSP | Low | Not injectable: the input is checked to be digits, `+`, `-` and `d` first |
| 3a | The service worker stores a Player's whole share link, Battle Key included, as a Cache Storage key | Low | Yes (checked in Chromium). The Battle Key stays at rest on the Player's own device, after history is cleared |
| 3b | Battle ID and proof in Workers Logs and traces | None for (d) | The Battle ID is in each relay URL, which is traced. The proof isn't traced, and invocation logs stay off |
| 4 | Hostile dnd5eapi responses: no markup injection, but no type checks either | Low | Script injection: no. Bad values that are cached and can crash a view: yes, if dnd5eapi turns hostile |
| 5 | Service worker scope, caching and poisoning | Low | No poisoning by a third party. Caches every URL and error response, forever |
| 6 | Clickjacking | Low | Mostly blocked by browsers' storage partitioning: a framed app doesn't get the Dungeon Master's Battle |
| 7 | Single-page fallback and `/parties/*` | None | Unknown paths serve the app. The relay checks everything before a Durable Object wakes |

## 1. Security headers

### What it sends today

`dist/` has no `_headers` file. Run locally with `wrangler dev`, every static response carries only `content-type` and `cache-control: public, max-age=0, must-revalidate`. It has no `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options` or `Referrer-Policy`.

### Why it matters even with no injection point

Everything that gives someone a role sits in the origin's `localStorage`: the Dungeon Master secret in the autosave (`src/state/SaveManager.ts`), each Player key (`src/sharing/playerIdentity.ts`), and the cached SRD (`src/srd/cache.ts`). One script running in the origin can read all of it, then act as the Dungeon Master or a Controller. So a CSP is defence in depth with a lot riding on it.

I found no injection point to exploit (finding 4 covers SRD text). React renders every string as text, and `src/` has no `dangerouslySetInnerHTML`, `innerHTML` or `eval` of data. React 19 also blocks `javascript:` URLs: a local test rendered `<ExternalLink url="javascript:alert(1)">` and got `href="javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')"`.

### Proposed `public/_headers`

```
/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self' https://www.dnd5eapi.co; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; frame-ancestors 'none'
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Cross-Origin-Opener-Policy: same-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
```

How it was checked, locally only: I put this file in `public/` and ran `npm run build && npm run build:offline`. I added a temporary listener to `test/external-requests.ts` that fails a test on any `securitypolicyviolation` event, then ran the whole e2e suite against `wrangler dev`. The suite covers the Dungeon Master, Players, Control, the service worker, the SRD list fetch and the Offline Download.

- **As written, 34 of 100 tests failed**, all on `script-src eval` from `src/domain/dice.ts` (finding 2). Rolling a creature's initiative or hit points threw, so creatures were never added.
- **With `eval` swapped for a plain sum, 100 of 100 passed** and no violations were reported. Neither change was committed.

What each line does, and what it would break:

| Header | Guards against | Breaks |
| --- | --- | --- |
| `script-src 'self'` | Inline and third-party script | `eval` in `dice.ts` (finding 2). Nothing else: the built `index.html` has no inline script, and the Vite build makes one module script and one stylesheet |
| `style-src 'self'` | Injected `<style>` and `style="…"` markup | Nothing. React sets `style` props through the CSSOM, which CSP allows |
| `font-src 'self'` | | Nothing. The fonts are bundled from `src/assets/fonts` |
| `connect-src 'self' https://www.dnd5eapi.co` | Sending data to any other host | Nothing. `'self'` covers the relay's `wss:` on the same host ([CSP3 §6.7.2.8](https://www.w3.org/TR/CSP3/#match-url-to-source-expression)); the SRD host is listed |
| `worker-src 'self'` | | Nothing: `/sw.js` is same-origin |
| `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`, `frame-src 'none'` | Plugin, `<base>`, form and frame injection | Nothing: the app uses none of them. Save Battle downloads through a `blob:` link (`src/util/fileSystem.ts`), which CSP doesn't restrict |
| `frame-ancestors 'none'` + `X-Frame-Options: DENY` | Clickjacking (section 6) | Embedding the app in another site's frame. The repo doesn't do this, and its docs and tests don't mention it |
| `X-Content-Type-Options: nosniff` | A response being run as a type other than the one it's labelled with. The single-page fallback answers any path, `*.js` included, with `text/html` and status 200 | Nothing |
| `Referrer-Policy: no-referrer` | The default `strict-origin-when-cross-origin` already sends only the origin to other sites, and the fragment is never sent ([Referrer Policy §8.4](https://www.w3.org/TR/referrer-policy/#strip-url)). This also removes the origin, the Battle ID in the query and the path | Nothing. The relay checks `Origin`, not `Referer` (`worker/index.ts` `sameHost`), and external links already use `rel="noopener noreferrer"` |
| `Cross-Origin-Opener-Policy: same-origin` | A page that opened the app keeping a handle on its window | Nothing: links out already use `noopener` |
| `Permissions-Policy` | | Nothing: the app uses none of these. Optional |

Not proposed:

- `upgrade-insecure-requests` would break `http://localhost` under `wrangler dev` for nothing. `*.workers.dev` is HTTPS-only, because the whole `.dev` TLD is on the HSTS preload list.
- `Strict-Transport-Security` adds nothing on `workers.dev`. `docs/self-hosting.md` could recommend it for a custom domain.
- `require-trusted-types-for 'script'` is worth a later look once the CSP is in.

Notes on how Cloudflare applies `_headers` ([Workers static assets: headers](https://developers.cloudflare.com/workers/static-assets/headers/)):

- It must sit in the assets directory, so in `public/`, which Vite copies to `dist/`. It's limited to 100 rules and 2,000 characters a line.
- "Custom headers defined in the `_headers` file are not applied to responses generated by your Worker code". Locally, the relay's own 400, 403 and 426 plain-text responses had none of the headers. They carry no markup, so that's acceptable. The Worker could set `nosniff` on them for consistency.
- Locally, the rules did apply to the single-page fallback, to `/index.html`'s 307 redirect, and to assets the Worker returned through `env.ASSETS.fetch` (`/parties/`, which falls through to the app). The docs don't say either way about the `ASSETS` binding, so check this on a PR preview's response headers (a plain `GET`, not an attack) after the change.
- The Offline Download opens from `file:`, so it gets no headers. Its one file has inline script by design, and that's unaffected.
- When the service worker serves a cached page offline, the cached response keeps the headers it was stored with.

## 2. `eval` in dice rolls

`src/domain/dice.ts` does `const calculate = eval` and evaluates a string such as `(3+5)+2`. Before that, `validateSyntax` lets through only `^(\d|[+-][d\d]|d\d)+$`, so the string can only hold digits, `+`, `-` and the parentheses `calculateResult` adds. It isn't injectable today, even with a crafted battle file or hostile SRD `hit_points_roll`, since those go through the same check.

Two reasons to remove it anyway:

- A strict CSP needs `'unsafe-eval'` while it's there, and that would bring back the risk the CSP is meant to close.
- It has a correctness bug. An indirect `eval` runs in sloppy mode, so a number with a leading zero is read as octal. Run in Node, `eval('010+1')` gives `9`, not `11`. The check lets `010` through.

Fix: add up the terms directly. They're already parsed into `DiceTerm`s. A ten-line sum passed all 79 tests in `src/domain/dice.test.ts` and the whole e2e suite under the CSP above.

## 3. Where the Battle Key and the proof appear

| Where | Battle Key | Proof | Battle ID |
| --- | --- | --- | --- |
| Request to the server | Never: it's in the fragment (`src/sharing/shareLink.ts`) | In `Sec-WebSocket-Protocol` when the Dungeon Master connects (`dungeonMasterClient.ts`) | Page query `?battle=` and relay path `/parties/battles/<id>` |
| `Referer` | Never: fragments are stripped | No | Not sent cross-origin today: the default policy sends only the origin |
| Browser history | Yes, the whole link, for anyone who opened it | No | Yes |
| Clipboard | Copy link copies the whole link (by design, ADR 0003) | No | Yes |
| Autosave and battle files | No. The Dungeon Master secret, which derives it, is saved (`SaveManager.ts`). That's attacker (c), covered by the crafted-saves research | The secret it derives from | Yes |
| Service worker cache | **Yes, for a Player whose browser already has the service worker** (below) | No | Yes |
| Workers Logs and traces | No | Not traced, and invocation logs stay off (below) | Yes, in relay URLs |

### The service worker keeps the share link's fragment

`public/sw.js` answers every same-origin request by fetching it, then calling `cache.put(event.request, …)`. A navigation's `event.request.url` keeps the fragment ([Fetch: Request `url` getter](https://fetch.spec.whatwg.org/#dom-request-url) serializes it without excluding the fragment). The Cache API stores the request as given, and ignores the fragment only when matching. Run locally in Chromium (Playwright against `wrangler dev`): open `/`, wait for the service worker, reload, then open `/?battle=<id>#key=<key>`. `caches.keys()` then lists:

```
dndbattletracker-v2 http://127.0.0.1:3011/?battle=0000…0000#key=AAAA…AAAA
```

So each share link a returning Player opens is kept in Cache Storage, Battle Key and all, with nothing to remove it until `cacheName` changes. It's the Player's own device, and the browser history already holds the same link. But clearing history doesn't clear it: only clearing site data does. Someone who later gets at that browser profile can read Battles the Player has left. Firefox and WebKit weren't installed locally, so they weren't checked.

Fix: cache navigations under one app-shell key, `cache.put('/', …)`, or under the URL with its search and hash removed. This also keeps the cache from growing with every link and mistyped path (section 5).

### Workers Logs and traces

- Page loads don't invoke the Worker. `run_worker_first` is `["/parties/*"]`, and "Requests served directly by Workers Static Assets do not invoke your Worker and do not generate Worker logs" ([Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/)). Locally, the traces `wrangler dev` captured (its local observability API) held only `/parties/…` URLs, never `/?battle=…`.
- Relay connections are traced. The fetch handler span records `url.full`, the method, `user_agent.original` and only the `accept`, `accept-encoding` and `accept-language` headers ([Spans and attributes](https://developers.cloudflare.com/workers/observability/traces/spans-and-attributes/)). Locally, a Dungeon Master connection that showed a valid proof left `url.full` = `/parties/battles/<Battle ID>?_pk=<connection id>` and no trace of the proof in spans or console logs. So `redact_query_string: false` only exposes PartySocket's random `_pk`.
- Invocation logs would record request headers, `Sec-WebSocket-Protocol` included, without redacting them. They stay off (`wrangler.jsonc`, #109). As ADR 0003 says, a logged proof would let its holder publish but not read or forge a Battle.
- A Battle ID in a log is visible only to whoever can read the Cloudflare account, which ADR 0004 puts out of scope. On its own it lets someone connect as a Player and see ciphertext sizes, or use up the connection cap. That belongs to the floods research (`research/relay-floods`), not to (d).

Nothing to change here beyond #109's open idea of moving the proof out of the header.

## 4. Hostile or malformed dnd5eapi responses

`src/srd/dnd5eapi.ts` fetches over HTTPS with a 10-second timeout, rejects a non-OK status, and checks a few fields: `results` is an array, a monster has an `index`, a spell's `description` is a string, and `usage` numbers are integers. Rendering is safe. `src/display/markdown.ts` turns SRD Markdown into plain data, and `SrdText.tsx` renders it as React text. In a local test against an `msw`-mocked dnd5eapi, a spell whose name, description, table cells and casting time held `<img onerror>`, `<script>`, `<svg onload>` and `<b>` rendered no elements at all, only the literal text. **No markup or script injection.**

Gaps, from the same local test, all needing dnd5eapi itself to turn hostile:

- **Types aren't checked.** `name`, a legendary action's `name`, a spell's `name` and `armor_class[0].value` pass through as whatever JSON they hold. A monster with `name: {…}` came back from `getMonster` with an object `name`. React throws on an object rendered as a child, so the view falls to the `ErrorBoundary`.
- **The bad value sticks.** `src/srd/cache.ts` saved it in `localStorage` (`srd:v7:monster:<id>`). It's used first on the next load and replaced only after a good fetch in the background.
- **Prototype keys.** `index: "__proto__"` made `initiativeModifier` come back as `{}`, because `initiativeBonuses[index]` reads `Object.prototype`.
- **It can spread.** ADR 0006 copies names, levels, uses and the Reaction flag into the Battle when a creature is created. A bad value can therefore reach saves and Players. How Players handle a malformed Battle is attacker (b), in the hostile-shared-battle research.

Fix: check each field's type at the dnd5eapi boundary, as `text()` already does for some spell fields. Drop or default any field of the wrong type, and look up `initiativeBonuses` with `Object.hasOwn`. A size cap on the response is optional.

## 5. The service worker

`public/sw.js`, registered as `./sw.js` from `src/index.tsx`:

- **Scope.** It's `/` when registered from `/`. Registering from a deeper path (`/foo/bar`) asks for `/foo/sw.js`, which the single-page fallback answers with `text/html`. The browser refuses a service worker that isn't JavaScript, so that registration fails harmlessly. No response sets `Service-Worker-Allowed`.
- **What it caches.** On install: `/`, `/favicon.png`, and the scripts, styles and fonts that `/` refers to. After that, every same-origin request, network first, under its full URL. Entries are never removed, and error responses are stored too.
- **Cross-origin requests** check Cache Storage first, but the service worker never stores a cross-origin response, so SRD requests always go to the network. `src/srd/cache.ts` keeps the SRD in `localStorage`.
- **Can a poisoned or stale response stick?** Not by a third party. Poisoning needs an attacker-controlled same-origin response. The only same-origin responses are the build's files, the app shell from the fallback, and the relay's fixed plain-text refusals. A third party can make a victim's browser cache a URL (such as a 426 for `/parties/battles/x`) by linking to it, but that response is harmless and only ever served offline. Online it's network first, so a stale copy is used only offline. `sw.js` is served with `max-age=0, must-revalidate`, so a fixed deploy replaces a bad one on the next online visit.
- **Small issues.** `fetch(event.request.url)` re-requests by URL alone, so a non-GET request would turn into a GET. The app sends none today. Then `cache.put` stores each distinct URL forever (see section 3).

Fix: together with section 3, cache only `GET` responses that are `ok`, store navigations under `/`, and pass `event.request` to `fetch`.

## 6. Clickjacking

With no `frame-ancestors` or `X-Frame-Options`, any site can frame the Hosted app. The attack in the ticket is to trick a Dungeon Master into clicking Grant Control or Stop Sharing. It needs the framed app to hold the Dungeon Master's Battle, and current browsers give a third-party frame its own partitioned storage: Chrome since 115, Firefox's Total Cookie Protection and Safari ([MDN: State partitioning](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/State_Partitioning)). So the framed app starts with an empty Battle and no secret, and a framed Player link has no Player key. What's left is older browsers, or browsers where an enterprise policy turns partitioning off. Severity: low. `frame-ancestors 'none'` and `X-Frame-Options: DENY` (finding 1) close it at no cost.

## 7. The single-page fallback and `/parties/*`

Checked locally against `wrangler dev` with plain HTTP requests:

| Request | Answer |
| --- | --- |
| `/`, `/?battle=…`, `/nope`, `/nope.js`, `/assets/nope.js`, `/.env`, `/wrangler.jsonc`, `/_headers` | 200, the app shell (`text/html`). `dist/` holds only the build: no source maps, and nothing private to leak |
| `/index.html` | 307 to `/` |
| `/parties`, `/parties/`, `/PARTIES/battles/<id>` | 200, the app shell: PartyServer needs a party and a room, and the prefix is case-sensitive |
| `/parties/other/x` | 400 `Invalid request` (PartyServer, unknown party). Logs a `console.error` |
| `/parties/battles/<anything>`, not a WebSocket | 426 from `onBeforeRequest`, before any Durable Object is reached (`partyserver` `routePartykitRequest`) |
| WebSocket with a foreign or missing `Origin` | 403 `Wrong origin`. Covered by `worker/relay.test.ts` |
| WebSocket claiming `x-battle-role` itself | The Worker always overwrites it. Covered by `worker/relay.test.ts` ("claims the role without a proof") |

The relay checks the Battle ID's shape, the `Origin`, the rate limit and the proof before a Durable Object wakes (`worker/index.ts` `beforeConnect`), and the 400 and 426 answers come before that. Nothing serves anything unexpected. The single-page fallback answers `*.js` paths with HTML, which is the reason for `nosniff` in finding 1.

## Suggested follow-ups

1. Add `public/_headers` with the set above, and replace `eval` in `dice.ts` with a sum. Do both in one PR, since the CSP fails without the second. Update `docs/self-hosting.md` and "How it ships" in `docs/architecture.md`, and add a test that the built `dist/` has `_headers`.
2. In `sw.js`, cache navigations under `/`, and only `ok` `GET` responses.
3. Check types at the dnd5eapi boundary (`src/srd/dnd5eapi.ts`).
4. Optional: `nosniff` on the relay's own text responses in `worker/index.ts`.
