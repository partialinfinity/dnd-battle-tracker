> **PROTOTYPE, throwaway** (Feature showcase ticket, #184). Three README showcase layouts, same four features and the same "And also…" list, so only the structure differs.
> [A: Stacked](PROTOTYPE-showcase-A.md) · **B: Side by side** · [C: One round](PROTOTYPE-showcase-C.md)
> Switch GitHub between light and dark (Settings → Appearance) to see the `<picture>` pairs swap.

# D&D Battle Tracker

An initiative and combat tracker for D&D 5e: you run the fight, it keeps the count.

**[Open the Battle Tracker](https://dnd-battle-tracker.partial.workers.dev/)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/mid-round-dark.png">
  <img alt="A Battle in round 2: Goblin #1's card is marked NOW with its spells open, and Goblin #2 is marked UP NEXT on the initiative line." src="test/__screenshots__/visual.spec.ts/mid-round-light.png">
</picture>

## Features

<table>
<tr>
<td width="62%">

**Everyone can see whose turn it is.** Share a link and your Players follow the fight on their own phones: whose turn is now and whose is next. They see how hurt a monster looks, never its hit points, and nothing you've hidden. Hand a Player their own character and they track it themselves.

It's encrypted in your browser with a key that only lives in the link, so the relay can't read a word.

</td>
<td width="38%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/player-live-phone-dark.png">
  <img width="240" alt="A Player's phone following the Battle: NOW Goblin #1, UP NEXT Goblin #2, with health shown as Damaged, Injured and Badly injured." src="test/__screenshots__/visual.spec.ts/player-live-phone-light.png">
</picture>
</td>
</tr>
<tr>
<td width="38%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/phone-spell-details-dark.png">
  <img width="240" alt="Fireball's details on a phone: the DM's note, then its SRD text, with Change and Remove." src="test/__screenshots__/visual.spec.ts/phone-spell-details-light.png">
</picture>
</td>
<td width="62%">

**Spells, with the rules right there.** Spell slots, once-a-day spells and cantrips live on the card: tap one as it's cast, and undo it until the turn moves on. Open it for your own note above the full SRD 5.2 text, kept on your device for when you're offline.

</td>
</tr>
<tr>
<td width="62%">

**Monsters that don't forget their tricks.** A spent Fire Breath asks for its d6 when its turn comes round. Legendary Actions wait on the card, and as each other turn ends you get a nudge: take one, or Skip. Add an SRD monster and they come with it.

</td>
<td width="38%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/phone-recharge-prompt-dark.png">
  <img width="240" alt="On a phone, Goblin #1's turn opens with a prompt: Fire Breath is spent and recharges on a 5–6, with Roll d6 and Not now." src="test/__screenshots__/visual.spec.ts/phone-recharge-prompt-light.png">
</picture>
</td>
</tr>
<tr>
<td width="38%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/phone-add-creature-dark.png">
  <img width="240" alt="The Add Creature sheet on a phone: name or SRD monster search, with dice in the Init and HP fields and a quantity." src="test/__screenshots__/visual.spec.ts/phone-add-creature-light.png">
</picture>
</td>
<td width="62%">

**From empty table to round one in a minute.** Search the SRD monsters or type a name, give initiative and hit points as dice, and add five goblins at once. Roll the rest of the initiative in one go.

</td>
</tr>
</table>

**And also:** works offline, installs as an app, and comes as a single-file Offline Download · saves as you go, and saves and loads Battles · conditions and notes, with how long they've lasted · the round and the time elapsed · Aliases, so the Ghost can be "Mysterious glowing shape" · act on several Creatures at once · keyboard shortcuts · light and dark themes.

## Get started

_(rest of the README…)_
