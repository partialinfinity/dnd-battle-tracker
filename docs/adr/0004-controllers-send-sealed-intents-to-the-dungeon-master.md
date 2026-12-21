# Controllers send sealed intents to the Dungeon Master

_Partly superseded by ADR 0008_: display-name spoofing and one Controller's intents over many connections are now remedied, and "There's no kick" is accepted again with Stop Sharing, then Start Sharing, as its remedy.

Supersedes, in ADR 0001, "only the Dungeon Master may publish" and "hidden Creatures never leave [the Dungeon Master's device]". Supersedes, in ADR 0003, its reliance on that rule for "no ML-DSA". It also narrows 0003's out-of-scope item "revoking one Player". The rest of both ADRs stands. The relay stores nothing and holds no key. Late joiners get a snapshot from the Dungeon Master. The Dungeon Master's device builds the Shared Battle. Reading it stays bearer: anyone holding the link can read it.

The Dungeon Master can grant a Player **Control** of Creatures. The Player who holds Control is the **Controller**, and they can edit those Creatures from their own device. The Dungeon Master's device stays the only authoritative copy, and only it publishes Shared Battles. A Controller never publishes. They send **intents** upstream: named edits from a closed list. The Dungeon Master's client checks each one against Control at the moment it's applied, and applies it with the same state-manager functions its own buttons use. Two exceptions: Down and Stabilize act on one Creature alone (`downOneCreature`, `stabilizeOneCreature`), because the Dungeon Master's own buttons also change every selected Creature; and a name has no Dungeon Master edit, so `renameCreature` is new, as is `releaseControl`, which ends Control as `revokeControl` does and tells the Dungeon Master who released it. Controllers can't edit while the Dungeon Master is away or the Battle is Suspended. Nothing queues.

## Design

- **Player identity:** each Player device makes a 256-bit random **Player key** for each Battle ID and keeps it in `localStorage`. Its **Player ID** is SHA-256(Player key). Control is granted to a Player ID.
- **Hello:** {Player key, counter, display name}, sealed under the Battle Key and sent to the Dungeon Master only. It's re-sent on every connect and every time the Dungeon Master comes back. It carries no Player ID: the Dungeon Master computes the ID as SHA-256(Player key), so a hello can't claim an ID that doesn't match its key. A different key is simply a different Player, holding no Control.
- **Intents:** sealed twice. The outer seal is the Battle Key over {Player ID, inner}, so the relay sees no stable pseudonym. The inner seal is the Player key over {counter, intent}. The Dungeon Master drops anything with a counter at or below its high-water mark for that Player. The high-water mark becomes max(saved mark, hello counter), so a replayed old hello can't lower it.
- **Relay:** forwards a Player's binary frames, unchanged, to the Dungeon Master's connection only. Text frames come from the relay and binary frames from Players, and a Player sending text is closed with 1003. Limits: 16 KiB, and 5 messages a second per Player connection. When the Dungeon Master is away, the relay drops the frame and replies `dungeon-master-away`. There are no acknowledgements. A bad frame is dropped silently.
- **Controller-only detail:** the `battle` message, still sealed under the Battle Key, carries `controllers`. It maps each Player ID to a part sealed with AES-256-GCM under HKDF-SHA-256(Player key, `info = "dnd-battle-tracker controller view v1"`). A part holds the Controller's whole Creatures, hidden ones included but never the real name behind an Alias. It also holds the real turn when the Creature whose turn it is belongs to them and is hidden. An entry set to `null` means "Control held, key not yet known". The Player keeps showing their last part. A missing entry means Control has ended.
- **What the Dungeon Master saves:** `controllerId` on each Creature, and {Player ID → high-water mark, display name} for each Controller. Until the next turn, the same for each Controller who released Control of a Creature (`releases`), so **Give back** grants it again without letting the release replay. Player keys are never saved, in the battle file or in autosave. The Dungeon Master holds them in memory, learned from the hello.

## Threat model

In scope:

- **(f) A malicious Controller** can't:
  - touch a Creature they don't Control
  - do anything Battle-wide
  - remove a Creature, or show or hide one
  - see the real name behind an Alias
  - see a hidden Creature, or a hidden turn, that isn't theirs
  - replay their own messages

  Their text (names, notes and spell descriptions) is untrusted. It's checked against the same limits as the Dungeon Master's forms and rendered as plain text. Where a form sets no limit, as for a Creature's name, the intent has its own: a name is trimmed, never blank, and at most 100 characters (`MAX_CREATURE_NAME_LENGTH`); a spell's name the same (`MAX_SPELL_NAME_LENGTH`); a note trimmed, never blank, and at most 1,000 (`MAX_NOTE_LENGTH`); a spell's description trimmed, at most 1,000 (`MAX_DESCRIPTION_LENGTH`), and none when blank. A note is found by its id on the target Creature alone. A Recharge roll is rolled on the Controller's device and must be a whole number from 1 to 6; the Dungeon Master applies only the first answer to a prompt still pending, from either of them. The roll is taken on trust, as a Limited Use's count is: a modified client could always send 6, which is no more than restoring the use outright. An ability's name and description have a spell's limits, and its SRD monster id is at most 100 characters and only ever looked up through `src/srd`, which encodes it into the request path. Legendary Actions and Legendary Resistance are the Dungeon Master's alone: no intent adds, changes, uses, removes or puts one back, and no Player's part carries them.
