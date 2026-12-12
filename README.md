# [D&D Battle Tracker](https://dnd-battle-tracker.partial.workers.dev/)

> This repository is a fork of [Paul-Ladyman/dnd-battle-tracker](https://github.com/Paul-Ladyman/dnd-battle-tracker), the original D&D Battle Tracker created by [Paul Ladyman](https://github.com/Paul-Ladyman). All credit for the application, its design and its features goes to him. This fork hosts the app on Cloudflare and modernises its tooling.

D&D Battle Tracker is an initiative and combat tracker tool for Dungeons & Dragons 5th Edition (D&D 5e). Track the initiative and status of all creatures involved in combat with this D&D combat tracker!

[![Support the original author on Ko-fi](https://img.shields.io/badge/Ko--fi-Support%20the%20original%20author-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/R5R12KANF)

Feature ideas and general feedback for the original author are welcome on [Ko-fi](https://ko-fi.com/paulbod). Bugs in this fork can be reported through its [GitHub issues](https://github.com/partialinfinity/dnd-battle-tracker/issues/new).

## Use

The D&D Battle Tracker is a web application designed to run in a browser but does not require an internet connection.

First, [access the live D&D Battle Tracker](https://dnd-battle-tracker.partial.workers.dev/). The application will then be saved in your browser for offline use. If your mobile or desktop browser supports it you can install the Battle Tracker as a [Progressive Web App](https://support.google.com/chrome/answer/9658361?hl=en-GB&co=GENIE.Platform%3DDesktop) on your device so you can easily access it whenever you need to.

You can also download a specific release of D&D Battle Tracker and open it in your favourite browser, with no internet connection or server. This will be necessary if you have downloaded an in-progress battle that is no longer compatible with the live application:

* [Latest release of this fork](https://github.com/partialinfinity/dnd-battle-tracker/releases/latest)
* [Releases of this fork](https://github.com/partialinfinity/dnd-battle-tracker/releases)
* [Earlier releases by the original author](https://github.com/Paul-Ladyman/dnd-battle-tracker/releases)

For this fork's releases, download the file `dnd-battle-tracker.html` under Assets and open it in a browser, for example by double-clicking it. It is the whole app in one file. Sharing a battle with players isn't available in the downloaded file: use the live application for that.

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
* Creatures can be added to or removed from the list at any time, even after combat has started.
* Save and load battles in case they continue into another session.
* Share your battle with your players so they can see the initiative order and follow along. Requires internet access. Sharing used the original author's AWS services, so it doesn't work on this fork yet: it is being rebuilt on Cloudflare.

## License and Credits

* This application (D&D Battle Tracker) was created by [Paul Ladyman](https://github.com/Paul-Ladyman) and is offered for use under the terms of the [MIT license](LICENSE). This fork keeps his copyright notice and license.
* Dungeons & Dragons 5th Edition content (e.g. monster stats) provided by [dnd5eapi](https://www.dnd5eapi.co/) under the terms of the [Systems Reference Document and Open-Gaming License](https://dnd.wizards.com/resources/systems-reference-document). The dnd5eapi itself is used under the terms of the [MIT license](https://github.com/5e-bits/5e-srd-api/blob/main/LICENSE.md)
* All icons taken from [game-icons.net](https://game-icons.net/) under the terms of the [Creative Commons 3.0 BY license](https://creativecommons.org/licenses/by/3.0/). See below for individual credits.
* Fonts provided by [Google Fonts](https://fonts.google.com/) under the terms of the [Apache License, Version 2.0](http://www.apache.org/licenses/LICENSE-2.0). See below for individual credits.
* [Critical Role](https://www.youtube.com/channel/UCpXBGqwsBkpvcYjsJBQ7LEQ) for the original author's inspiration.
* This application is not affiliated with, endorsed, sponsored, or specifically approved by Wizards of the Coast LLC.

### Icons

* [Play button](https://game-icons.net/1x1/guard13007/play-button.html) icon by [Guard13007](https://guard13007.com/)
* [Cancel](https://game-icons.net/1x1/sbed/cancel.html) icon by [sbed](https://opengameart.org/content/95-game-icons)
* [Hearts](https://game-icons.net/1x1/skoll/hearts.html) icon by Skoll
* Icons by [Delapouite](https://delapouite.com/):
  * [Hamburger menu](https://game-icons.net/1x1/delapouite/hamburger-menu.html)
  * [Save arrow](https://game-icons.net/1x1/delapouite/save-arrow.html)
  * [Share](https://game-icons.net/1x1/delapouite/share.html)
  * [Padlock open](https://game-icons.net/1x1/delapouite/padlock-open.html)
  * [Contract](https://game-icons.net/1x1/delapouite/contract.html)
  * [Expand](https://game-icons.net/1x1/delapouite/expand.html)
  * [Trash can](https://game-icons.net/1x1/delapouite/trash-can.html)
  * [Pencil](https://game-icons.net/1x1/delapouite/pencil.html)
  * [Player time](https://game-icons.net/1x1/delapouite/player-time.html)
  * [Next button](https://game-icons.net/1x1/delapouite/next-button.html)
  * [ID Card](https://game-icons.net/1x1/delapouite/id-card.html)
  * [Spell book](https://game-icons.net/1x1/delapouite/spell-book.html)
* Icons by [Lorc](http://lorcblog.blogspot.com/):
  * [Magnifying glass](https://game-icons.net/1x1/lorc/magnifying-glass.html)
  * [Crossed swords](https://game-icons.net/1x1/lorc/crossed-swords.html)
  * [Padlock](https://game-icons.net/1x1/lorc/padlock.html)
  * [Skull crossed bones](https://game-icons.net/1x1/lorc/skull-crossed-bones.html)
  * [Two shadows](https://game-icons.net/1x1/lorc/two-shadows.html)
  * [Backup](https://game-icons.net/1x1/lorc/backup.html)
  * [Cog](https://game-icons.net/1x1/lorc/cog.html)

### Fonts

* [Open Sans](https://fonts.google.com/specimen/Open+Sans) font by Steve Matteson
* [IM Fell Great Primer SC](https://fonts.google.com/specimen/IM+Fell+Great+Primer+SC) font by Igino Marini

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

- New code is TypeScript (`.ts`/`.tsx`), checked strictly. Existing `.js`/`.jsx` files are converted when they're next changed for another reason.
- After renaming a file to `.ts`/`.tsx`, run the React 19 types codemod on it: `npx types-react-codemod@latest preset-19 <path>`, keeping every transform selected (it asks).
- `npm run typecheck` uses TypeScript 7 (installed as `typescript7`). The `typescript` package is TypeScript 6's compatibility release, there only because typescript-eslint can't parse with TypeScript 7 yet, so `npx tsc` is TypeScript 6: use the script.
- In VS Code, TypeScript 7 comes from the TypeScript Native Preview extension, which the workspace recommends. Once installed, switch it on (see the extension's page) to replace the built-in TypeScript language service. It runs its own bundled TypeScript 7, which can differ from `typescript7`, so `npm run typecheck` is the one CI trusts.

End to end tests (Playwright) run against `wrangler dev`, which serves `dist/` with the sharing relay as in production, and open the Offline Download from `dist-offline/`, so build both first:

     $ npx playwright install --with-deps
     $ npm run build && npm run build:offline
     $ npm run test:e2e

## Architecture

The app is a React single-page app that runs in the browser. A Cloudflare Worker serves it as static assets, and runs the sharing relay: one Durable Object per Battle ID, which forwards the Dungeon Master's Shared Battle to Players' Player Sessions and stores nothing about it (`worker/index.ts`, [ADR 0001](docs/adr/0001-storage-free-relay-with-secret-derived-battle-id.md)). The Dungeon Master's device builds the Shared Battle, so hidden Creatures never leave it. The browser keeps the Battle in `localStorage`, saves and loads it as JSON files, and caches the app with a service worker so it works offline. Creature and spell search call [dnd5eapi](https://www.dnd5eapi.co/) directly, and fonts come from Google Fonts.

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
- **Deploy** (`deploy.yml`): every push to `main` runs the checks, then deploys [production](https://github.com/partialinfinity/dnd-battle-tracker/deployments/activity_log?environment=production), one deploy at a time, and smoke tests it. After a production deploy, if tag `v<package.json version>` doesn't exist yet, it creates a GitHub release with that tag, generated notes and the Offline Download attached. Releasing is just bumping the version.

To smoke test a deployed address by hand:

     $ SMOKE_BASE_URL=<address> npm run test:smoke

### Dependabot

- Dependabot keeps npm dependencies and GitHub Actions up to date monthly. Minor and patch npm updates are grouped into one pull request
- Dependabot pull requests run the checks like any other, but get no preview
- Branch protection on `main` requires the checks to pass before a pull request can be merged
