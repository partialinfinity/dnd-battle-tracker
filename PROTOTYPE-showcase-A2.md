> **PROTOTYPE, throwaway** (Feature showcase ticket, #184). Variant A again, with README-specific scenes: an encounter from the SRD (a Mage and an Adult Black Dragon), at 2x, no mask, and a Player beside a Controller. The images come from `test/PROTOTYPE-readme-scenes.spec.ts`.
> [A: Stacked](PROTOTYPE-showcase-A.md) · **A2: Stacked, README scenes** · [B: Side by side](PROTOTYPE-showcase-B.md) · [C: One round](PROTOTYPE-showcase-C.md)
> Switch GitHub between light and dark (Settings → Appearance) to see the `<picture>` pairs swap.

# D&D Battle Tracker

An initiative and combat tracker for D&D 5e: you run the fight, it keeps the count.

**[Open the Battle Tracker](https://dnd-battle-tracker.partial.workers.dev/)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/PROTOTYPE-readme-images/hero-dark.png">
  <img alt="Round 2 in a black dragon's lair: the Mage's card is marked NOW with its spells, the Adult Black Dragon is cued to take a Legendary Action, and Wellby is UP NEXT." src="docs/PROTOTYPE-readme-images/hero-light.png">
</picture>

## Features

### Everyone can see whose turn it is

Share a link and your Players follow the fight on their own phones: whose turn is now and whose is next. They see how hurt a monster looks ("Damaged"), never its hit points, and only the name you give it: the dragon is just "Something under the water" until you say otherwise.

Hand a Player their own character and it's theirs to run. They track its hit points, conditions and spell slots from their phone, and you see every change on yours.

<table>
<tr>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/PROTOTYPE-readme-images/share-player-dark.png">
  <img alt="A Player's phone: NOW Mage, UP NEXT Wellby, with each Creature's health as a word and the dragon under its Alias, Something under the water." src="docs/PROTOTYPE-readme-images/share-player-light.png">
</picture>
<p align="center"><sub>A Player, following along</sub></p>
</td>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/PROTOTYPE-readme-images/share-controller-dark.png">
  <img alt="Alice's phone: Morwen's card is marked Yours, with her hit points, Poisoned, spell slots and spells, ready to edit." src="docs/PROTOTYPE-readme-images/share-controller-light.png">
</picture>
<p align="center"><sub>A Player running Morwen</sub></p>
</td>
</tr>
</table>

Everything you send is encrypted in your browser with a key that only lives in the link, so the relay passing it along can't read a word.

### Spells, with the rules right there

Give a Creature its spell slots, its spells per day and its cantrips, then tap a spell as it's cast. Open one for your own note ("Saved for when they bunch up on the causeway.") above the full SRD 5.2 text, fetched once and kept for when you're offline. Tapped the wrong one? Undo it until the turn moves on.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/PROTOTYPE-readme-images/spells-dark.png">
  <img alt="The Mage's Fireball open: 4th level, 2/day, the DM's note, then its components and SRD description." src="docs/PROTOTYPE-readme-images/spells-light.png">
</picture>

### Monsters that don't forget their tricks

When the dragon's turn comes round with its Acid Breath spent, the tracker asks for the d6. As each other Creature's turn ends, it reminds you the dragon can still act: take a Legendary Action, or Skip. Add an SRD monster and its Recharge abilities, Legendary Actions and Legendary Resistance come with it, and your Players never see them.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/PROTOTYPE-readme-images/monsters-dark.png">
  <img alt="The Adult Black Dragon's turn: Acid Breath is spent and recharges on a 5–6, with Roll d6 and Not now, above its purple Legendary block." src="docs/PROTOTYPE-readme-images/monsters-light.png">
</picture>

### From empty table to round one in a minute

Type a name or search the SRD monsters, and give initiative and hit points as dice ("1d20+2", "2d6"). Add five goblins at once. Monsters bring their initiative bonus, so Roll the rest rolls everyone you haven't typed a number for.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/PROTOTYPE-readme-images/setup-dark.png">
  <img alt="Before the Battle starts: the party's initiative typed in, the Mage and the Adult Black Dragon waiting with +2 and +12, and Roll the rest." src="docs/PROTOTYPE-readme-images/setup-light.png">
</picture>

### And also…

- Works offline, installs as an app, and comes as a single-file Offline Download.
- Saves as you go, and saves and loads Battles to carry a fight into next session.
- Conditions and notes, with how long they've lasted.
- The round, and how long the fight has taken.
- Select several Creatures and damage, down or hide them in one go.
- Keyboard shortcuts, for Next turn and more.
- Light and dark themes, and a layout made for phones.

## Get started

_(rest of the README…)_
