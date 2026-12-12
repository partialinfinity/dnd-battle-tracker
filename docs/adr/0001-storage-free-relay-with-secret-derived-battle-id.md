# Storage-free relay with a Battle ID derived from a Dungeon Master secret

Shared Battles reach Players through a Cloudflare relay: one Durable Object per Battle ID, which never stores anything. Only the Dungeon Master may publish, but the relay keeps no record of who that is. Instead the Battle ID is a hash of a secret held only by the Dungeon Master's device. The Dungeon Master proves the secret on connect, so after hibernation or a reload the relay recognises the writer again with nothing persisted. The Dungeon Master's device builds the player-safe projection, with hidden Creatures dropped, so hidden Creatures never leave it. Late-joining Players get a fresh snapshot from the Dungeon Master's device, not from the relay.

## Considered Options

- **Peer-to-peer (Trystero with `roles()`)**: no server of our own, and signed admin-only writes. Rejected because about 10–15% of connections need TURN, and safe TURN credentials need a Worker anyway. It also relies on public Nostr relays with no service guarantee, and it shows IP addresses between the Dungeon Master and Players.
- **A relay that remembers the Battle or its Dungeon Master**: rejected because nothing about a Shared Battle may be stored on a server.

## Consequences

- The relay can't tell a Battle ID that was stopped from one whose Dungeon Master is offline. A Player who opens a dead link waits until they're given a new one.
- The secret travels in the saved battle file, so anyone given the file can publish to that Shared Battle. Stop Sharing abandons the Battle ID.
- If two Dungeon Master connections hold one secret, the newest wins. The older tab suspends itself and never resumes on its own.
