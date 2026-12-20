# What a Free plan Worker on workers.dev can do against floods from many addresses

Research for [#256](https://github.com/partialinfinity/dnd-battle-tracker/issues/256), on the map [#236](https://github.com/partialinfinity/dnd-battle-tracker/issues/236). Every fact below is from Cloudflare's own documentation or pricing pages, read on 2026-12-20. Nothing was sent to the deployed app or any preview. This file records platform facts only. Choosing a defence is [#257](https://github.com/partialinfinity/dnd-battle-tracker/issues/257).

Where Cloudflare's pages don't say something, this file says so and marks any inference as one.

## 1. Free plan limits a relay hits

| Limit | Free | Source |
| --- | --- | --- |
| Worker requests | 100,000 a day, "resetting at midnight UTC" | [Workers limits][limits] |
| Requests a second | "There is no general limit on requests per second." | [Workers limits][limits] |
| CPU time | 10 ms per HTTP request | [Workers limits][limits] |
| Subrequests | 50 per invocation | [Workers limits][limits] |
| Durable Object requests | 100,000 a day | [DO pricing][do-pricing] |
| Durable Object duration | 13,000 GB-s a day | [DO pricing][do-pricing] |
| Durable Object storage backend | "Only Durable Objects with SQLite storage backend are available." | [DO limits][do-limits] |
| SQLite storage | 5 million rows read, 100,000 rows written a day, 5 GB stored | [DO pricing][do-pricing] |
| One Durable Object's throughput | soft limit of 1,000 requests a second (any plan) | [DO limits][do-limits] |

What counts as a Durable Object request: HTTP requests, RPC sessions, WebSocket messages and alarm invocations. Opening a WebSocket counts as one request. Incoming WebSocket messages are counted at 20:1 ("a 20:1 ratio is applied to incoming WebSocket messages"). Outgoing messages aren't counted. ([DO pricing][do-pricing])

Duration is wall-clock time at the full 128 MB of each active object. An object that is idle and can hibernate isn't billed for duration. A WebSocket accepted with plain `accept()`, not the Hibernation API, keeps the object billed for the whole connection. ([DO pricing][do-pricing]) The relay sets `hibernate: true` (`worker/index.ts`).

What happens when a limit runs out:

- **Worker requests.** "When a Worker exceeds this limit, Cloudflare returns Error 1027." A route can be set to fail open (the Worker is skipped, "as if no Worker is configured") or fail closed (the 1027 page). ([Workers limits][limits]) A `workers.dev` hostname has no zone route to toggle, and the page doesn't say what it does. Inference: on `workers.dev` there is no origin behind the Worker, so failing open would serve nothing either; the relay is unreachable until the reset.
- **Account or Worker?** The limit is stated per account: "Accounts on the Workers Free plan have a daily request limit of 100,000 requests." The page doesn't say "all Workers" in so many words, but there is no per-Worker figure. So one Worker's flood uses up the allowance of every Worker on the account. Workflows executions share the same daily count. ([Workers limits][limits])
- **Durable Objects.** "further operations on your Durable Objects may fail with an error." Daily free limits "reset at 00:00 UTC". ([DO pricing][do-pricing])
- **Static assets.** "Requests to static assets are free and unlimited." Only requests that reach a Worker count. ([Workers pricing][pricing]) So the app's pages keep loading after the limit; the relay is what stops.

## 2. The Rate Limiting binding (`ratelimits`)

From the [Rate Limiting binding page][rl-binding] (page dated 2026-11-12) and the [GA changelog][rl-ga] (2025-09-19):

- **Free plan:** neither page says which plans have it, and neither lists a price. Not confirmed from a primary source. (This repo's `wrangler.jsonc` already declares a `ratelimits` binding, and the GA post calls it "recommended for all production workloads".)
- **Periods:** `period` "must be either 10 or 60" seconds; `limit` is a count. Needs Wrangler 4.36.0 or later.
- **Accuracy:** "an approximate limit". "Counts are eventually consistent." Each check uses "a locally cached count" and doesn't wait for counts to sync, so requests can get past the limit before the counts catch up.
- **Per location:** yes. Limits "are local to the Cloudflare location that your Worker runs in". Other locations keep their own counts, and they don't add up to one worldwide limit. Traffic arriving at many locations gets each location's full limit.
- **Keys:** Cloudflare advises against keying on addresses: "It is not recommended to use IP addresses or locations", since many users can share one. It suggests stable identifiers such as API keys, URL paths, user or tenant IDs.
- **Does a refused request count as a Worker request?** Not stated on the binding page. The pricing page says "Only requests that hit a Worker will count against your limits and your bill." ([Workers pricing][pricing]) The binding runs inside the Worker, so inference: every request it refuses has already been counted against the 100,000 a day. It does save the Durable Object request (and its duration) that would have followed.

## 3. Before the Worker runs

| Feature | Free plan | Needs a zone (custom domain) | Source |
| --- | --- | --- | --- |
| DDoS protection (layers 3 to 7, including HTTP DDoS managed ruleset) | Yes, "unmetered", automatic, "Available on all plans" | Not stated | [DDoS][ddos] |
| WAF custom rules | 5 rules, all actions except Log (Block and Managed Challenge included) | Yes: rules "filter requests to a zone" | [Custom rules][custom-rules] |
| WAF rate limiting rules | 1 rule, counted by IP only, 10 s period, 10 s mitigation timeout, expression fields Path and Verified Bot | Yes: created "for a zone" | [Rate limiting rules][rl-rules] |
| Browser Integrity Check | On for every `workers.dev` request, can't be turned off there | No | [workers.dev][workers-dev] |
| Cloudflare Access | Can require login on `workers.dev`, preview and version URLs | No | [workers.dev][workers-dev] |

Order: security phases run "in a fixed sequence": DDoS L7, then custom rules, then rate limiting, then managed rules, then Super Bot Fight Mode ([Interoperability][interop]). The page doesn't place Workers in that list. Inference: they run before the Worker, since a blocked request never reaches it, but no page read says so outright.

`workers.dev`:

- "Your `workers.dev` subdomain is treated as a Free website", "intended for personal or hobby projects that aren't business-critical". Cloudflare recommends a route or custom domain for production. ([Routing][routing], [workers.dev][workers-dev])
- No page read says whether WAF custom or rate limiting rules can apply to `workers.dev`. Both are configured per zone, and `workers.dev` isn't a zone in the account. Inference: they can't be applied there. Only the automatic DDoS protection and the fixed Browser Integrity Check (which only filters some library User-Agents, error 1010) act before the Worker.
- A custom domain needs "an active Cloudflare zone" that you own ([Custom domains][custom-domains]). A Free zone plan costs $0 a month ([Plans][plans]); the domain costs its registration fee, which Cloudflare Registrar sells "at cost" ([Registrar][registrar]). Pro is $20 a month billed yearly or $25 monthly ([Plans][plans]).
- `workers_dev = false` turns off the `workers.dev` route, but "does not disable Version URLs, Preview URLs, or Deployment URLs." ([workers.dev][workers-dev])

## 4. Workers Paid

From [Workers pricing][pricing] and [DO pricing][do-pricing]:

| Item | Included each month | Overage |
| --- | --- | --- |
| Plan | $5 a month minimum per account | |
| Worker requests | 10 million | $0.30 a million |
| Worker CPU time | 30 million ms | $0.02 a million ms |
| Durable Object requests | 1 million | $0.15 a million |
| Durable Object duration | 400,000 GB-s | $12.50 a million GB-s |
| SQLite rows read / written | 25 billion / 50 million | $0.001 / $1.00 a million |
| SQLite stored | 5 GB-month | $0.20 a GB-month |

Paid has no daily request limit ("No limit"), so a flood is billed rather than cut off ([Workers limits][limits]). No page read mentions a spending cap.

### Worked example

A generic flood of N requests a second, each one a Worker request that reaches a Durable Object (a WebSocket upgrade is one of each). Over one hour that is 3,600 × N of each.

- **Free:** the day's 100,000 Worker requests are gone after 100,000 ÷ N seconds. At N = 100, that is about 17 minutes; the relay then answers 1027 until 00:00 UTC, for every Worker on the account.
- **Paid, N = 100 for an hour:** 360,000 Worker requests and 360,000 Durable Object requests. That fits inside the month's included 10 million and 1 million: $0 beyond the $5.
- **Paid, N = 1,000 for 24 hours:** 86.4 million of each. Past the included amounts, Worker requests cost about (86.4 − 10) × $0.30 ≈ $22.90 and Durable Object requests (86.4 − 1) × $0.15 ≈ $12.80, about $36 for the day. CPU adds $0.02 for each extra million ms used (at 1 ms a request, about $1.13). Duration adds $12.50 per extra million GB-s, and depends on how long objects stay active without hibernating: one object active for an hour is 0.125 GB × 3,600 s = 450 GB-s.

Formula, for traffic past the included amounts: requests × ($0.30 + $0.15) per million, plus CPU and duration.

## 5. Turnstile and challenges in front of a WebSocket upgrade

- **Turnstile** is free: up to 20 widgets and 10 hostnames per widget, "Unlimited challenges" ([Turnstile plans][ts-plans]). It "can be embedded into any website without sending traffic through Cloudflare" ([Turnstile][turnstile]), so it works without a custom domain. Modes: Managed (a checkbox only when risk warrants it), Non-interactive, and Invisible.
- **Validation** is the server's job: "The client-side widget alone does not protect your forms." The Worker posts the token to `https://challenges.cloudflare.com/turnstile/v0/siteverify`. A token "is valid for 300 seconds", is "intended for single use", and is at most 2048 characters. ([Server-side validation][ts-siteverify]) The pages don't mention WebSockets. Inference: the client would get a token on the page, then send it with the upgrade (for example in the URL), and the Worker would check it before handing the connection to the Durable Object. The siteverify call is a subrequest, and the upgrade is still a Worker request either way.
- **Challenge pages** (a WAF rule's Managed Challenge) need a zone, and "This mechanism fails when the browser expects a non-HTML response, such as an AJAX or XHR (fetch) request." ([Challenge pages][challenge-pages]) WebSockets aren't mentioned; inference: an upgrade expects no HTML either, so a challenge page can't sit in front of it directly.
- **Pre-clearance** issues a `cf_clearance` cookie after a Turnstile check, which then passes WAF challenges on the zone. It needs "the hostname of the Turnstile widget [to match] the zone with the WAF rules" ([Pre-clearance][ts-preclear]), so it needs a custom domain, not `workers.dev`. It is on Free and Enterprise ([Turnstile plans][ts-plans]).
- **Fit for a link a Player just opens:** Managed or Invisible mode usually asks nothing of the visitor, and shows a checkbox only when Cloudflare judges the visitor risky ([Turnstile][turnstile]). That is a claim about typical visitors, not a guarantee; the pages give no rate of how often a checkbox is shown.

## Not confirmed from a primary source

- Whether the Rate Limiting binding is on the Free plan, and its price.
- Whether WAF custom rules or rate limiting rules can apply to `workers.dev` (inferred no: they are per zone).
- What a `workers.dev` Worker does at the daily limit, since fail open/closed is set per route.
- Where Workers run in the security phase order (inferred after them).
- Whether a Worker's request to a Durable Object is billed as both a Worker request and a Durable Object request (the pages list them separately; the example above assumes each inbound request is one of each).
- How Turnstile and challenges behave with WebSocket upgrades: no page mentions WebSockets.

[limits]: https://developers.cloudflare.com/workers/platform/limits/
[pricing]: https://developers.cloudflare.com/workers/platform/pricing/
[do-pricing]: https://developers.cloudflare.com/durable-objects/platform/pricing/
[do-limits]: https://developers.cloudflare.com/durable-objects/platform/limits/
[rl-binding]: https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
[rl-ga]: https://developers.cloudflare.com/changelog/post/2025-09-19-ratelimit-workers-ga/
[ddos]: https://developers.cloudflare.com/ddos-protection/
[custom-rules]: https://developers.cloudflare.com/waf/custom-rules/
[rl-rules]: https://developers.cloudflare.com/waf/rate-limiting-rules/
[interop]: https://developers.cloudflare.com/waf/feature-interoperability/
[workers-dev]: https://developers.cloudflare.com/workers/configuration/routing/workers-dev/
[routing]: https://developers.cloudflare.com/workers/configuration/routing/
[custom-domains]: https://developers.cloudflare.com/workers/configuration/routing/custom-domains/
[plans]: https://www.cloudflare.com/plans/network-cdn.md
[registrar]: https://developers.cloudflare.com/registrar/
[turnstile]: https://developers.cloudflare.com/turnstile/
[ts-plans]: https://developers.cloudflare.com/turnstile/plans/
[ts-siteverify]: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
[ts-preclear]: https://developers.cloudflare.com/turnstile/concepts/pre-clearance-support/
[challenge-pages]: https://developers.cloudflare.com/cloudflare-challenges/challenge-types/challenge-pages/
