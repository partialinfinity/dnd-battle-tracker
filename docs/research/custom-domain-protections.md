# Which Cloudflare protections could break the app, Sharing or the smoke tests?

Research for [#287](https://github.com/partialinfinity/dnd-battle-tracker/issues/287), on the map [#285](https://github.com/partialinfinity/dnd-battle-tracker/issues/285). Docs and this repo's code (`origin/main`, `9e0b058`) were read on 2026-12-22. Nothing was changed in Cloudflare or the repository settings.

**Documented** means a linked source says it. **Observed** means I saw it in one page load. **Inferred** means it follows from the two but no source says it.

## Summary

| Feature | Free plan | Risk | What keeps things working |
| --- | --- | --- | --- |
| JavaScript detections (comes with Bot Fight Mode) | Can't be disabled while Bot Fight Mode is on | **Happening now:** CSP violation on the custom domain; the smoke test would fail there | `no-transform`, or Bot Fight Mode off |
| Web Analytics beacon | On by default for Free zones | **Happening now:** the same | Turn it off, or `no-transform` |
| Bot Fight Mode challenges | Off unless turned on; no WAF rule skips it | Smoke test from a GitHub runner likely challenged (unverified) | Turn it off, or Pro's Super Bot Fight Mode with a Skip rule |
| WAF challenges (custom rules, Under Attack mode) | 5 custom rules | App replaced by a challenge page; relay connects fail | Don't challenge `/parties/*`; Skip rule for CI |
| Email Obfuscation | On by default | None today: the page holds no email address | `no-transform` |
| Rocket Loader | Available | Needs a CSP change; could stop the app starting | Leave off |
| Client-side security (script monitoring) | Opt-in | Report-only violations would fail the smoke test | Leave off |
| Speed Brain | On by default | None found | |
| Caching rules, Browser Cache TTL | Available | Stale entry page; no Battle Key can be stored | No Cache Rules; Respect Existing Headers |

## 1. What the custom domain serves today (observed)

One load each in headless Chromium, service workers blocked, from a US residential connection (not a GitHub runner):

| | `battletracker.partialinfinity.com` | `dnd-battle-tracker.partial.workers.dev` |
| --- | --- | --- |
| Status | 200, no `cf-mitigated` | 200, no `cf-mitigated` |
| Web Analytics beacon in the HTML | Yes, from `static.cloudflareinsights.com` | No |
| JavaScript detections script in the HTML | Yes, inline, loading `/cdn-cgi/challenge-platform/scripts/jsd/main.js` | No |
| CSP violations | `script-src-elem` blocked `inline` and the beacon | None |
| `Speculation-Rules` header | No | No |

So zone features do rewrite this Worker's static asset responses. The app still loads, because `script-src 'self'` ([`public/_headers`](../../public/_headers)) blocks both scripts.

**The smoke test would fail there (inferred, not run).** `test/smoke.spec.ts` imports its `test` from `test/external-requests.ts`, which fails a test on any `securitypolicyviolation` event. Deploys pass today because `deploy.yml` smoke tests `workers.dev`.

The JavaScript detections script suggests Bot Fight Mode (or the detections setting) is on for the zone. I couldn't see the dashboard.

## 2. Features that inject or rewrite

### JavaScript detections

- Injected into HTML responses. "For Bot Fight Mode customers, JavaScript Detections is automatically enabled and cannot be disabled." ([JavaScript detections][jsd])
- Cloudflare asks a CSP to allow `script-src 'self'` and `/cdn-cgi/challenge-platform/`, and will add a nonce to its scripts if the CSP has one; it discourages `'unsafe-inline'` ([JavaScript detections][jsd]).
- Observed: the injected bootstrap is **inline** and carries a per-request value, so `'self'` isn't enough. Inferred: a static `_headers` file can't give a per-request nonce, and a hash can't match a changing script, so this CSP can't admit it without `'unsafe-inline'`.
- "JavaScript Detections injection is disabled when the no-transform directive is present." ([Origin Cache Control][occ])
- Blocked, it does the visitor no harm that I found. The app never gets the detection result.

### Web Analytics

- Automatic injection is the default for proxied sites ([get started][wa]), and was switched on for all Free zones from 2025-10-15, leaving out EU visitors by default ([Cloudflare blog][rum]).
- Its CSP needs `static.cloudflareinsights.com` in `script-src` and `cloudflareinsights.com` in `connect-src` ([Cloudflare and CSPs][csp]).
- With `Cache-Control: public, no-transform` it isn't injected ([get started][wa]).
- Recommendation (mine): keep it blocked. A third-party script on this origin could read `localStorage` (the Dungeon Master secret, Player keys) and a Player's address, `#key` and all.

### Email Obfuscation

On by default; injects `email-decode.min.js`; skipped under `no-transform` ([docs][email]). The served page holds no email address (observed), so it changes nothing today. A `MAINTAINER_NAME` containing an address could change that (inferred).

### Rocket Loader

Defers all JavaScript by rewriting how it loads ([docs][rocket]); with a CSP it needs `ajax.cloudflare.com` in `script-src` ([Cloudflare and CSPs][csp]). Inferred: with this CSP it could leave the module script unrun. Whether it touches `type="module"` scripts isn't stated. Leave it off.

### Client-side security (formerly Page Shield)

Adds a report-only CSP, `script-src 'unsafe-inline' 'unsafe-eval'; connect-src 'none'`, to a sample of responses ([header reference][pageshield]). Inferred: the app's own `/assets/` script and its fetches would each raise a report-only violation, which also fires `securitypolicyviolation`, so the smoke test would fail at random. Turning it on is a dashboard step ([get started][pageshield-start]).

### Others

- **Speed Brain:** on by default on Free; adds a `Speculation-Rules` header, and doesn't prefetch routes that run Workers ([docs][speed]). Not seen on either address.
- **AI Labyrinth:** adds invisible links to the HTML, not script ([docs][labyrinth]). Under this CSP it shouldn't break anything (inferred).
- **Fonts:** Cloudflare Fonts rewrites Google Fonts URLs ([CSPs][csp]); the app bundles its fonts, so nothing to rewrite (inferred).
- Configuration Rules can switch off Rocket Loader, Email Obfuscation, RUM, BIC and others per hostname; Bot Fight Mode isn't in the list ([settings][config-rules]).

### `no-transform` as a guard in the repo

`_headers` overrides what Cloudflare would send ([static assets headers][assets-headers]), so the app could send `Cache-Control: public, max-age=0, must-revalidate, no-transform`. It would hold whatever the dashboard says, for every self-hoster.

The catch: Cloudflare also says compression is disabled under `no-transform` when the origin asset is uncompressed ([Origin Cache Control][occ]). Whether that applies to Workers static assets isn't stated, and I didn't test it. To limit it, set it on `/*` and detach it for `/assets/*` with `! Cache-Control` (twice-applied headers are joined with a comma, so detach rather than override ([static assets headers][assets-headers])). Check `Content-Encoding` on a preview before relying on it. It does nothing against challenges or the report-only header.

## 3. Challenges

### The page, service worker and installed app

- A challenge response is `text/html` with `cf-mitigated: challenge` ([detect a challenge][detect]). Challenge pages fail where the browser expects something other than HTML, such as `fetch` ([challenge pages][challenge-pages]).
- `public/sw.js` is network-first and falls back to the cache only when `fetch` throws. A challenge is a response, not a throw, so **an installed or returning app shows the challenge instead of its cached copy** (inferred from the code). Offline use is unaffected.
- `sw.js` keeps only `ok` responses, so a challenge page isn't cached as the app (inferred, assuming a non-2xx status; the pages read don't name it). A first install, or an update of `sw.js`, that gets challenged fails and is retried later (inferred).
- `sw.js` caches every `ok` same-origin GET, `/cdn-cgi/` included. If injected scripts were ever allowed to run, their per-request URLs would pile up in Cache Storage (inferred). Skipping `/cdn-cgi/` in the worker would avoid it.
- Manifest: `index.html` links it without `crossorigin`. MDN says a manifest that needs credentials must use `crossorigin="use-credentials"`, even on the same origin ([MDN][mdn-manifest]). The HTML spec takes the credentials mode from that attribute ([HTML][html-manifest]). Inferred: some browsers may fetch it without `cf_clearance` and be challenged, which would stop installing.

