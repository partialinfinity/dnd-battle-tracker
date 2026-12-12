# Sharing relay: cost and abuse protection

Research for [#13](https://github.com/partialinfinity/dnd-battle-tracker/issues/13). Researched 2026-12-12. The design under study is in [ADR 0001](../adr/0001-storage-free-relay-with-secret-derived-battle-id.md): one Durable Object (DO) per Battle ID inside the app's Worker, with hibernatable WebSockets via PartyServer and PartySocket. The Worker serves static assets on a free `workers.dev` address.

Versions checked: PartyServer **0.5.10** and PartySocket **1.3.0**, from `cloudflare/partykit` `main` at commit `f0a2e97`. Cloudflare pages are cited with their `dateModified` metadata.

## Bottom line

- **On Free, the bill cannot spike.** Free has no usage billing. Hitting a limit makes requests fail: Worker error 1027, or 429 on `run_worker_first` routes, and DO operations error. Daily limits reset at 00:00 UTC. The risk on Free is **availability**: about 100,000 junk requests in a day can stop sharing until midnight UTC. Static assets are free and unlimited, so the app itself keeps loading. One exception does not reset daily: storage (see the PartyServer finding below).
- **On Paid, the worst case is unbounded unless you set spending limits.** Cloudflare added account-wide **spending limits and email alerts for Workers and for Durable Objects** (docs dated 2026-11-13), plus account-wide budget alerts. With both limits set, the worst case is roughly *Workers limit + DO limit + $5 subscription + metering lag + storage*. Limits are not exact caps: blocking lags behind usage, **messages on WebSockets that are already open are not blocked**, and stored data is excluded.
- **Real usage is effectively free.** 1,000 battles a month fit inside the Free daily quotas, and on Paid they fit inside the included usage (so $5/month, the minimum). This only holds if **hibernation is switched on**. PartyServer defaults to `hibernate: false`, and without hibernation a 3-hour battle costs about 1,350 GB-s, which allows only about 9 battles a day on Free.
- **New finding that affects the ADR:** since 0.5.4, PartyServer writes a `__ps_name` record to DO storage the first time each DO initialises. The relay is therefore **not storage-free** as shipped. Every Battle ID ever touched, including an attacker's random IDs, leaves a small SQLite database behind that is never cleaned up. That storage is not covered by spending limits, and on Free it counts against a 5 GB total that does not reset.

## 1. Pricing that applies to this design

### Workers (the Worker that serves assets and routes to the DO)

Source: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) (2026-12-08), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) (2026-11-25), [Static assets billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) (2026-11-12).

| | Free | Paid |
|---|---|---|
| Worker requests | 100,000/day | 10M/month included, then $0.30/M |
| CPU | 10 ms per invocation | 30M CPU-ms/month included, then $0.02/M CPU-ms |
| Static asset requests | "free and unlimited" | "free and unlimited" |
| Minimum | $0 | $5/month per account |

- **WebSocket upgrade:** "WebSocket connections made to a Worker are charged as a request", for the initial Upgrade. "WebSocket messages routed through a Worker do not count as requests." So each Player or Dungeon Master connect or reconnect costs **one Worker request**, and messages cost nothing on the Worker side.
- An asset request invokes the Worker only if it does not match an asset or if it matches `run_worker_first`. The relay path (for example `/parties/...`) always invokes the Worker.
- **Free limit hit:** Error 1027. With a route set to fail open, the Worker is bypassed. With fail closed, Cloudflare returns the 1027 page. Under Workers with assets, `run_worker_first` requests get a 429 instead of falling back to assets. The limit resets at 00:00 UTC. There is no charge.

### Durable Objects

