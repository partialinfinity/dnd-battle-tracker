# Can floods take down one Battle, or the relay?

Research for [#240](https://github.com/partialinfinity/dnd-battle-tracker/issues/240), attacker (f) on the map [#236](https://github.com/partialinfinity/dnd-battle-tracker/issues/236). Checked against `origin/main` at `ce4df0b`.

Sources: this repo's code (`worker/index.ts`, `src/sharing/*`, `wrangler.jsonc`), PartyServer 0.5.10 as installed (`node_modules/partyserver/dist/index.js`), and Cloudflare's docs, linked where used. Behaviour was checked with throwaway tests in the relay test pool (`npm run test:relay`, Miniflare), which aren't committed. No traffic went to production, a PR preview or Cloudflare. The one production fact used here comes from reading an existing Deploy run's log.

## Disclosure

Two findings are **serious** under the map's bar, because they let someone take Battles down for others. Their details are withheld here until a private security advisory is open on the fork. Only their area and severity are given.

| # | Area | Severity |
| --- | --- | --- |
| 1 | One Battle's connection cap | **Serious**: details withheld pending advisory |
| 2 | Relay-wide Free plan quotas, and the connect limiter's key | **Serious**: details withheld pending advisory |

## Summary

| # | Question | Possible? | Severity | Limited today by |
| --- | --- | --- | --- | --- |
| 1 | Filling one Battle's connection cap | Withheld | Serious | Withheld |
| 2 | A flood across many Battle IDs | Withheld | Serious | Withheld |
| 3 | `CONNECT_LIMITER` on the Free plan | Binding deploys; enforcement is approximate | Low | n/a |
| 4 | Dodging the 5-a-second rate through hibernation | No | None | `serializeAttachment` |
| 5 | Fan-out of Player and Dungeon Master frames, `snapshot-request` | Yes, bounded | Low | Dungeon Master client's send pacing |
| 6 | A faked `Origin` | Yes, trivially | Low (by design) | Nothing, for non-browser clients |
| 7 | Taking the Dungeon Master's place with a stolen proof | Yes, given a proof | Moderate | Proof never logged; a proof can't read or forge |
| 8 | A client-chosen connection ID (`_pk`) | Yes | Low | Nothing |

## 1. The connection cap

**Serious finding in the per-Battle connection cap, details withheld pending advisory.**

## 2. Made-up Battle IDs and the deployment's quotas

**Serious finding in relay-wide quotas and the connect limiter, details withheld pending advisory.**

## 3. Does `CONNECT_LIMITER` work on the Free plan?

**Low.** It deploys and binds. Whether it enforces in production wasn't tested, because that would mean sending traffic to production.

- The [Rate Limiting binding docs](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) and the [GA changelog](https://developers.cloudflare.com/changelog/post/2025-09-19-ratelimit-workers-ga/) don't restrict it to any plan.
- The production Deploy run for #235 (Actions run 50647858888) lists `env.CONNECT_LIMITER (10 requests/10s)  Rate Limit` among the Worker's bindings, so Cloudflare accepted it on this account.
- Locally, Miniflare enforces it: the existing test `more than 10 connects in 10 s from one address to one Battle ID` gets 429 on the 11th.
- What the docs say it doesn't do:
  - Counts are "local to the Cloudflare location", and "Requests served in another Cloudflare location count toward a separate limit, even with the same namespace and key".
  - "The Rate Limiting API provides an approximate limit". Counts are eventually consistent.
  - "It is not recommended to use IP addresses" as keys.
  - The period can only be 10 or 60 s.
- The relay fails open: `if (env.CONNECT_LIMITER)` skips the check when the binding is missing (`worker/index.ts`). A self-hoster whose account rejects the binding gets no limiter and no warning.

Suggested fix: keep the limiter as a speed bump, not a guarantee. Log once when the binding is missing. Decide whether the key should be the IP alone, or a /64 for IPv6, rather than IP and Battle ID (see the advisory for #2).

## 4. Does a connection's rate state survive hibernation?

**None.** It survives, so the 5-messages-a-second limit can't be dodged that way.

- `withinRate` keeps `{ windowStart, messages }` with `connection.setState` (`worker/index.ts`).
- With `hibernate: true`, PartyServer's `setState` calls `ws.serializeAttachment` (in `createLazyConnection` in `node_modules/partyserver/dist/index.js`). It stores the state under `__user` next to the connection's ID and tags.
- Cloudflare: ["Serialized attachments persist through hibernation as long as the WebSocket remains healthy"](https://developers.cloudflare.com/durable-objects/best-practices/websockets/), up to 16,384 bytes. The state is about 50 bytes.
- The only way to get a fresh window is a new connection, which costs a connect and so goes through the connect limiter.
- A small gap: the window is fixed, not sliding. A client can send 5 messages at the end of one window and 5 at the start of the next, so 10 can arrive in a few milliseconds. That is harmless at this size.

## 5. Fan-out and `snapshot-request`

**Low.** Every path is bounded.

- **A Player's frame** goes to the Dungeon Master alone, or back to the sender as `dungeon-master-away` (`onMessage`). There's no multiplication. Each connection is capped at 5 frames a second of 16 KiB each. 49 Player connections can push about 245 frames, or about 4 MiB, a second at the Dungeon Master's device. That device opens each frame with AES-GCM, in order (`hearing` in `dungeonMasterClient.ts`), and drops frames that don't open. That's cheap.
- **A Dungeon Master's frame** is copied to every Player connection, up to 49. Outgoing WebSocket messages aren't billed. Only the Dungeon Master, who holds a valid proof, can send one.
- **`snapshot-request`**: every Player connect sends the Dungeon Master one (`onConnect`). A throwaway test confirmed 20 connects make 20 requests. The Dungeon Master client doesn't answer each one, though:
  - `queue` replaces any message still waiting.
  - `MIN_INTERVAL_MS` (250 ms, from `LIMITS.maxMessagesPerSecond - 1`) paces sends.
  - So however many requests arrive, the Dungeon Master reseals and sends the whole Battle at most about 4 times a second, and stays under the relay's 5 a second, which would otherwise close it with 1008.
  - The connect limiter caps one address at about 1 request a second for each Battle.
  - Hellos (`learnKey`) and applied intents use the same `queue`, so they're coalesced too.
- **What it costs**: a link holder who keeps reconnecting from a few addresses can keep the Dungeon Master resealing and rebroadcasting at about 4 times a second. That's up to 4 × 256 KiB a second uploaded by the Dungeon Master, and the same downloaded by every Player, which hurts on mobile data. The Battle stays up. The usual Battle is far smaller than 256 KiB.

Suggested fix, optional: skip answering a `snapshot-request` when an identical Shared Battle went out under a second ago. Or have the relay drop a `snapshot-request` that comes within a second of the last one.

## 6. A faked `Origin`

**Low, by design.** `sameHost` compares the `Origin` header's host with the request's. A non-browser client sets any header it likes: the throwaway tests connected from a plain `fetch` with `Origin` set to the relay's host. What the check does buy is that a page on another site can't have visitors' browsers open relay connections, whether to use them as a botnet or to keep a Battle's sockets busy. Browsers set `Origin` themselves and scripts can't change it. Keep the check, and don't count it as a defence against floods.

## 7. Taking the Dungeon Master's place with a stolen proof

**Moderate.** Possible, but only for someone who already holds the proof.

- A connect with a valid proof sends every other Dungeon Master connection `moved` and closes it with 4001 (`onConnect`, test `moves sharing to the newest Dungeon Master socket`).
- The Dungeon Master client doesn't reconnect on 4001 (`shouldReconnectOnClose`), and shows "In another tab" with a Resume action (`sharingStatus.ts`). Resuming takes the place back, so a scripted holder of the proof and the real Dungeon Master can take turns pushing each other off, and the script is faster.
- While connected, the proof holder gets Players' sealed frames, which it can't open without the Battle Key. It can send Players bytes that don't open, which turns their view to "unreadable". It can't read or forge a Shared Battle (ADR 0003).
- Where a proof can leak:
  - It travels in `Sec-WebSocket-Protocol`.
  - `invocation_logs` is off in `wrangler.jsonc`.
  - Workers [traces record only some headers](https://developers.cloudflare.com/workers/observability/traces/spans-and-attributes/): `accept`, `accept-encoding`, `accept-language` and `user-agent`, plus `url.full`. `Sec-WebSocket-Protocol` isn't among them.
  - So a proof leaks only from the Dungeon Master's own device or network path, which already holds the secret, or from someone turning invocation logs back on.
- Suggested fix:
  - Keep invocation logs off, and say in `wrangler.jsonc` that traces don't record the header.
  - Optional: when a new Dungeon Master connection arrives within seconds of the last move, refuse it rather than moving the older one, so a ping-pong ends in the real Dungeon Master's favour once they stop resuming. That trades away fast tab switching.
  - Or make the proof single-use per session, with a challenge from the relay, which ADR 0001's storage-free relay makes hard.

## 8. A client-chosen connection ID (`_pk`)

**Low.** PartyServer takes the connection ID from the `_pk` query parameter if one is given (`Server.fetch`: `url.searchParams.get("_pk")`), and also uses it as a hibernation tag. A throwaway test with a 300-character `_pk` got a 101, then one text frame carrying a JSON `error` with PartyServer's stack trace, then a close with 1011 ("A connection tag must not exceed 256 characters"). By then the Durable Object had already woken and written its name.

- That leaks a stack trace and the bundle's file paths, nothing about a Battle.
- Reusing another connection's ID would confuse `dungeonMaster(except)` and `hasOpenConnections(except)`, but IDs are random nanoids that the relay never reveals to other clients.

Suggested fix: in `beforeConnect`, refuse a `_pk` that isn't the shape PartySocket makes (for example, at most 64 URL-safe characters).

## Related, out of this ticket

- The Battle ID is in `url.full` in traces (`redact_query_string` doesn't apply to the path). Anyone with dashboard access can join a Battle as a Player. They can't read it without the Battle Key in the fragment. The operator is out of scope under ADR 0004.