### The relay

- "The initial HTTP 101 request is subject to WAF managed rules, custom rules, rate limiting rules"; after that the WAF doesn't inspect the connection ([WebSockets][websockets]). So an open session isn't affected, but each reconnect is.
- No page read says what a challenge does to a WebSocket. Inferred: the browser can't render a challenge page from an upgrade, so the connect just fails, and Sharing retries without ever passing.
- A visitor who passed a challenge on the page holds `cf_clearance`, which a browser should send with a same-origin upgrade (inferred). It lasts 30 minutes by default ([Challenge Passage][passage]), shorter than a game session, so a later reconnect could be challenged again.
- The JavaScript detections docs warn against requiring its result on WebSocket endpoints ([docs][jsd]).

So: scope any Block or Challenge rule to leave out `/parties/*`, or use only Block there. The relay already checks Origin, proof and connect rates itself (`worker/index.ts`). Bot Fight Mode can't be scoped ([Bot Fight Mode][bfm]).

## 4. The smoke test from a GitHub-hosted runner

The smoke test is Playwright's headless Chromium plus a few `page.request` GETs.

- Free Bot Fight Mode detects "Simple bots from cloud hosting providers and headless browsers" and issues a challenge, across the whole domain ([Free plan bots][bots-free]). A GitHub runner fits both (inferred). Whether it is actually challenged is **unverified**; my load from a residential connection wasn't.
- GitHub's runner addresses are shared cloud ranges, not dedicated to Actions, and not only Azure; GitHub advises against allowlisting them ([runners][runners]).

