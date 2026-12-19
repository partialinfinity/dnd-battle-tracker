# [D&D Battle Tracker](https://dnd-battle-tracker.partial.workers.dev/)

D&D Battle Tracker is an initiative and combat tracker tool for Dungeons & Dragons 5th Edition (D&D 5e). Track the initiative and status of all creatures involved in combat with this D&D combat tracker!

This project is maintained by partialinfinity. D&D Battle Tracker is a fast, modern combat tracker that works offline, shares battles privately with your players, and lets them manage their own creatures.

Bug reports, feature ideas and general feedback are welcome through [GitHub issues](https://github.com/partialinfinity/dnd-battle-tracker/issues/new).

## Use

The D&D Battle Tracker is a web application designed to run in a browser but does not require an internet connection.

First, [access the live D&D Battle Tracker](https://dnd-battle-tracker.partial.workers.dev/). The application will then be saved in your browser for offline use. If your mobile or desktop browser supports it you can install the Battle Tracker as a [Progressive Web App](https://support.google.com/chrome/answer/9658361?hl=en-GB&co=GENIE.Platform%3DDesktop) on your device so you can easily access it whenever you need to.

You can also download a specific release of D&D Battle Tracker and open it in your favourite browser, with no internet connection or server. This will be necessary if you have downloaded an in-progress battle that is no longer compatible with the live application:

* [Latest release](https://github.com/partialinfinity/dnd-battle-tracker/releases/latest)
* [All releases](https://github.com/partialinfinity/dnd-battle-tracker/releases)
* [Earlier releases by the original author](https://github.com/Paul-Ladyman/dnd-battle-tracker/releases)

For this project's releases, download the file `dnd-battle-tracker.html` under Assets and open it in a browser, for example by double-clicking it. It is the whole app in one file. Sharing a battle with players isn't available in the downloaded file: use the live application for that.

For the original author's releases, download the file `dnd-battle-tracker.zip` under Assets, unzip it and open the file `index.html` in a browser. For older releases you can download and open the `dnd-battle-tracker.html` file directly.

## Motivation

The original author, Paul Ladyman, started the D&D Battle Tracker as a new DM who was frequently making mistakes during combat, such as:

* Forgetting whose turn it was or skipping a creature's turn altogether.
* Forgetting what conditions creatures were under.
* Doing maths wrong when applying damage to creatures (!)

It was clear that some automation would be helpful. There were a number of browser-based combat trackers out there when he wrote this, in no particular order:

* [D&D Beyond](https://www.dndbeyond.com/combat-tracker)
* [Avrae](https://avrae.io/) (Discord bot usable in the browser)
* [Aide D&D](https://www.aidedd.org/en/online-assistant/)
* [Kastark](https://kastark.co.uk/rpgs/encounter-tracker/)
* [Donjon](https://donjon.bin.sh/5e/initiative/)
* [Shieldmaiden](https://shieldmaiden.app/) (Previously Harmless Key)
* [Improved Initiative](https://improvedinitiative.app/)
* [Kassoon](https://www.kassoon.com/dnd/combat-tracker/)
* Orc Pub, [replaced by Dungeon Master's Vault](https://www.dungeonmastersvault.com/help/faq-about-orcpub-and-dungeonmastersvault/) (though seemingly without a combat tracker)
* Full VTTs like [D&D Beyond Maps](https://www.dndbeyond.com/games), [Roll20](https://app.roll20.net/sessions/new), [Fantasy Grounds](https://www.fantasygrounds.com/), [Owlbear Rodeo](https://www.owlbear.rodeo/), [Foundry](https://foundryvtt.com/), [Forge](https://forge-vtt.com/)
* [HeroMuster](https://encounters.heromuster.com/)
* [5e Tools](https://5e.tools/dmscreen.html) (click the add button then go to Special and add the Initiative Tracker. Player view also available)
* [DM Tools](https://dm.tools/tracker)
* [Role Generator](https://www.rolegenerator.com/en/module/initiative-tracker)
* [Dungeons & Dragons Battle Tracker](https://battletracker.jazzsequence.com/bad84fad-19ba-2e17-3a6f360ea05c)
* [DnD Combat Tracker](https://santiagoclv.github.io/dnd-combat-tracker/)
* [DnD Combat Tracker](https://dnd.achim-strauss.net/)
* [Monstrous Initiative Tracker](https://brewchetta.github.io/monstrous-initiative-tracker/)
* [Warforged 5e](https://warforged5e.com/)
* [Table Mimic](https://tablemimic.com/initiative/)

Many of these systems are very feature rich and aim to provide tools beyond the combat tracker itself, which is great. However that does mean that they come with a learning curve and several are gated-off behind login screens.

The D&D Battle Tracker simply aims to automate the process of tracking combat using a pen and paper. It attempts to do this in a way that is as straight-forward and easy to use as possible. As such it does not do things like provide custom character creation tools, battle map creation tools or provide content from the Player's Hand Book. Instead it focuses on automating the smaller things that are prone to error and often distract a DM from the combat itself.

## Features

* Core DM features work entirely offline.
* Create a list of creatures who are involved in combat by adding a name, initiative score and health points for each one.
* Track creature status pre- and post-battle so active conditions carry into battle and persist when its over.
* Automatically order creatures by their initiative.
* Keep track of whose turn it is as combat progresses as well as what the current round is and how long combat has lasted.
* Keep track of creature conditions and any additional notes and how long they have been applied.
* Make it obvious when conditions or notes have been applied to help the DM not to forget to take them into account.
* Provide links to D&D Beyond's list of condition descriptions and monsters.
* Manage the health points of enemy creatures or NPCs allowing HP to be added and removed whilst supporting adding PCs to the creature list without HP.
* Allowing creatures to be killed/made unconscious and making it obvious to the DM that this has happened.
* Track a creature's spells on its card: spell slots by level, Limited Uses (per day, per rest or Recharge) and at will spells. Tap a spell to use it, and undo the last use or removal until the turn moves. A spell's details show what you typed about it, then its SRD text, looked up on each device when first opened and kept there for offline use; hover with a mouse to preview them.
* Track abilities that aren't spells, such as a dragon's Fire Breath, as Limited Uses: a Creature made from an SRD monster starts with its Recharge and per-day abilities, and the add search offers the rest of them. When Next turn starts a Creature's turn, each spent Recharge asks for a d6 roll, with Roll d6 and Not now; a Player who Controls the Creature sees it too.
* Track Legendary Actions and Legendary Resistance, for the Dungeon Master only, in a purple block on the card: crowns for the Legendary Action pool, shields for Legendary Resistance, and each action a button showing its cost. An action taken "once until its next turn" is hatched until then, and tapping it again takes it back. The pool refills when Next turn starts the Creature's turn. A Creature made from an SRD monster starts with its Legendary Actions and its Legendary Resistance out of its lair; Players never see either.
* During another Creature's turn, each Creature that can take a Legendary Action is cued on its card ("When Borin's turn ends: Legendary Action?", with Skip) and named in a purple "Can act" note under Next turn, in initiative order. Taking an action or pressing Skip clears the cue until the next turn; it never stops the turn moving on.
* Creatures can be added to or removed from the list at any time, even after combat has started.
* Save and load battles in case they continue into another session.
* Share your battle with your players so they can see the initiative order and follow along. Requires internet access. Sharing runs through a relay on Cloudflare that stores nothing about the battle.

## License and Credits

* This project is a fork of [Paul-Ladyman/dnd-battle-tracker](https://github.com/Paul-Ladyman/dnd-battle-tracker), the original D&D Battle Tracker created by [Paul Ladyman](https://github.com/Paul-Ladyman). All credit for the original application, its design and its features goes to him. It is offered for use under the terms of the [MIT license](LICENSE), and this project keeps his copyright notice and license.
* This work includes material from the [System Reference Document 5.2](https://www.dndbeyond.com/srd) ("SRD 5.2") by Wizards of the Coast LLC. The SRD 5.2 is licensed under the [Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/legalcode). Monsters and spells are provided by [dnd5eapi](https://www.dnd5eapi.co/), used under the terms of its [MIT license](https://github.com/5e-bits/5e-srd-api/blob/main/LICENSE.md), and monster initiative bonuses by [Open5e](https://open5e.com/).
* All icons taken from [game-icons.net](https://game-icons.net/) under the terms of the [Creative Commons 3.0 BY license](https://creativecommons.org/licenses/by/3.0/). See below for individual credits.
* Fonts ship with the app under the terms of the [SIL Open Font License 1.1](https://openfontlicense.org/) (see `src/assets/fonts`). See below for individual credits.
* [Critical Role](https://www.youtube.com/channel/UCpXBGqwsBkpvcYjsJBQ7LEQ) for the original author's inspiration.
* This application is not affiliated with, endorsed, sponsored, or specifically approved by Wizards of the Coast LLC.

### Icons

* [Lucide](https://lucide.dev/) icons, used under the terms of the [ISC license](https://lucide.dev/license).
* Two icons from [game-icons.net](https://game-icons.net/), used under the terms of the [Creative Commons 3.0 BY license](https://creativecommons.org/licenses/by/3.0/):
  * [Dice twenty faces twenty](https://game-icons.net/1x1/delapouite/dice-twenty-faces-twenty.html) by [Delapouite](https://delapouite.com/)
  * [Dragon head](https://game-icons.net/1x1/lorc/dragon-head.html) by [Lorc](https://lorcblog.blogspot.com/)

### Fonts

* [Fraunces](https://github.com/undercasetype/Fraunces) font by Undercase Type
* [Source Sans 3](https://github.com/adobe-fonts/source-sans) font by Paul D. Hunt for Adobe

## Development

### Checkout and install

     $ git clone git@github.com:partialinfinity/dnd-battle-tracker.git
     $ cd dnd-battle-tracker
     $ npm install

### To run

     $ npm start

### To build

The hosted site, into `dist/`:

     $ npm run build

The Offline Download, a single `dnd-battle-tracker.html` that opens from disk, into `dist-offline/`:

     $ npm run build:offline

### To test

Unit and integration tests (Vitest):

     $ npm test

The sharing relay's tests run inside the Workers runtime (Cloudflare's Vitest integration). `npm run test:ci` runs both:

     $ npm run test:relay

Lint, formatting and types:

     $ npm run lint
     $ npm run format:check
     $ npm run typecheck

TypeScript:

- All code is TypeScript (`.ts`/`.tsx`), checked strictly. The one exception is `public/sw.js`, which browsers load as it is.
- After renaming a file to `.ts`/`.tsx`, run the React 19 types codemod on it: `npx types-react-codemod@latest preset-19 <path>`, keeping every transform selected (it asks).
- `npm run typecheck` uses TypeScript 7 (installed as `typescript7`). The `typescript` package is TypeScript 6's compatibility release, there only because typescript-eslint can't parse with TypeScript 7 yet, so `npx tsc` is TypeScript 6: use the script.
- In VS Code, TypeScript 7 comes from the TypeScript Native Preview extension, which the workspace recommends. Once installed, switch it on (see the extension's page) to replace the built-in TypeScript language service. It runs its own bundled TypeScript 7, which can differ from `typescript7`, so `npm run typecheck` is the one CI trusts.

End to end tests (Playwright) run against `wrangler dev`, which serves `dist/` with the sharing relay as in production, and open the Offline Download from `dist-offline/`, so build both first:

     $ npx playwright install --with-deps
     $ npm run build && npm run build:offline
     $ npm run test:e2e

## Architecture

The app is a React single-page app that runs in the browser. A Cloudflare Worker serves it as static assets, and runs the sharing relay: one Durable Object per Battle ID, which forwards the Dungeon Master's Shared Battle to Players' Player Sessions, encrypted end to end so it can't read it, and stores nothing about it (`worker/index.ts`, [ADR 0001](docs/adr/0001-storage-free-relay-with-secret-derived-battle-id.md), [ADR 0003](docs/adr/0003-end-to-end-encrypted-share-links.md)). The Dungeon Master's device builds the Shared Battle, so hidden Creatures never leave it. The browser keeps the Battle in `localStorage`, saves and loads it as JSON files, and caches the app with a service worker so it works offline. Creature and spell search call [dnd5eapi](https://www.dnd5eapi.co/) directly, through one module (`src/srd`) that saves what it loads, so lookups already made also work offline ([ADR 0005](docs/adr/0005-2024-srd-with-a-generated-initiative-table.md)). The fonts ship with the app.

```mermaid
flowchart LR
    DM(["Dungeon Master"])
    Players(["Players"])

    subgraph browser["Browser"]
        app["React app<br/>single-page app"]
        sw["Service worker<br/>offline cache"]
        storage[("localStorage<br/>autosaved Battle")]
        files[/"Battle files<br/>save and load JSON"/]
    end

    subgraph cloudflare["Cloudflare"]
        worker["Worker: dnd-battle-tracker<br/>static assets, SPA fallback"]
        relay["Sharing relay<br/>Durable Object per Battle ID"]
        previews["Preview Workers<br/>one per pull request"]
    end

    api["dnd5eapi.co<br/>monsters and spells"]

    actions["GitHub Actions<br/>Checks, PR and Deploy workflows"]

    DM --> app
    app -- "Shared Battle (WebSocket)" --> relay
    relay -- "Shared Battle (WebSocket)" --> Players
    worker -- "HTML, JS and CSS" --> app
    app <--> sw
    app --> storage
    app <--> files
    app -- "Creature and spell search" --> api
    actions -- "wrangler deploy" --> worker
    actions -- "wrangler preview" --> previews
```

## Deployment Pipeline

The app is a Cloudflare Worker serving the build as static assets (`wrangler.jsonc`), deployed from GitHub Actions:

- **Checks** (`checks.yml`) runs lint, the format check, the typecheck and unit tests, a build and the e2e suite. The PR and Deploy workflows both call it.
- **PR** (`pr.yml`): every pull request to `main` runs the checks. A pull request from this repo (not from a fork or Dependabot) also gets a preview at `https://pr-<number>-dnd-battle-tracker.partial.workers.dev`, as soon as the build succeeds. The address is posted once as a PR comment, and later pushes update the same preview. A smoke test runs against it after each deploy.
- **Preview cleanup** (`preview-cleanup.yml`) deletes the preview when the pull request is merged or closed.
- **Deploy** (`deploy.yml`): every push to `main` runs the checks, then deploys [production](https://github.com/partialinfinity/dnd-battle-tracker/deployments/activity_log?environment=production), one deploy at a time, and smoke tests it. Every merge to `main` deploys and releases: there is no version to bump.
  - **Versions** are dates: `YYYY.MM.DD-N+<commit>`, the day in New York and that day's Nth release (`scripts/version.ts`). The pipeline works the version out first, from today's release tags, and builds it into the app, which shows it in the footer. Pushes run the pipeline one at a time, so no two releases get the same number. A PR preview is `YYYY.MM.DD-pr<number>+<commit>`, and any other build is `dev+<commit>`. `package.json`'s version is a placeholder.
  - **Releases**: after the deploy and smoke test pass, the release job tags `vYYYY.MM.DD-N` and creates its GitHub release. The release has generated notes (grouped by `.github/release.yml`), links to production, the run and the deployment, and the Offline Download attached. The Cloudflare Worker version carries the same tag.
  - **Saved battles** load if their `saveFormatVersion` matches (`src/state/saveFormat.ts`), whatever version saved them. The format is 6. Saves and autosaves in format 5 are converted as they load, and builds from before format 6 refuse a format 6 save.
  - **Players' messages**: the Dungeon Master's messages carry `MESSAGE_VERSION` (`src/sharing/protocol.ts`), raised whenever their shape changes. A Player with another version only watches, with no Controller editing, and is told who needs to reload.

To smoke test a deployed address by hand:

     $ SMOKE_BASE_URL=<address> npm run test:smoke

### Dependabot

- Dependabot keeps npm dependencies and GitHub Actions up to date monthly. Minor and patch npm updates are grouped into one pull request
- Dependabot pull requests run the checks like any other, but get no preview
* Icons from [Lucide](https://lucide.dev/) under the terms of the [ISC license](https://lucide.dev/license), and from [game-icons.net](https://game-icons.net/) under the terms of the [Creative Commons 3.0 BY license](https://creativecommons.org/licenses/by/3.0/). See below for individual credits.
