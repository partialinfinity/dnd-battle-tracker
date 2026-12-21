# Storage-free relay with a Battle ID derived from a Dungeon Master secret

_Partly superseded by ADR 0003, ADR 0004, ADR 0007 and ADR 0010_: the Battle ID is now derived from a proof of the secret, not the secret itself, the relay sees only that proof, and Shared Battles travel end-to-end encrypted (ADR 0003). "Only the Dungeon Master may publish" and "hidden Creatures never leave it" are replaced by Controllers sending sealed intents, and receiving their own Creatures, hidden ones included, sealed for them alone (ADR 0004). A loaded Battle file no longer brings its secret with it: it always loads not shared (ADR 0007). The relay is a plain Durable Object that never writes storage, not PartyServer, so no record of the Battle ID is left to clear (ADR 0010).

Shared Battles reach Players through a Cloudflare relay: one Durable Object per Battle ID, which stores no Battle content and clears its storage when its last connection closes. Only the Dungeon Master may publish, but the relay keeps no record of who that is. Instead the Battle ID is a hash of a secret held only by the Dungeon Master's device. The Dungeon Master proves the secret on connect, so after hibernation or a reload the relay recognises the writer again with nothing persisted. The Dungeon Master's device builds the player-safe projection, with hidden Creatures dropped, so hidden Creatures never leave it. Late-joining Players get a fresh snapshot from the Dungeon Master's device, not from the relay.

## Considered Options

- **Peer-to-peer (Trystero with `roles()`)**: no server of our own, and signed admin-only writes. Rejected because about 10–15% of connections need TURN, and safe TURN credentials need a Worker anyway. It also relies on public Nostr relays with no service guarantee, and it shows IP addresses between the Dungeon Master and Players.
- **A relay that remembers the Battle or its Dungeon Master**: rejected because nothing about a Shared Battle may be stored on a server.
- **The raw Durable Object Hibernation API instead of PartyServer**: it would never write to storage at all. Rejected for now in favour of PartyServer, with its writes cleared afterwards.

## Consequences

- The relay can't tell a Battle ID that was stopped from one whose Dungeon Master is offline. A Player who opens a dead link waits until they're given a new one.
- The secret travels in the saved battle file, so anyone given the file can publish to that Shared Battle. Stop Sharing abandons the Battle ID.
- If two Dungeon Master connections hold one secret, the newest wins. The older tab suspends itself and never resumes on its own.
- PartyServer (0.5.4 and later) writes a record holding the Battle ID to each Durable Object's storage, so the relay calls `deleteAll()` when the last connection closes. If a close is ever missed, that record is left behind. It holds only the Battle ID, and we accept it. If such records ever add up, the fix is the raw Hibernation API.
