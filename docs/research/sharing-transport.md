# How a Shared Battle reaches Players: peer-to-peer library vs minimal Cloudflare relay

Research for issue #3 (part of map #2). Researched 2026-12-11. All sources were read on that date. Where a page gives a last-modified date, it is noted.

This document lays out the options and recommends one. The decision belongs to the ticket owner.

## TL;DR

- **Recommended: a minimal Cloudflare relay.** Use one Durable Object per Battle ID, hibernatable WebSockets, no storage, and optionally PartyServer/PartySocket. It meets all five standing requirements, and the relay itself enforces them. It adds about 4 KB gzip to the client, it has no NAT/TURN failure mode, and it runs well inside the free plan for this app's traffic.
- **Runner-up: Trystero with its `roles()` plugin.** It is the only peer-to-peer library here that can make "only the Dungeon Master writes" a cryptographic guarantee and keep the Dungeon Master's authority across a reload. But it needs TURN for roughly 10-15% of connections, and handing out TURN credentials safely needs a small server anyway. It also depends on public Nostr relays that come with no service guarantee, and it shows the Dungeon Master's and Players' IP addresses to one another.
- **Not recommended: PeerJS and y-webrtc.** PeerJS's free cloud server hands out IDs first come, first served. If the Dungeon Master reloads while a Player's connection to the server still holds the ID, or a stranger takes it, the Dungeon Master gets `unavailable-id`. y-webrtc depends on public signalling servers that are partly hosted on Heroku, was last released in Dec 2023, and has no notion of a single writer.
- **Every option has one thing in common:** requirement (b) is met only if the Dungeon Master's device builds the player-safe projection before sending. Today `SyncManager.getSharedCreatures` sends every Creature, hidden ones included, so it must drop hidden Creatures, not just strip fields. No transport fixes that by itself.

## What the codebase does today

- `src/state/SyncManager.js` builds the payload with `getSharedCreatures(state.creatures)`. It strips stat blocks, AC, spells and similar fields, but it keeps hidden Creatures. The Player view then hides them on the Player's device. That breaks requirement (b).
- The Battle ID is `nanoid(11)`: 11 characters × 6 bits = 66 bits of entropy, about 7.4 × 10^19 values. That is unguessable for this use: no plausible attacker could enumerate live Battle IDs by brute force.
- Sharing is lazy-loaded in `src/components/app/DungeonMasterAppWrapper.js`, through `RefreshingApolloProvider` and `SharedDungeonMasterApp`. If the import fails, the app falls back to `OfflineApolloProvider` and plain `DungeonMasterApp`. So the offline build already degrades to "no sharing" without breaking. Any new transport should keep that seam.
- Apollo, the AppSync links and the Cognito SDK go away with the AWS backend, whichever option is chosen.

## The requirements, and how each option meets them

| Requirement | Cloudflare relay (Durable Object) | Trystero + `roles()` | PeerJS (cloud server) | y-webrtc |
|---|---|---|---|---|
| (a) Only the Dungeon Master can change a Shared Battle | **Enforced by the relay.** Only a socket that proves it holds the Dungeon Master's secret can broadcast (design below). | **Enforced by peers.** Admin-only state; "peers reject forged edits" using ECDSA P-256 signatures [T-roles]. | By app convention only: Players connect to a Peer ID, and nothing stops another peer sending data. Each Player must ignore anything not from the Dungeon Master's ID, and the ID itself can be taken (see the reload row). | None. It is a CRDT: every peer can write the shared doc. |
| (b) Hidden Creatures never reach a Player | Met if the Dungeon Master sends only the projection. The relay never sees hidden Creatures. | Same (app-side projection). Data goes straight to peers [T-sig]. | Same | Same. All peers sync the whole doc, so the projection must be the only thing in it. |
| (c) Battle IDs can't be guessed | Battle ID is derived from a 128-bit secret, or stays `nanoid(11)` | Room name; relays see only SHA-256 hashed topics [T-sig]. A host-owned room appends the 22-character host `userId` [T-roles]. | The Peer ID is the Battle ID, but it is first come, first served on a shared public namespace | Room name; an optional password encrypts signalling [YW] |
| Nothing stored on a server | No storage API calls. State lives only in sockets and per-socket attachments, which are dropped when the socket closes [CF-ws]. | Signalling is ephemeral. Nostr kinds 20000-29999 "are not expected to be stored by relays" [NIP-01]. | Server holds only live session metadata | Signalling only |
| Players rejoin on the same Battle ID after the Dungeon Master reloads | Yes. PartySocket reconnects and buffers [PS]. A Dungeon Master secret kept in localStorage makes the reloaded tab the writer again. | Yes. The persistent `'local'` identity "automatically restores their admin powers" [T-roles]. | Fragile. `reconnect()` "with the peer's old ID" works only for a peer that disconnected; a new tab after reload may get `unavailable-id` ("already taken") [PJ-api]. | Yes (room name), but there is no authority |
| Fails when direct connections fail (NAT) | **No.** It is plain WSS to Cloudflare. | 10-15% of connections, unless TURN is added [T-nat] | Same; the default ICE is Google STUN only [PJ-api] | Same |
| Third-party infrastructure trusted | Cloudflare (own account) | Public Nostr relays (5 at a time), plus Google and Cloudflare STUN [T-sig][T-nat] | `0.peerjs.com`, no SLA [PJ-api] | `signaling.yjs.dev` and two Heroku apps [YW] |
| Client bundle (gzip, approximate) | `partysocket` 4.0 KB [BP], or 0 KB with a raw `WebSocket` | 46.3 KB Brotli (Nostr) + 5.2 KB `roles()` [T-sig] | 30.5 KB [BP] | 38.8 KB + `yjs` 28.2 KB [BP] |
| Latest release | partyserver 0.5.10 (2026-08-03), partysocket 1.3.0 (2026-06-23) | trystero 0.27.0 (2026-11-11) | peerjs 1.5.5 (2025-06-07) | y-webrtc 10.3.0 (2023-12-28) |