| Plan | What can exempt CI |
| --- | --- |
| Free | **Bot Fight Mode can't be skipped** by WAF custom rules or Page Rules ([docs][bfm]). Turn it off. An IP Access Allow rule that matches first stops it ([docs][bfm]; rules take IPs or ASNs, [IP Access rules][ip-access]), but that means a fixed address (self-hosted runner, or GitHub's static-IP larger runners); allowing the cloud ASNs would exempt anyone on them |
| Free | For everything else: one of 5 custom rules ([custom rules][custom-rules]) with a Skip action can skip remaining custom rules, rate limiting, managed rules, Browser Integrity Check, Security Level and more ([Skip options][skip]) |
| Pro, Business | Super Bot Fight Mode runs in the ruleset engine, so a Skip rule exempts CI ([Super Bot Fight Mode][sbfm]) |
| Enterprise | The same, plus Bot Management's finer controls ([Bot Fight Mode][bfm]) |

A Skip rule would match a secret request header, sent with Playwright's `extraHTTPHeaders` ("every request", [docs][pw]) from a GitHub secret. Not checked: that the header rides on service worker requests, and that Free rules can match a custom header. `workers.dev` is no fallback once it is turned off.

Browser Integrity Check is on by default and judges request headers ([docs][bic]); it is always on for `workers.dev`, where the smoke test passes today, so it shouldn't be a problem (inferred).

## 5. Caching

### Stale app

- Static assets are sent `public, max-age=0, must-revalidate` ([static assets headers][assets-headers]); `sw.js` is network-first; `/assets/` names are content-hashed. Observed: the custom domain sends that `Cache-Control`, with `CF-Cache-Status: HIT`.
- **Browser Cache TTL** defaults to 4 hours and replaces an origin `Cache-Control` that is shorter, unless set to Respect Existing Headers ([docs][ttl]). Applied to the entry page, a browser could run an old build for hours. It isn't happening (observed `max-age=0`), though I can't tell whether the zone is set to respect headers or the setting doesn't reach Worker assets. Set Respect Existing Headers either way.
- **Cache Rules:** Workers settings take precedence over Cache Rules for a Worker's own `fetch` ([docs][workers-cache-rules]), and Workers run before the cache ([how the cache works][how-cache]). No page read says whether a "cache everything" rule affects static assets on a custom domain. Add none.

### Share links

- A share link is `?battle=<Battle ID>#key=<Battle Key>` (`src/sharing/shareLink.ts`). The fragment is never sent, so **Cloudflare can't store the Battle Key**.
- The default cache key includes the query string ([cache keys][cache-keys]), so an edge cache could key a copy of the app's page on the Battle ID. Cloudflare sees that ID anyway.
- `sw.js` keeps every navigation under `/`, so no share link is stored on the device.
- The relay answers 101 or 426; neither is a cacheable page (inferred).

