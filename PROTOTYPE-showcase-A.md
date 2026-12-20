> **PROTOTYPE, throwaway** (Feature showcase ticket, #184). Three README showcase layouts, same four features and the same "And also…" list, so only the structure differs.
> **A: Stacked** · [B: Side by side](PROTOTYPE-showcase-B.md) · [C: One round](PROTOTYPE-showcase-C.md)
> Switch GitHub between light and dark (Settings → Appearance) to see the `<picture>` pairs swap.

# D&D Battle Tracker

An initiative and combat tracker for D&D 5e: you run the fight, it keeps the count.

**[Open the Battle Tracker](https://dnd-battle-tracker.partial.workers.dev/)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/mid-round-dark.png">
  <img alt="A Battle in round 2: Goblin #1's card is marked NOW with its spells open, and Goblin #2 is marked UP NEXT on the initiative line." src="test/__screenshots__/visual.spec.ts/mid-round-light.png">
</picture>

## Features

### Everyone can see whose turn it is

Share a link and your Players follow the fight on their own phones: the turn order, whose turn is now and whose is next. They see how hurt a monster looks ("Badly injured"), never its hit points, and nothing you've hidden from them. Hand a Player their own character and they track its hit points, conditions and spells themselves, while you get on with the goblins.

Everything you send is encrypted in your browser with a key that only lives in the link, so the relay passing it along can't read a word.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/share-popover-dark.png">
  <img alt="The Share menu showing a Player Session link with Copy link, Resume and Stop sharing." src="test/__screenshots__/visual.spec.ts/share-popover-light.png">
</picture>

### Spells, with the rules right there

Give a Creature its spell slots, its once-a-day spells and its cantrips, then tap a spell as it's cast. Open one and you get your own note ("Saved for the bridge.") above the full SRD 5.2 text, fetched once and kept for when you're offline. Tapped the wrong one? Undo it until the turn moves on.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/spell-details-dark.png">
  <img alt="Fireball's details open on Goblin #1's card: the DM's note, then its level, components and SRD description." src="test/__screenshots__/visual.spec.ts/spell-details-light.png">
</picture>

### Monsters that don't forget their tricks

A dragon's Fire Breath asks for its d6 at the start of its turn. A lich's Legendary Actions wait on its card, and as each other Creature's turn ends the tracker nudges you: "Legendary Action?" Take one, or Skip. Add an SRD monster and its Recharge abilities, Legendary Actions and Legendary Resistance come with it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/legendary-dark.png">
  <img alt="Wellby's purple Legendary block cues a Legendary Action as Goblin #1's turn ends, with crowns for the pool and shields for Legendary Resistance." src="test/__screenshots__/visual.spec.ts/legendary-light.png">
</picture>

### From empty table to round one in a minute

Type a name or search the SRD monsters, and give initiative and hit points as dice ("1d20+2", "2d6"). Add five goblins at once. Roll the rest of the initiative in one go, and settle ties with a nudge up or down.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/round-0-dark.png">
  <img alt="Before the Battle starts: the Add Creature form with dice in the Init and HP fields, and Roll the rest for the two Creatures still missing initiative." src="test/__screenshots__/visual.spec.ts/round-0-light.png">
</picture>

### And also…

- Works offline, installs as an app, and comes as a single-file Offline Download.
- Saves as you go, and saves and loads Battles to carry a fight into next session.
- Conditions and notes, with how long they've lasted.
- The round, and how long the fight has taken.
- Aliases, so the Ghost can be "Mysterious glowing shape" to your Players.
- Select several Creatures and damage, down or hide them in one go.
- Keyboard shortcuts, for Next turn and more.
- Light and dark themes, and a layout made for phones.

## Get started

_(rest of the README…)_