Release dates are from the npm registry (registry.npmjs.org), queried 2026-12-11.

## Option A: minimal Cloudflare relay (recommended)

### Shape

- A Worker routes `wss://<host>/battles/<Battle ID>` to `idFromName(BattleID)`, so there is one Durable Object per Battle ID. PartyServer's `routePartykitRequest` does this routing for you, using URLs of the form `/parties/:server/:name` [PSV].
- The object accepts sockets with `ctx.acceptWebSocket(ws, tags)`. That is the Hibernation API: "Unlike `ws.accept()`, `state.acceptWebSocket(ws)` allows the Durable Object to be hibernated" [CF-ws]. Tag the sockets `dm` and `player` (up to 10 tags each, 256 characters per tag [CF-state]).
- It never calls `ctx.storage`, so nothing about a Shared Battle is persisted. Per-socket attachments (≤16 KiB) last only while the socket is healthy and "are lost when either side closes" [CF-ws]. On the free plan the class still has to be declared as SQLite-backed: the free plan offers only that backend [CF-price]. Declaring the class doesn't store anything.

### Enforcing "only the Dungeon Master writes" without storing anything

The relay has to recognise the Dungeon Master even after it has hibernated and forgotten everything, and without keeping a record. One way to do that statelessly:

1. When sharing starts, the Dungeon Master's device generates a random secret `S` (128 bits) and keeps it in localStorage next to the Battle. This replaces today's `battleId` field.
2. The Battle ID is `base64url(SHA-256(S))` truncated, for example to 16 characters (96 bits). Players get only the Battle ID, in the share link.
3. The Dungeon Master connects with `S`, either in the first message or in a subprotocol header. The relay checks that `hash(S)` matches the Battle ID in the URL and tags the socket `dm`. Without `S`, a socket is tagged `player`.
4. The relay forwards only `dm` messages to `player` sockets and drops anything a `player` sends. A fake Dungeon Master would need a SHA-256 preimage.
5. After a reload, the Dungeon Master reads `S` from localStorage, reconnects to the same Battle ID and is the writer again. PartySocket on the Player side reconnects on its own: randomised 1-5 s minimum delay, 10 s maximum, unlimited retries by default [PS].

Late joiners and the snapshot problem: the relay must not hold the Battle. So when a Player connects, the relay sends a `need-snapshot` message to the `dm` socket, and the Dungeon Master's device answers with the full projection. Every update can also simply carry the full projection, since the payload is small (the 32 MiB message limit is far above it [CF-lim]). The other choice is to keep the last snapshot in Durable Object memory. That lasts only until hibernation and is arguably "stored on a server", so the `need-snapshot` approach fits requirement (d) better.

### Cost

From the Durable Objects pricing page [CF-price] (page modified 2026-12-11) and the Workers pricing page [CF-wprice] (modified 2026-12-08):