## What this suggests for the spec

1. Before the smoke test moves to the custom domain: turn off Web Analytics and Bot Fight Mode for the zone, or send `no-transform` and verify compression.
2. `docs/self-hosting.md` should say what to leave off: Bot Fight Mode (on Free), Web Analytics, Rocket Loader, client-side security, Cache Rules, Browser Cache TTL overrides, and challenges on `/parties/*`.
3. Keep the CSP as it is.
4. If challenges are wanted, give CI a secret-header Skip rule, and expect installed apps and reconnecting Players to meet them.

## Unverified

- Whether a GitHub-hosted runner is challenged by Bot Fight Mode on this zone.
- The zone's plan and dashboard settings; section 1 is all I saw.
- That the smoke test fails on the custom domain (not run there).
- What `no-transform` does to compression of Workers static assets, and whether it stops Rocket Loader and injection on them.
- Whether Cache Rules or Browser Cache TTL apply to a Worker's static assets on a custom domain.
- How challenges behave with WebSocket upgrades, through a service worker, or for a manifest fetch.
- Whether `extraHTTPHeaders` reaches service worker requests, and whether Free custom rules can match a custom header.

[assets-headers]: https://developers.cloudflare.com/workers/static-assets/headers/
[bfm]: https://developers.cloudflare.com/bots/get-started/bot-fight-mode/
[bic]: https://developers.cloudflare.com/waf/tools/browser-integrity-check/
[bots-free]: https://developers.cloudflare.com/bots/plans/free/
[cache-keys]: https://developers.cloudflare.com/cache/how-to/cache-keys/
[challenge-pages]: https://developers.cloudflare.com/cloudflare-challenges/challenge-types/challenge-pages/
[config-rules]: https://developers.cloudflare.com/rules/configuration-rules/settings/
[csp]: https://developers.cloudflare.com/fundamentals/reference/policies-compliances/content-security-policies/
[custom-rules]: https://developers.cloudflare.com/waf/custom-rules/
[detect]: https://developers.cloudflare.com/cloudflare-challenges/challenge-types/challenge-pages/detect-response/
[email]: https://developers.cloudflare.com/waf/tools/scrape-shield/email-address-obfuscation/
[how-cache]: https://developers.cloudflare.com/workers/reference/how-the-cache-works/
[html-manifest]: https://html.spec.whatwg.org/multipage/links.html#link-type-manifest
[ip-access]: https://developers.cloudflare.com/waf/tools/ip-access-rules/
[jsd]: https://developers.cloudflare.com/cloudflare-challenges/challenge-types/javascript-detections/
[labyrinth]: https://developers.cloudflare.com/bots/additional-configurations/ai-labyrinth/
[mdn-manifest]: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest
[occ]: https://developers.cloudflare.com/cache/concepts/cache-control/
[pageshield]: https://developers.cloudflare.com/client-side-security/reference/csp-header/
[pageshield-start]: https://developers.cloudflare.com/client-side-security/get-started/
[passage]: https://developers.cloudflare.com/cloudflare-challenges/challenge-types/challenge-pages/challenge-passage/
[pw]: https://playwright.dev/docs/api/class-testoptions#test-options-extra-http-headers
[rocket]: https://developers.cloudflare.com/speed/optimization/content/rocket-loader/
[rum]: https://blog.cloudflare.com/the-rum-diaries-enabling-web-analytics-by-default
[runners]: https://docs.github.com/en/actions/reference/runners/github-hosted-runners
[sbfm]: https://developers.cloudflare.com/bots/get-started/super-bot-fight-mode/
[skip]: https://developers.cloudflare.com/waf/custom-rules/skip/options/
[speed]: https://developers.cloudflare.com/speed/optimization/content/speed-brain/
[ttl]: https://developers.cloudflare.com/cache/how-to/edge-browser-cache-ttl/
[wa]: https://developers.cloudflare.com/web-analytics/get-started/
[websockets]: https://developers.cloudflare.com/network/websockets/
[workers-cache-rules]: https://developers.cloudflare.com/cache/interaction-cloudflare-products/workers-cache-rules/
