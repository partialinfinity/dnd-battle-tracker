# End-to-end encrypted share links

_Partly superseded by ADR 0004_: Controllers now send sealed intents to the Dungeon Master, so "only the Dungeon Master publishes" is ADR 0004's to define, the case for no ML-DSA is extended there, and "revoking one Player" below is narrowed to their ability to read.

Supersedes, in ADR 0001, the Battle ID's derivation, what the Dungeon Master shows the relay, and that the relay forwards the Shared Battle in plaintext. The rest of ADR 0001 stands: the relay stores nothing about a Shared Battle, and only the Dungeon Master publishes Shared Battles (as ADR 0004 now puts it).

A share link is `?battle=<Battle ID>#key=<Battle Key>`. Only someone holding the whole link can read the Shared Battle. Every message from the Dungeon Master to Players is sealed with AES-256-GCM under the Battle Key, with a fresh random 96-bit IV, so the relay and Cloudflare forward bytes they can't read. The Battle Key travels in the fragment, which browsers never send to a server. The Battle ID stays in the query, because the relay routes on it.

## Threat model

In scope:

- **(b)** Someone who sees a Battle ID (a screen share, a glance, a log) can't read the Shared Battle. The interface shows only the Battle ID's first 12 characters, and never shows the Battle Key.
- **(c)** The relay, Cloudflare and its logs see only ciphertext, and never the key.
- **(e)** Finding a value the relay accepts for a Battle ID is infeasible, even with Grover's algorithm.

Already covered: **(a)** guessing a Battle ID, and **(d)** recording traffic now to decrypt later, since Cloudflare negotiates hybrid post-quantum TLS (X25519 with ML-KEM) and the encryption here sits inside it.

Out of scope: per-Player invitations and revoking one Player (Stop Sharing, then share again, revokes everyone); a malicious relay replaying an old sealed message, which only shows stale state; and hiding the key from a Player's address bar, where it stays so Players can pass the link on.

## Design

From the Dungeon Master's 256-bit secret, which never leaves their device, HKDF-SHA-256 (empty salt) derives two independent 256-bit values:

- **The Battle Key** (`info = "dnd-battle-tracker shared-battle key v1"`): the AES-256-GCM key, which only share links carry.
- **The proof** (`info = "dnd-battle-tracker dungeon-master proof v1"`): what the Dungeon Master shows the relay, in the WebSocket subprotocol, to publish.

The **Battle ID** is the proof's full SHA-256: 52 Crockford base32 characters. The relay checks a proof by hashing it, with nothing stored, as in ADR 0001.

The relay must not see the secret: the secret derives the Battle Key, so a relay that saw it could read every Shared Battle, against (c). That is why the Battle ID hashes a proof derived from the secret, and not the secret itself. A proof is no use for reading a Shared Battle, and no use for forging one either: a message not sealed with the Battle Key fails GCM authentication on every Player's device. A leaked proof (for instance, in a request log that keeps the `Sec-WebSocket-Protocol` header, issue #109) lets its holder take the publishing connection from the Dungeon Master and send bytes no Player can open, so Players see that they can't read the Battle until the Dungeon Master reconnects. That is denial of service, and nothing more.

The relay's own control messages (`snapshot-request`, `dungeon-master-away`, `moved`) stay plaintext JSON text frames: they carry nothing about the Battle. The relay closes a Dungeon Master connection that sends a text frame, so a Battle in plaintext never passes through it. Its size limit, and the Dungeon Master client's, apply to the ciphertext.

The autosave keeps the secret, as before, so the link stays the same across reloads, Suspend and Resume. A loaded battle file doesn't keep it (ADR 0007). Stop Sharing abandons the secret and its key.

## Why this is quantum-resistant without ML-KEM or ML-DSA

- AES-256 keeps about 128 bits of security against Grover's algorithm, the accepted post-quantum level. The same holds for the 256-bit preimage resistance of SHA-256 that protects the Battle ID against a forged proof (e).
- The Battle Key travels inside the link, so there is no key exchange to protect: **no ML-KEM is needed**.
- Only the Dungeon Master publishes (ADR 0004 extends this to Controllers' intents). The relay authenticates them by the proof's hash, and Players by AES-GCM's tag, which only a holder of the Battle Key can produce: **no ML-DSA is needed**.

A missing post-quantum key exchange or signature scheme here is deliberate, not a gap.

## Considered Options

- **Battle ID as the secret's SHA-256, with the secret sent to the relay** (as in ADR 0001): rejected, because the Battle Key is derived from the secret, so the relay would hold the key to every Shared Battle.
- **A Battle Key generated separately and saved beside the secret**: rejected, because it changes the saved battle file for no gain over deriving it.
- **A fallback to plaintext for old links**: rejected. The relay refuses old 12-character Battle IDs, and a Player who opens an old link, or a link with no key, is told it is out of date.

## Consequences

- Old share links stop working. A Battle saved with an old 128-bit secret loads not shared, and gets a new 256-bit secret, and so a new link, the next time it is shared.
- A share link is a bearer link: anyone holding it can read the Shared Battle, and Players can pass it on without the Dungeon Master.
- A Player whose key can't open a message drops it and sees "Can't read this Battle — check your link"
- The Battle Key is in the Dungeon Master's share popover only behind Copy link and the link's address. The popover shows `…?battle=XXXX-XXXX-XXXX#•••`.
