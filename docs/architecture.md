# How the Battle Tracker works

For anyone who wants to know how the app is built and shipped. Back to the [README](../README.md).

The Battle Tracker is a React single-page app that runs in the browser. A Cloudflare Worker serves it as static assets and runs the sharing relay. The words used here (Dungeon Master, Player, Controller, Shared Battle and so on) are defined in the [glossary](../GLOSSARY.md).

## In the browser

Everything a Battle needs lives on the Dungeon Master's device. The app autosaves the Battle to `localStorage`, and saves and loads it as JSON Battle files. A service worker (`public/sw.js`) caches the app, so the Hosted app opens offline once it has been visited. The Offline Download is the same app built as one HTML file, with no service worker and no sharing.

Monster and spell search call [dnd5eapi](https://www.dnd5eapi.co/) directly, through one module (`src/srd`) that keeps what it loads, so lookups already made also work offline ([ADR 0005](adr/0005-2024-srd-with-a-generated-initiative-table.md)). Each response, and each value read back from that store, passes the SRD's own schemas first ([ADR 0009](adr/0009-everything-from-outside-the-app-passes-a-schema.md)): a response that fails is a failed lookup, and a saved value that fails is deleted and fetched again. A spell's SRD text is looked up by each device the first time it's opened ([ADR 0006](adr/0006-srd-text-is-looked-up-by-each-device.md)). The fonts ship with the app.

```mermaid
flowchart TD
    worker["Cloudflare Worker"] -- "app files" --> app["React app"]
    app <--> sw["Service worker"]
    app --> storage[("localStorage")]
    app <--> files[/"Battle files"/]
    app -- "search" --> api["dnd5eapi"]
```

## Sharing a Battle

The Dungeon Master's device builds the Shared Battle, so a Creature Hidden from Players never leaves it. No link is saved in a Battle or sent in one: each device builds a Condition's link from the built-in list, and a stat block link from the Creature's SRD monster, as it looks up SRD text ([ADR 0006](adr/0006-srd-text-is-looked-up-by-each-device.md)). It seals the Shared Battle with the Battle Key, the secret in the share link, and sends it over a WebSocket to the relay ([ADR 0003](adr/0003-end-to-end-encrypted-share-links.md)). The relay is one Durable Object per Battle ID (`worker/index.ts`). It forwards what it gets to every Player Session, can't read it, and stores nothing about it ([ADR 0001](adr/0001-storage-free-relay-with-secret-derived-battle-id.md)). While a Player is connected, it holds a hash of their address, salted with the Battle ID, to cap how many connections one address has to a Battle. The Dungeon Master is never refused at those caps.

A Controller doesn't change the Battle directly. Their device sends sealed intents back through the relay, which passes them to the Dungeon Master only, and the Dungeon Master's device applies them and shares the result ([ADR 0004](adr/0004-controllers-send-sealed-intents-to-the-dungeon-master.md)). It takes at most 5 intents a second from each Player ID, however many connections they come over ([ADR 0008](adr/0008-trolling-players-and-controllers.md)).

```mermaid
flowchart TD
    dm(["Dungeon Master"]) -- "Shared Battle" --> relay["Relay"]
    relay -- "Shared Battle" --> players(["Players"])
    relay -- "Shared Battle" --> controller(["Controller"])
    controller -. "intents" .-> relay
    relay -. "intents" .-> dm
```

On the Free plan, Sharing scales to the account's daily allowance of Worker requests: once it's used, Sharing pauses for every Battle until 00:00 UTC, and each Battle keeps running on the Dungeon Master's device ([ADR 0011](adr/0011-sharing-scales-to-the-free-plans-daily-allowance.md)).

## How it ships

Every pull request runs the checks, and one from a branch in the same repository also gets its own preview. Every merge to `main` is a release.

```mermaid
flowchart TD
    pr["Pull request"] --> prchecks["Checks"]
    prchecks --> preview["PR preview"]
    merge["Merge to main"] --> checks["Checks"]
    checks --> prod["Production"]
    prod --> release["GitHub release"]
```

The Worker serves the build as static assets (`wrangler.jsonc`), deployed from GitHub Actions:

- **Checks** (`checks.yml`) lints the workflows and the code, checks formatting and types, runs the unit and relay tests, builds the app, and runs the e2e suite, split across several runners, which includes the accessibility and screenshot checks. For a run that deploys, it first checks that the Cloudflare variables are set. The PR and Deploy workflows both call it.
- **PR** (`pr.yml`): every pull request to `main` runs the checks. A pull request from a branch in the same repository (not from another fork or Dependabot) also gets a preview at `https://pr-<number>-dnd-battle-tracker.<subdomain>.workers.dev` as soon as the build succeeds. The address is posted once as a PR comment, later pushes update the same preview, and a smoke test runs against it after each deploy, once the new build is being served.
- **Preview cleanup** (`preview-cleanup.yml`) deletes the preview when the pull request is merged or closed.
- **Deploy** (`deploy.yml`): every push to `main` runs the checks, deploys production (one deploy at a time), waits until the new build is being served, smoke tests it, then creates a release. There's no version to bump.

How to set this up in a fork of your own is in [Self-hosting](self-hosting.md).

### Versions

Versions are dates: `YYYY.MM.DD-N+<commit>`, the day in New York and that day's Nth release (`scripts/version.ts`). The pipeline works the version out first, from today's release tags, and builds it into the app, which shows it in the About panel. Pushes run the pipeline one at a time, so no two releases get the same number. A PR preview is `YYYY.MM.DD-pr<number>+<commit>`, and any other build is `dev+<commit>`. The version in `package.json` is a placeholder.

### Releases

After the deploy and smoke test pass, the release job tags `vYYYY.MM.DD-N` and creates its GitHub release. The release has generated notes (grouped by `.github/release.yml`), links to production, the run and the deployment, and has the Offline Download attached. The Cloudflare Worker version carries the same tag.

### Saved Battles

A saved Battle loads if its `saveFormatVersion` matches (`src/state/saveFormat.ts`), whatever version saved it. The format is 6. Saves and autosaves in format 5 are converted as they load, and builds from before format 6 refuse a format 6 save. Values an older build wrote in either format are then fitted to this build's limits (below). A change to the shape of a save raises the format, with a converter from the one before.

Every Battle that comes into the app, from a Battle file or the autosave, passes one set of [Valibot](https://valibot.dev) schemas (`src/domain/battleSchema.ts`) before the app uses it ([ADR 0009](adr/0009-everything-from-outside-the-app-passes-a-schema.md)). The schemas bound every count, drop unknown keys, and leave out what is kept only for the screen.

A save that an older build wrote is fitted to this build first, never refused for it: an Armor Class kept as text becomes a number, and names, notes and Creatures past the limits are cut (`src/state/fitOlderSave.ts`, [ADR 0012](adr/0012-a-save-that-loaded-yesterday-loads-today.md)). Anything cut is kept to download: an autosave as it was becomes the Set-aside Battle, and a Battle file is left unchanged. A Battle file that still fails is refused, and the open Battle stays. An autosave that still fails becomes the Set-aside Battle, which the Dungeon Master can download, and an empty Battle starts. While that Battle is still empty, a reload tries the Set-aside Battle again, so a release that fixes what refused it brings it back, sharing as it was. If the app crashes, its error page can download the autosave or set it aside and start again, and that one never comes back by itself.

### Players' messages

The Dungeon Master's messages carry `MESSAGE_VERSION` (`src/sharing/protocol.ts`), raised whenever their shape changes. A Player on another version only watches, with no Controller editing, and is told who needs to reload. Every message a Player or Controller reads, once opened, passes schemas built from the Battle schemas (`src/sharing/messageSchema.ts`, [ADR 0009](adr/0009-everything-from-outside-the-app-passes-a-schema.md)). One that fails to parse, open or pass is dropped: the Player keeps the last good Shared Battle or Controller View, and a quiet line says an update couldn't be read.

## Drawing a diagram

Every diagram here follows the same rules, so it reads at a glance on GitHub without zooming:

- `flowchart TD`, top-down, never `LR`.
- No more than 7 nodes.
- Labels of three words or fewer, with no `<br/>`.
- No more than one subgraph.
- Edge labels only where the arrow's meaning isn't obvious.
- Glossary terms (Dungeon Master, Player, Controller, Shared Battle).

A question that needs more than this gets a diagram of its own, not a bigger one.