| | Free plan | Paid plan ($5/month minimum) |
|---|---|---|
| Durable Object requests | 100,000/day | 1M/month included, then $0.15 per million |
| Durable Object duration | 13,000 GB-s/day | 400,000 GB-s/month, then $12.50 per million GB-s |
| WebSocket billing | Incoming messages billed 20:1; **outgoing messages are free**; each connect is 1 request | same |
| Hibernation | "Idle objects that are eligible for hibernation are not billed for duration" | same |
| Worker requests | 100,000/day | 10M/month, then $0.30 per million |

Rough estimate: a 4-hour session with 1 Dungeon Master, 6 Players and 600 Dungeon Master updates costs about 7 connects + 600/20 = about 37 requests. The fan-out is outgoing, so it is free. Each Player join adds one `need-snapshot` round trip. Duration accrues only while a message is being handled. That works out to **thousands of sessions a day on the free plan**. Limits that matter here: 32,768 hibernatable WebSockets per object [CF-state] and a soft limit of 1,000 requests per second per object [CF-lim]. Neither comes near a table of Players.

### Risks and unknowns

- Cloudflare becomes the one dependency for sharing. That is already the map's hosting target.
- The relay is a small amount of server code (a Worker plus a Durable Object class) that has to be deployed and tested. Map #2 asks for "as light a backend as possible", and this is about as light as a server-side piece gets.
- Abuse: anyone can open a Battle ID. Without the Dungeon Master secret they can only listen, and only to a Battle ID they already know. Rate limiting and a cap on sockets per object can be added in `onBeforeConnect` [PSV].

## Option B: Trystero (best peer-to-peer option)

- **Signalling:** by default it uses a built-in pool of public Nostr relays, 5 in parallel. It can use MQTT brokers (4), WebTorrent trackers (3), Supabase, Firebase or a self-hosted `ws-relay` instead. Relays see "hashed room topics and encrypted SDP/ICE handshakes". It backs off from relays that rate-limit and drops incompatible ones, and it raises `relay-failed` only if every relay fails. The docs give no uptime guarantee [T-sig]. `ws-relay` needs Node 22 and is aimed at a VPS or Fly.io. To run on Durable Objects you would write a custom `createTopicStrategy` [T-sig]. At that point you have built most of Option A, plus WebRTC.
- **Authority:** `roles()` with `selfAsAdmin: true` binds the room to the host's `userId` (`<baseRoomId>~<userId>`). `makeState` then defaults to admin-only writes, and "every peer in the room verifies signatures and drops unauthorized packets" [T-roles]. That meets (a) without a server. The Battle ID gets longer, about 22 extra characters.
- **Reload:** the browser's `'local'` identity persists, so a reloaded host keeps its admin role [T-roles]. That meets the rejoin requirement.
- **NAT:** "roughly 10–15% of real-world internet connections" block direct hole-punching, and TURN is not included by default [T-nat]. Trystero advises against shipping long-lived TURN credentials in frontend code, and suggests minting short-lived ones "from a small serverless function" [T-nat]. Cloudflare Realtime TURN costs $0.05/GB after 1,000 GB/month free, shared with the SFU [CF-rt] (page modified 2026-09-22). So peer-to-peer that works reliably still needs a Cloudflare Worker, and it still trusts third parties for discovery.
- **Privacy:** WebRTC hands IP addresses to the other peers. The Dungeon Master and every Player see each other's IPs. Nostr relay operators see the IPs of whoever connects, which the Trystero docs don't address [T-sig].
- **Bundle:** about 51.5 KB Brotli for Nostr + `roles()` [T-sig]. Each Player's browser keeps WebRTC connections open to the other peers, a full mesh unless `scale()` is used (+12.5 KB).

## Option C: PeerJS (not recommended)

- It uses the `0.peerjs.com` cloud PeerServer by default, and the default ICE is Google STUN only, with no TURN [PJ-api]. Neither the docs nor the server README give an SLA or usage policy [PJ-docs][PJ-srv].
- The Battle ID would be the Dungeon Master's Peer ID. The error `unavailable-id` means "The ID passed into the Peer constructor is already taken", and `reconnect()` only works "with the peer's old ID" for a disconnected peer [PJ-api]. After a reload the new tab may collide with its own stale registration, and anyone who learns the ID could register it first. The library doesn't sign messages, so (a) depends on app logic.
- Latest release: 1.5.5, from 2025-06-07 (npm).

## Option D: y-webrtc (not recommended)

- Default signalling is `wss://signaling.yjs.dev` plus two `herokuapp.com` servers, and all three are contacted at once [YW]. The optional `password` "will be used to encrypt all communication over the signaling servers" [YW].
- Yjs is a multi-writer CRDT, so there is no single-writer authority. It is the wrong model for a read-only Player Session.
- Latest release: 10.3.0, from 2023-12-28 (npm). Bundle is about 67 KB gzip with `yjs` [BP].

