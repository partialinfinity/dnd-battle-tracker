> **PROTOTYPE, throwaway** (Feature showcase ticket, #184). Three README showcase layouts, same four features and the same "And also…" list, so only the structure differs.
> [A: Stacked](PROTOTYPE-showcase-A.md) · [B: Side by side](PROTOTYPE-showcase-B.md) · **C: One round**
> Switch GitHub between light and dark (Settings → Appearance) to see the `<picture>` pairs swap.

# D&D Battle Tracker

An initiative and combat tracker for D&D 5e: you run the fight, it keeps the count.

**[Open the Battle Tracker](https://dnd-battle-tracker.partial.workers.dev/)**

## Features

Here's one fight, from an empty table to a goblin's turn.

**Set the table.** Search the SRD monsters or type a name, give initiative and hit points as dice, and add five goblins at once. Roll the rest of the initiative in one go, and settle ties with a nudge.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/round-0-dark.png">
  <img alt="Before the Battle starts: the Add Creature form with dice in the Init and HP fields, and Roll the rest for the two Creatures still missing initiative." src="test/__screenshots__/visual.spec.ts/round-0-light.png">
</picture>

**Share it with your table.** Your Players open a link and follow along on their phones, seeing whose turn it is and how hurt each monster looks, never its hit points. Hand a Player their own character and they track it themselves. It's encrypted with a key that only lives in the link, so the relay can't read it.

<table>
<tr>
<td width="70%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/mid-round-dark.png">
  <img alt="Your screen: Goblin #1's card marked NOW with its spells, and Goblin #2 UP NEXT." src="test/__screenshots__/visual.spec.ts/mid-round-light.png">
</picture>
<p align="center"><sub>Your screen</sub></p>
</td>
<td width="30%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/player-live-phone-dark.png">
  <img alt="A Player's phone: NOW Goblin #1, UP NEXT Goblin #2, with health shown as Damaged, Injured and Badly injured." src="test/__screenshots__/visual.spec.ts/player-live-phone-light.png">
</picture>
<p align="center"><sub>Your Players' phones</sub></p>
</td>
</tr>
</table>

**The goblin's turn.** Its Fire Breath is spent, so the turn opens by asking for a d6. It casts Fireball: tap it, and open it for your own note above the SRD 5.2 text. Got it wrong? Undo it until the turn moves on.

<table>
<tr>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/phone-recharge-prompt-dark.png">
  <img alt="Fire Breath is spent and recharges on a 5–6, with Roll d6 and Not now." src="test/__screenshots__/visual.spec.ts/phone-recharge-prompt-light.png">
</picture>
</td>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/phone-spell-details-dark.png">
  <img alt="Fireball's details: the DM's note, then its SRD text." src="test/__screenshots__/visual.spec.ts/phone-spell-details-light.png">
</picture>
</td>
</tr>
</table>

**As the turn ends,** the tracker nudges you that a Legendary Creature can act: take an action, or Skip. Its Legendary Actions and Legendary Resistance came with the SRD monster, and your Players never see them.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/visual.spec.ts/legendary-dark.png">
  <img alt="Wellby's purple Legendary block cues a Legendary Action as Goblin #1's turn ends." src="test/__screenshots__/visual.spec.ts/legendary-light.png">
</picture>

**And also…**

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