Source: [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) (2026-12-11), [DO limits](https://developers.cloudflare.com/durable-objects/platform/limits/) (2026-11-13), [DO lifecycle](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/) (2026-10-30).

| | Free | Paid |
|---|---|---|
| Requests | 100,000/day | 1M/month included, then $0.15/M |
| Duration | 13,000 GB-s/day | 400,000 GB-s/month included, then $12.50/M GB-s |
| SQLite storage | 5M row reads/day, 100k row writes/day, 5 GB total | 25B reads, 50M writes, 5 GB-month included; then $0.001/M reads, $1.00/M writes, $0.20/GB-month |
| Storage backend | **SQLite-backed only** | SQLite. KV-backed only for accounts that already have a KV-backed namespace |

- **What counts as a request:** HTTP requests, RPC sessions, WebSocket messages and alarms. "A request is needed to create a WebSocket connection", so each upgrade is **also one DO request**, on top of the Worker request.
- **WebSocket messages:** outgoing messages and incoming protocol pings are free. Incoming messages are billed at **20:1**: "100 WebSocket incoming messages would be charged as 5 requests". Analytics show the raw count. Auto-responses set with `setWebSocketAutoResponse()` incur no duration.
- **Duration:** wall-clock time while active, billed on 128 MB (0.125 GB) per object whether or not it is used, and shared across concurrent requests. A DO that is "idle and eligible for hibernation [is] not billed for duration, even before the runtime has hibernated" it. With the Hibernation API, the object is billed only while a handler runs. A standard `accept()`ed WebSocket bills for the entire connection. The object loses hibernation eligibility while any `setTimeout`/`setInterval`, unfinished I/O, `waitUntil`, outbound socket, or standard WebSocket API use is pending. Usage rounds **up** to the next billable unit (1M GB-s).
- **Free limit hit:** "further operations on your Durable Objects may fail with an error". Daily limits reset at 00:00 UTC.
- **Free accounts:** the DO class must be declared under `new_sqlite_classes`.
- **Limits:** soft limit of 1,000 requests/s per object. Received WebSocket messages up to 32 MiB. Number of objects is unlimited.

### Spend caps and alerts (Paid)

Source: [Spending limits and alerts](https://developers.cloudflare.com/billing/manage/spend-management/) (2026-11-13), [DO spending limits](https://developers.cloudflare.com/durable-objects/platform/spend-management/) (2026-11-13), [Workers spending limits](https://developers.cloudflare.com/workers/platform/spend-management/) (2026-11-13), [cf CLI](https://developers.cloudflare.com/billing/manage/spend-management/cli/) (2026-11-13).

- **Spending limit, set separately for Workers and for DO.** Both are set per account, in USD per subscription billing period, and count charges after included usage. The Workers limit counts requests and CPU. The DO limit counts requests, duration, SQLite rows and KV operations, and **excludes stored data**. You set them in Dashboard > Billing > Spend Management or with `cf` CLI (`--action usage_block`).
- **At the limit:** new Worker invocations are rejected with error 1103, and static assets that don't run the Worker stay up. New DO stub requests, SQL queries and storage growth are rejected. **Still allowed:** requests already running, **messages on WebSockets that are already open**, and stored data charges.
- **Not a hard cap:** "Usage reporting and blocking take time", and "Metering delays, operations already in progress, and enforcement failures can allow spend to exceed a limit."
- **Email alert** (`--action notification`): fires at 80% and 100% of the threshold without blocking. **Budget alerts** cover account-wide spend. A limit created in the dashboard sends no email until you add `notification_email`.
- The docs don't say whether spending limits need a particular plan. They are only meaningful on Paid, because Free has no charges.

## 2. Worked estimates

Assumptions: a hibernating PartyServer (`static options = { hibernate: true }`), no `setTimeout`/alarms in the DO, and Players that never send. Each wake runs 2 to 10 ms of handler time (a guess, not measured).

### Typical battle: 1 Dungeon Master, 5 Players, 3 hours, 1 update every 10 s

| Item | Count | Billed as |
|---|---|---|
| DM updates | 10,800 s / 10 = 1,080 incoming | 54 DO requests (20:1) |
| Snapshots for joins/rejoins (~15) | ~15 incoming | ~1 DO request |
| Fan-out to 5 Players | 5,400 outgoing | free |
| Connects incl. ~10 reconnects | ~16 | 16 Worker requests + 16 DO requests |
| Duration | ~1,100 wakes x 2–10 ms x 0.125 GB | **0.3–1.4 GB-s** |

That makes **about 16 Worker requests, about 71 DO requests and at most 2 GB-s per battle**, which is $0.

- **Without hibernation** (the PartyServer default, or any lingering timer), the object stays billed for the whole session: 10,800 s x 0.125 GB = **1,350 GB-s per battle**. Free's 13,000 GB-s/day then allows only **about 9 battles a day**.
- Free capacity per day **with hibernation**: the DO request quota allows about 1,400 battles (100k / 71), Worker requests about 6,000, and duration about 6,500.

### Busy month: 1,000 battles (~33/day)

- About 16k Worker requests, 71k DO requests and 2k GB-s. That is inside Free's daily quotas, and on Paid inside the included usage, so **$0 on Free and $5 on Paid**.
- Even 10,000 battles a month (~710k DO requests, ~20k GB-s) stays inside Paid's included usage.
- Without hibernation, 1,000 battles take 1.35M GB-s. The 0.95M over the included amount rounds up to 1M GB-s, so the bill is **$12.50 + $5**. On Free that load fails most days.

### Dead-link Player who reconnects forever

PartySocket 1.3.0 defaults (`packages/partysocket/src/ws.ts`):

```
maxReconnectionDelay: 10000, minReconnectionDelay: 3000, minUptime: 5000,
reconnectionDelayGrowFactor: 1.3, connectionTimeout: 4000, maxRetries: Infinity
```

The delay is `min(3000 * 1.3^(retry-1), 10000)`, and the first attempt waits 0 ms. That gives waits of 0, 3.0, 3.9, 5.1, 6.6 and 8.6 s, then **10 s forever**. The retry counter resets only after a socket has stayed open for 5 s (`minUptime`).

What a dead link costs depends on how the relay treats a Player when no Dungeon Master is present:

- **(a) The relay accepts the socket and keeps it open (hibernated), waiting:** one Worker request and one DO request, then nothing. Hibernated idle sockets cost no duration, and protocol pings are free. It reconnects only when the network drops. **Cost: about $0.**
- **(b) The relay closes the socket (or it never upgrades):** about one attempt every 10 s, which is **8,640 Worker requests + 8,640 DO requests per tab per day**.
  - On **Free**, about **12 tabs left open all day use up the 100k DO requests/day**, and sharing stops for everyone until 00:00 UTC.
  - On **Paid**, each tab costs about 259k + 259k requests a month, about **$0.12 per tab-month** beyond the included usage.
  - Each attempt also wakes a DO, which triggers the PartyServer storage read described below.

Prefer (a). Also cap retries on the client, for example back off to 60 s or more and give up after N hours with a "link expired?" message.

## 3. Abuse

### What Cloudflare gives you on `workers.dev`

- **DDoS:** "Standard, unmetered DDoS protection (layers 3-7)" is on for all plans, Free included ([DDoS protection](https://developers.cloudflare.com/ddos-protection/)). It is automatic, and you are not billed for attack traffic it mitigates. It does not stop a low-rate abuser.
- **Browser Integrity Check** always runs on `workers.dev` and cannot be turned off. Some default library User-Agents get error 1010 before the Worker runs ([workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/), 2026-11-06). This is not a defence.
- **WAF custom rules and rate limiting rules are per zone.** Rules in your own zone "only affect your zone", not `workers.dev`. Using them needs a custom domain or route on a zone you own. Free zones get **1 rate limiting rule**, counted by IP over 10 s, with 10 s mitigation and only the Path and Verified Bot fields ([WAF rate limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/), 2026-08-25). Requests blocked at the WAF never reach the Worker, so they are never billed.
- Cloudflare recommends a custom domain over `workers.dev` for anything that isn't a hobby project.

### Workers Rate Limiting binding

Source: [Rate Limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) (2026-11-12).

- You configure it as `ratelimits` in wrangler (Wrangler 4.36.0+), with `simple.limit` and `simple.period` set to **10 or 60 s**. In code, `env.RL.limit({ key })` returns `{ success }`.
- Counts are **per Cloudflare location and eventually consistent**, so traffic can overshoot. Cloudflare says to use a DO if you need a strict global limit. It also advises against keying on IP alone, since many users can share one IP.
- The page states no price and no plan restriction. It is a Worker binding and does not need a zone. **Unverified:** whether it works on Free; check this on deploy.
- It runs inside the Worker, so a rejected request still costs **one Worker request**. It does save the DO request, the duration and the storage access.

### Can an attacker make you pay?

| Attack | What it costs you (Paid) | On Free | Guard that stops it before a DO is woken or billed |
|---|---|---|---|
| Flood connects on **random** Battle IDs | Per attempt: 1 Worker request ($0.30/M) + 1 DO request ($0.15/M) + a few ms of duration. **Plus a PartyServer `__ps_name` row write and a new SQLite database (~12 KB) per new ID, kept forever** | ~100k/day stops sharing until 00:00 UTC. Storage builds up toward the 5 GB total, which does **not** reset | Rate-limit binding in `onBeforeConnect` (runs in the Worker before the DO is routed). Reject IDs that are not 12 chars of the expected alphabet. Remove the PartyServer write (see below). A WAF rule if you add a zone. The Worker request itself can't be avoided |
| Open **many WebSockets on a real ID** | 1 Worker + 1 DO request per socket. Idle hibernated sockets are free. Each Dungeon Master update then fans out to N sockets: outgoing messages are free, but handler duration grows with N | Same daily-quota risk | Rate limit in the Worker. A **max connections per DO** check in `onConnect` (for example 20–50, counted with `getConnections()`), which still costs 1 DO request. An Origin check for drive-by browser use |
| **Flood messages** from a Player socket | 1/20 request + ~1 ms duration per message: about $0.008 + $0.002 per million messages. Cheap, but **open sockets are not stopped by the DO spending limit** | Uses up the DO request quota at 20x the message rate (2M messages ≈ 100k) | **Close a Player socket on its first message.** Messages go straight to the DO, so they can't be dropped earlier. Closing forces the attacker back through the rate-limited connect path |
| Flood or oversize messages from a Dungeon Master | Needs the secret (anyone holding the battle file). Same per-message rate | Same | Cap message size (for example 256 KiB, well below the 32 MiB platform limit) and rate (for example 5/s) per Dungeon Master socket, and close it when exceeded |

Origin checks: browsers always send `Origin` on a WebSocket upgrade, so checking it in `onBeforeConnect` (in the Worker, before the DO) stops other sites from reusing the relay through visitors' browsers. Non-browser clients can forge the header, so an Origin check is no defence against a determined attacker.

A random-ID flood can't be filtered completely. Only the DO knows whether a Dungeon Master is present, so the Worker can't tell a real Player ID from a random one. What stays is **one Worker request per attempt, capped by the rate limit and the Workers spending limit**.

### PartyServer storage write (affects ADR 0001)

PartyServer 0.5.4 ([#391](https://github.com/cloudflare/partykit/pull/391)) added `#persistNameFallbackFromCtxId()`. On each object's first `#ensureInitialized()`, it does `ctx.storage.get("__ps_name")` and, if missing, `ctx.storage.put("__ps_name", ctx.id.name)` (`packages/partyserver/src/index.ts` in 0.5.10). Releases 0.5.0 to 0.5.3 did not write it for `idFromName` objects.

The consequences:

- Every cold start costs a row read.
- Every Battle ID that is new to Cloudflare costs a row write (Free allows 100k/day).
- Every such ID leaves a SQLite database behind. Cloudflare says an empty SQLite DB is about 12 KB, and metadata "remains in the Durable Object until you call `deleteAll()`".
- At about 12 KB per ID, 5 GB holds **about 400k IDs**. On Paid, each million junk IDs costs about $2.40 every month, forever, and storage is **excluded** from the DO spending limit.

There are three ways to fix it. Pick one when the relay is built:

1. Call `ctx.storage.deleteAll()` when the last connection closes.
2. Pin PartyServer to a release earlier than 0.5.4.
3. Write the relay on the raw DO Hibernation API.

Option 1 also keeps the "nothing stored" promise in ADR 0001.

## Recommended guards (cheapest first)

1. Set `hibernate: true` on the PartyServer class. Use no timers or alarms in the DO.
2. In `onBeforeConnect` (Worker, before routing):
   - Validate the Battle ID format.
   - Check `Origin`.
   - Call the rate-limit binding keyed on IP plus Battle ID, for example 10 connects per 10 s, and return 429.
   - Optionally verify the Dungeon Master proof here (hash the secret and compare it with the ID) so Dungeon Master sockets arrive already classified.
3. In the DO:
   - **Close any Player socket that sends a message.**
   - Cap Dungeon Master message size and rate.
   - Cap connections per Battle ID.
   - Keep Player sockets open (hibernated) while the Dungeon Master is absent, rather than closing them.
4. Client: give PartySocket a longer `maxReconnectionDelay` and a finite `maxRetries` (or a wall-clock give-up) for Players.
5. Remove the `__ps_name` residue: call `deleteAll()` on last close, or pin PartyServer before 0.5.4.
6. On Paid: set **Workers and DO spending limits** (for example $10 each) with `notification_email`, plus a budget alert. On Free: nothing to set. The limits already hard-fail.
7. Optional, later: a custom domain, which allows a WAF rate-limiting rule in front of the Worker. It blocks floods before any Worker request is billed.