## Offline-build implications

- The single-file download runs from `file://`, and MDN lists `file` URLs as secure contexts [MDN-sc]. So WebCrypto, WebSocket and WebRTC are all available to it in principle.
- **Relay:** the offline build would need the relay's absolute `wss://` URL compiled in, because it can't use a relative path. The relay would have to accept the `null` Origin that `file://` pages send. Sharing still needs internet; without it, the build keeps falling back as it does today.
- **Peer-to-peer:** it needs no URL of our own (public relays), but it still needs internet for signalling, plus a TURN-credential endpoint if TURN is added. It brings no real offline advantage over the relay.
- Either way, keep sharing behind the existing lazy import so the core Dungeon Master features stay fully offline, and make the transport a small module with one seam (`publish(projection)` / `subscribe(battleId)`).
- To verify in a prototype: whether the current single-file bundling inlines or drops the lazy sharing chunk. `DungeonMasterAppWrapper` falls back to `OfflineApolloProvider` when the import fails, so sharing in the offline build may be off today.

## Recommendation

Choose **Option A (Cloudflare relay)**. Build the Shared Battle projection on the Dungeon Master's device, leaving out hidden Creatures. Derive the Battle ID from a Dungeon Master secret so the relay can enforce single-writer without storing anything. Use PartySocket on the client, or a raw `WebSocket` with a small reconnect loop.

Keep **Option B (Trystero + `roles()`)** as the fallback if a server-free design becomes a hard requirement. Accept that it needs a TURN-credential Worker, depends on public Nostr relays and exposes IP addresses.

Whichever option is chosen, the projection change in `SyncManager` is the work that actually meets requirement (b).

## Sources

- [CF-price] Cloudflare, Durable Objects pricing. https://developers.cloudflare.com/durable-objects/platform/pricing/ (modified 2026-12-11)
- [CF-wprice] Cloudflare, Workers pricing. https://developers.cloudflare.com/workers/platform/pricing/ (modified 2026-12-08)
- [CF-ws] Cloudflare, Durable Objects WebSockets best practices (Hibernation API). https://developers.cloudflare.com/durable-objects/best-practices/websockets/
- [CF-state] Cloudflare, Durable Object State API (`acceptWebSocket`, tags, 32,768 limit). https://developers.cloudflare.com/durable-objects/api/state/
- [CF-lim] Cloudflare, Durable Objects limits. https://developers.cloudflare.com/durable-objects/platform/limits/
- [CF-rt] Cloudflare, Realtime pricing (SFU + TURN). https://developers.cloudflare.com/realtime/sfu/pricing/ (modified 2026-09-22); TURN service page https://developers.cloudflare.com/realtime/turn/ (modified 2026-09-25)
- [PSV] cloudflare/partykit, PartyServer README. https://github.com/cloudflare/partykit/tree/main/packages/partyserver
- [PS] cloudflare/partykit, PartySocket README. https://github.com/cloudflare/partykit/tree/main/packages/partysocket
- [T-sig] dmotz/trystero, docs/signaling.md. https://github.com/dmotz/trystero/blob/main/docs/signaling.md
- [T-nat] dmotz/trystero, docs/troubleshooting.md (NAT Traversal & Troubleshooting). https://github.com/dmotz/trystero/blob/main/docs/troubleshooting.md
- [T-roles] dmotz/trystero, docs/roles.md (Admins, Roles & Moderation). https://github.com/dmotz/trystero/blob/main/docs/roles.md
- [PJ-api] PeerJS, Peer API reference. https://peerjs.com/client/api/peer
- [PJ-docs] PeerJS docs. https://peerjs.com/docs/
- [PJ-srv] peers/peerjs-server README. https://github.com/peers/peerjs-server
- [YW] yjs/y-webrtc README. https://github.com/yjs/y-webrtc
- [NIP-01] nostr-protocol/nips, NIP-01 (ephemeral events). https://github.com/nostr-protocol/nips/blob/master/01.md
- [MDN-sc] MDN, Secure contexts. https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts
- [BP] Bundlephobia size API, min+gzip, queried 2026-12-11: peerjs@1.5.5 30.5 KB, y-webrtc@10.3.0 38.8 KB, yjs@13.6.33 28.2 KB, partysocket@1.3.0 4.0 KB. https://bundlephobia.com/
- npm registry (versions and publish dates), https://registry.npmjs.org/, queried 2026-12-11.
