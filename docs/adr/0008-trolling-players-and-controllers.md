# Trolling Players and Controllers: what's remedied and what stays accepted

_Supersedes part of ADR 0004_: "Display-name spoofing" and "There's no kick", under Accepted.

A link holder, a Player or a Controller can make the table's life harder without breaking any rule of ADR 0004. This records which of those the app now stops, and which it leaves to the Dungeon Master, with the remedy they already have.

## Remedied

- **Display-name spoofing.** A link holder could take a real Player's display name to get granted Control. The short Player ID suffix showed only when two names were exactly the same, so a hidden character or a look-alike letter, such as a Cyrillic "а", got past it. Now:
  - The Dungeon Master's device ignores a display name in a hello that holds a control or format character (`\p{Cc}`, `\p{Cf}`), a line break or a tab, and treats that Player as unnamed. The joiner that emoji are built from is kept. A Player's own name field takes the same characters out as they type.
  - Wherever the Dungeon Master picks a Player, the label carries the Player ID suffix, whether or not names clash: the Players panel and a card's Controller pill. Look-alike names then differ where it counts, with no list of look-alike characters to keep up to date.
- **One Controller sending intents over many connections.** The relay limits each Player connection to 5 messages a second, but one address may hold 10 Player connections, all with the same Player key. The Dungeon Master's device applies at most 5 intents a second for each Player ID (`src/sharing/intentRate.ts`), and drops the rest silently, like any other refused intent. They're counted once an intent opens and its Player ID is known, before it's checked against Control, and a dropped one doesn't raise the Player's high-water mark. Nothing is saved. 5 a second is well above how fast a person clicks, so no Controller is told.

## Accepted again, with the remedy that already exists: Stop Sharing, then Start Sharing

Start Sharing makes a new Battle Secret, so a new Battle ID, Battle Key and proof, and Stop Sharing clears every Controller (ADRs 0003 and 0004). The Dungeon Master sends the new link to the Players they want, by hand, and grants Control again. This covers:

- a leaked link, or a link holder who trolls or holds Player slots: there's no kick
- roster churn: link holders filling the 50-entry roster with new Player keys, or about 5 addresses holding every Player slot at the relay
- blocking a Player identity: a Player key costs nothing to make, so a block list would stop no one determined
- a stolen proof moving the real Dungeon Master away. It can't read or forge a Battle, and a challenge-response proof would need the relay to store state (ADR 0001).

**Abuse of allowed edits** is accepted again, too. The edits stay on the Controller's own Creatures, in plain sight, and limits would block real play, such as temporary HP or homebrew. Revoke Control is the remedy.

## Considered Options

- **An automatic Replace Link,** sending the new link to the Players kept: rejected. It would hand the link to a compromised Player's or Controller's device as well. Re-sharing by hand is simpler, and the Dungeon Master decides who gets the link outside the app.
- **A list of look-alike characters to refuse or fold together:** rejected. It is never complete, and the suffix already tells look-alikes apart.
- **A kick, or a block list of Player IDs:** rejected. A new Player key costs nothing, so neither stops anyone who means it. Stop Sharing, then Start Sharing, does.

## Consequences

- Every label the Dungeon Master picks a Player by is a little longer.
- A Player whose name holds a hidden character shows as Unnamed Player, with their suffix, until they rename themselves.
