# The relay is a plain Durable Object

_Supersedes part of ADR 0001_: the rejected option "the raw Durable Object Hibernation API instead of PartyServer", and the consequence that PartyServer writes a record holding the Battle ID, which the relay cleared with `deleteAll()`.

The relay (`BattleRelay` in `worker/index.ts`) extends Cloudflare's own `DurableObject` and uses the hibernation WebSocket API: `ctx.acceptWebSocket`, `ctx.getWebSockets` and each connection's attachment. It never calls `ctx.storage`. The clients keep PartySocket, which connects to the same `/parties/battles/<Battle ID>` path as before.

PartyServer did two things the relay can't have. It wrote the Battle ID to storage (`__ps_name`) for as long as a Battle had connections, so ADR 0001's "stores nothing" held only once the last connection closed and `deleteAll()` ran. And it took a connection's id, and so its first tag, from the `_pk` the client sends. The relay decides a connection's role by its tags, so a client could choose one: the Worker dropped `_pk` as a quick fix (#252), and now nothing a client sends becomes an id or a tag.

The relay now owns what PartyServer did for it:

- **Routing:** the Worker sends `/parties/battles/<Battle ID>` to the `BATTLES` binding, and every other path to the static assets. A request there that isn't a WebSocket gets 426.
- **Connections:** the only tags are the relay's own, `dungeon-master`, or `player` and `address:<hash>`. Each connection's attachment holds an id from `crypto.randomUUID()` and its sending rate, which survive hibernation.
- **Open sockets only:** sending, finding the Dungeon Master and checking for Players skip sockets that are closing. The caps count every socket, as before.
- **The close handshake:** the relay answers the peer's Close, except for 1005, 1006 and 1015, which mean none came. A transport error on a socket that is already closing is ignored.

## Considered Options

- **Keep PartyServer and clear its record:** rejected. The record stood for as long as a Battle was shared, and the `_pk` id was a hole of PartyServer's design, closed only by the Worker remembering to drop it.
- **A newer PartyServer:** rejected. Nothing it offers turns its storage write off, and the relay uses none of what it adds.

## Consequences

- Nothing about a Battle is ever in a Durable Object's storage, while it has connections or after. A relay test checks that storage holds no key and no table but Cloudflare's own while a Dungeon Master and a Player swap frames.
- About 20 more lines in `worker/index.ts`, and one dependency fewer (`partyserver`, with `nanoid`).
- Neither test suite can force a Durable Object to hibernate. The relay keeps everything in tags and attachments, which hibernation keeps, so waking needs nothing restored.