- **(g) Link holders, including anyone a Player passes the link to,** can't act as a Controller. Control is bound to a Player ID, whose key lives only in that Controller's `localStorage`. Neither the link nor the battle file carries it. Link holders can appear on the roster, which keeps at most 50 non-Controllers and drops the oldest first. Junk frames are bounded by the relay's limits.
- **(h) The relay acting alone** gains nothing new. It can drop a Player's frames, which is denial of service. It can't replay them, because of the counter, and it can't forge or read them, because it has no Battle Key.

Accepted:

- **Abuse of allowed edits.** A Controller can make any edit on the list to their own Creatures, such as maxing HP or setting initiative to 99. That's a problem for the table. The remedy is Revoke Control, after which their intents are dropped silently. There's no kick.
- **Display-name spoofing.** A link holder can take the display name of a real Player to get granted Control. Display names never authorise anything. A short Player ID suffix shows when names clash, and the Dungeon Master is at the table to check out loud.
- **What the Controllers' parts show.** Link holders see the Player IDs, how many Controllers there are, the size of each part, and when a part changes. A part that grows can hint that a Controller was just granted a hidden Creature. The relay sees only the total size of the frame. There's no padding.

Out of scope:

- **The relay, or Cloudflare, working with a link holder.** Together they can open a hello and take a Player key, and then act as that Controller. The secrecy of a Player key rests on the Battle Key. This is a classical attack, not a quantum one, and closing it needs a key exchange with the Dungeon Master (see Considered Options).
- **Revoking one Player's ability to read.** Revoke Control removes one Player's Control. Reading stays bearer: Stop Sharing, then share again, still revokes everyone.

## Why this is still quantum-resistant

The Player key gives AES-256-GCM, and HKDF-SHA-256 derives the key for parts. The Player ID gets SHA-256 preimage resistance. Each keeps about 128 bits of security against Grover's algorithm, as in ADR 0003. The Dungeon Master is the only one who verifies a Player, and already holds the authority, so a symmetric key proves who a Player is: **no ML-DSA is needed**. Revisit this if anyone other than the Dungeon Master ever has to verify a Player. The hello carries the Player key under the Battle Key, with no key exchange. That is the gap named under Out of scope, and it's a choice, not an oversight.

## Considered Options

- **ML-DSA signatures from Players:** rejected. Only Chrome has them natively, from a draft that isn't on the W3C standards track. Other browsers would need an unaudited library. Each signature is 2.4 KB or more. And they would buy nothing while the Dungeon Master is the only verifier.
- **Ed25519 or ECDSA:** rejected, because Shor's algorithm breaks them.
- **ML-KEM to the Dungeon Master in Web Crypto,** to protect the hello: rejected. Only Firefox Nightly has it, behind a pref. Revisit when Chrome, Firefox and Safari all ship it natively.
- **ML-KEM from `@noble/post-quantum`:** rejected. It isn't independently audited, it isn't constant-time, and it adds bundle size for every Player.
- **Sending replacement Creature state instead of intents:** rejected. It would undo edits made at the same moment, and it would be built from an incomplete Shared Battle.
- **The relay routing parts to individual Players:** rejected. The relay would have to know which connection belongs to which Player, and that gives back the stable pseudonym the outer seal hides.
- **The relay keeping state** (Durable Object persistence): rejected. It could only check Player messages if it held Player keys, which breaks ADR 0003 (c). It can't defend against its own replays. And its only use, queuing edits while the Dungeon Master is away, is ruled out.
- **Saving Player keys in the battle file:** rejected. Anyone given the file could quietly act as any Controller while the real Dungeon Master keeps running. Taking over as Dungeon Master is visible, because the older tab suspends itself. The hello already brings the key back on every connect.

## Consequences

- Holding the battle file is no more powerful than before: you can act as the Dungeon Master, visibly, but not as a Controller. A loaded Battle file brings no Control with it (ADR 0007).
- After the Dungeon Master reloads or resumes, each Controller's part is `null` until their hello arrives. Their intents are dropped until then.
- Player identity can't be moved between devices. A new device, or cleared site data, is a new Player, and the Dungeon Master grants Control again.
- Stop Sharing clears every `controllerId` and every saved Controller.
- A Player that sends a text frame is closed with 1003. This replaces the "Players send nothing" (1008) branch.
- Two tabs of one Player can race on the counter, and the losing message is dropped. We accept that.
