# D&D Battle Tracker

An initiative and combat tracker for D&D 5e: you run the fight, it keeps the count.

[![Deploy](https://github.com/partialinfinity/dnd-battle-tracker/actions/workflows/deploy.yml/badge.svg)](../../actions/workflows/deploy.yml)
[![Latest release](https://img.shields.io/github/v/release/partialinfinity/dnd-battle-tracker)](../../releases/latest)
[![License: MIT](https://img.shields.io/github/license/partialinfinity/dnd-battle-tracker)](LICENSE)

**[Open the Battle Tracker](https://dnd-battle-tracker.partial.workers.dev/)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/readme-scenes.spec.ts/hero-dark.png">
  <img alt="Round 2 in a black dragon's lair: the Mage's card is marked NOW with its spells, the Adult Black Dragon is cued to take a Legendary Action, and Wellby is UP NEXT." src="test/__screenshots__/readme-scenes.spec.ts/hero-light.png">
</picture>

## Features

### Everyone can see whose turn it is

Share a link and your Players follow the fight on their own phones: whose turn it is now, and whose is next. They see how hurt a Creature looks ("Damaged"), never its hit points, and only the name you give it: the dragon is just "Something under the water" until you say otherwise.

Hand a Player their own character and it's theirs to run. They track its hit points, conditions and spell slots from their phone, and you see every change on yours.

<table>
<tr>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/readme-scenes.spec.ts/share-player-dark.png">
  <img alt="A Player's phone: NOW Mage, UP NEXT Wellby, with each Creature's health as a word and the dragon under its Alias, Something under the water." src="test/__screenshots__/readme-scenes.spec.ts/share-player-light.png">
</picture>
<p align="center"><sub>A Player, following along</sub></p>
</td>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/readme-scenes.spec.ts/share-controller-dark.png">
  <img alt="Alice's phone: Morwen's card is marked Yours, with her hit points, Poisoned, spell slots and spells, ready to edit." src="test/__screenshots__/readme-scenes.spec.ts/share-controller-light.png">
</picture>
<p align="center"><sub>A Player running Morwen</sub></p>
</td>
</tr>
</table>

Everything you send is encrypted in your browser with a key that lives only in the link, so the relay passing it along can't read a word.

### Spells, with the rules right there

From **Spells & Abilities** in a card's toolbar, give a Creature its spell slots, its spells per day and its cantrips, then tap a spell as it's cast. One that uses a Reaction, cast on another Creature's turn, marks its Reaction too. Open one to see your own note ("Saved for when they bunch up on the causeway.") above the full SRD 5.2 text, fetched once and kept for when you're offline. Tapped the wrong one? Undo it until the turn moves on.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/readme-scenes.spec.ts/spells-dark.png">
  <img alt="The Mage's Fireball open: 4th level, 2/day, the Dungeon Master's note, then its components and SRD description." src="test/__screenshots__/readme-scenes.spec.ts/spells-light.png">
</picture>

### Monsters that don't forget their tricks

When the dragon's turn comes round with its Acid Breath spent, the tracker asks for the d6. As each other Creature's turn ends, it reminds you the dragon can still act: take a Legendary Action, or Skip. Add an SRD monster and its Recharge abilities, Legendary Actions and Legendary Resistance come with it, and your Players never see them.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/readme-scenes.spec.ts/monsters-dark.png">
  <img alt="The Adult Black Dragon's turn: Acid Breath is spent and recharges on a 5–6, with Roll d6 and Not now, above its purple Legendary block." src="test/__screenshots__/readme-scenes.spec.ts/monsters-light.png">
</picture>

### From empty table to round one in a minute

Type a name or search the SRD monsters, and give initiative and hit points as dice ("1d20+2", "2d6"). Add five goblins at once. Monsters bring their initiative bonus, so Roll the rest rolls for everyone you haven't typed a number for.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="test/__screenshots__/readme-scenes.spec.ts/setup-dark.png">
  <img alt="Before the Battle starts: the party's initiative typed in, the Mage and the Adult Black Dragon waiting with initiative bonuses of +2 and +12, and Roll the rest." src="test/__screenshots__/readme-scenes.spec.ts/setup-light.png">
</picture>

### And also…

- Works offline, installs as an app, and comes as a single-file Offline Download.
- Saves as you go, and saves and loads Battles to carry a fight into next session. A Battle saved by an older version loads in a newer one, and a damaged autosave is set aside for you to download, never lost.
- Conditions and notes, with how long they've lasted.
- Each Creature's Reaction, which comes back as its turn starts, and is marked by a Reaction spell or ability.
- The round, and how long the fight has taken.
- Select several Creatures and damage, down or hide them in one go.
- Keyboard shortcuts, for Next turn and more.
- Light and dark themes, and a layout made for phones.

## Get started

**Open the Battle Tracker**, at the top of this page, opens the Hosted app in your browser. Once you've opened it, it works without an internet connection. If your browser supports it, [install it as an app](https://support.google.com/chrome/answer/9658361) to open it like any other.

You can also download the Offline Download from a [release](../../releases): the file `dnd-battle-tracker.html` under **Assets**. It's the whole app in one file, so open it in a browser, for example by double-clicking it, with no internet and no server. Sharing a Battle with your Players needs the Hosted app.

> [!TIP]
> If a saved Battle no longer loads, download the release it was saved with from [all releases](../../releases), and open it there.

<details>
<summary>Releases by the original author</summary>

Earlier releases are on the [original D&D Battle Tracker's releases page](https://github.com/Paul-Ladyman/dnd-battle-tracker/releases). For those, download `dnd-battle-tracker.zip` under **Assets**, unzip it and open `index.html` in a browser. For older ones, download and open the `dnd-battle-tracker.html` file directly.

</details>

## Why this exists

I enjoyed using Paul Ladyman's original [D&D Battle Tracker](https://github.com/Paul-Ladyman/dnd-battle-tracker), but I wanted to change how it looks, make it easier to tell whose turn it is, and let Players manage their own characters. I also wanted to bring it up to the D&D 5e 2024 rules, move its back end to Cloudflare, and add a whole lot of new features. The original author's motivation is in the [original README](https://github.com/Paul-Ladyman/dnd-battle-tracker#motivation).

## Run your own

You can run your own copy for free on Cloudflare's Workers Free plan. Fork this repository, connect a Cloudflare account, and add one secret and two variables: from then on every merge to `main` deploys and releases, with a preview for each pull request. The steps are in [Self-hosting](docs/self-hosting.md).

## How it works

The Battle Tracker is a web app that runs entirely in your browser and keeps your Battle there. A small Cloudflare Worker serves it, and relays a Shared Battle to your Players, encrypted so the relay can't read it. The details, with diagrams, are in [How the Battle Tracker works](docs/architecture.md).

## Contributing

Bug reports, ideas and feedback are welcome as [issues](../../issues). To change the code, see [Contributing](CONTRIBUTING.md).

## License and credits

- This project is a fork of the original [D&D Battle Tracker](https://github.com/Paul-Ladyman/dnd-battle-tracker) created by [Paul Ladyman](https://github.com/Paul-Ladyman). All credit for the original application, its design and its features goes to him. It's offered under the [MIT license](LICENSE), and this project keeps his copyright notice and license.
- This work includes material from the [System Reference Document 5.2](https://www.dndbeyond.com/srd) ("SRD 5.2") by Wizards of the Coast LLC, licensed under the [Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/legalcode). Monsters and spells come from [dnd5eapi](https://www.dnd5eapi.co/), used under its [MIT license](https://github.com/5e-bits/5e-srd-api/blob/main/LICENSE.md), and monster initiative bonuses from [Open5e](https://open5e.com/).
- This application is not affiliated with, endorsed, sponsored, or specifically approved by Wizards of the Coast LLC.

<details>
<summary>Icons and fonts</summary>

Icons:

- [Lucide](https://lucide.dev/) icons, used under the [ISC license](https://lucide.dev/license).
- Two icons from [game-icons.net](https://game-icons.net/), used under the [Creative Commons 3.0 BY license](https://creativecommons.org/licenses/by/3.0/):
  - [Dice twenty faces twenty](https://game-icons.net/1x1/delapouite/dice-twenty-faces-twenty.html) by [Delapouite](https://delapouite.com/)
  - [Dragon head](https://game-icons.net/1x1/lorc/dragon-head.html) by [Lorc](https://lorcblog.blogspot.com/)

Fonts, which ship with the app under the [SIL Open Font License 1.1](https://openfontlicense.org/) (see `src/assets/fonts`):

- [Fraunces](https://github.com/undercasetype/Fraunces) by Undercase Type
- [Source Sans 3](https://github.com/adobe-fonts/source-sans) by Paul D. Hunt for Adobe

</details>
