# PROTOTYPE: the relay without PartyServer

Throwaway, for [Can the relay drop PartyServer and still pass its tests?](https://github.com/partialinfinity/dnd-battle-tracker/issues/246). This branch (`research/relay-without-partyserver`) is never merged.

`BattleRelay` extends `DurableObject` from `cloudflare:workers` and uses the hibernation WebSocket API: `ctx.acceptWebSocket(ws, tags)`, `ctx.getWebSockets(tag)`, `ctx.getTags(ws)`, and `serializeAttachment` for the connection's id and sending rate. The Worker routes `/parties/battles/<Battle ID>` itself. The client keeps PartySocket.

## Results

- **`worker/relay.test.ts`**: all 50 existing tests pass, none changed. Three prototype-only tests were added, and all three fail on `main`:
  - "keeps its storage empty while connections are open": `main` holds `__ps_name` for as long as a Battle has connections.
  - "gives a connection an id of its own …" (a role, too long for a tag): see GHSA-q4r3-hm2c-xpxq (private).
- **e2e** (real browsers and PartySocket, against `wrangler dev`): 100 passed, the sharing specs included. On Windows, so the screenshot comparisons were skipped.
- **Size**: `worker/index.ts` goes from 231 to 251 non-blank lines (+99/−77). One dependency fewer: `partyserver`, which also pulled in `nanoid`.

## What PartyServer did that the relay now owns

| PartyServer did | The prototype |
| --- | --- |
| Routing `/parties/:party/:name` to the binding | `battleIdIn()`, about 5 lines. Only `/parties/battles/<id>`, nothing else under `/parties` |
| Connection id from `_pk`, or `nanoid()` | `crypto.randomUUID()` in the attachment. `_pk` is ignored |
| Tags (id first, at most 10, each 1–256 chars) | Two fixed tags the relay makes. Nothing a client sends becomes a tag |
| `connection.state` / `setState` on the attachment | The attachment is `{ id, windowStart, messages }` |
| `getConnections(tag)` filtered to OPEN | `open(tag)`: `getWebSockets(tag)` filtered to OPEN |
| Close handshake: reciprocate the peer's Close, skipping 1005/1006/1015 | `closeQuietly()`, copied |
| Ignoring transport errors on a closing socket | `webSocketError` returns unless OPEN |
| A 101 carrying the error's stack trace when setup throws | Gone: an error is the runtime's 500, with no stack |
| `__ps_name` in storage, then our `deleteAll()` on the last close | Gone: nothing calls `ctx.storage` |
| `onStart` / `blockConcurrencyWhile` on every wake | Not needed: the relay has no start-up state |
| Compatibility flags | None needed. `wrangler.jsonc` is unchanged |

## Not checked

- Hibernation itself: neither suite can force a Durable Object to hibernate. The relay keeps everything in tags and attachments, both kept across hibernation, and never touches storage, so waking can't write anything.
- Production: tried only locally, per the map's Notes.
