> **PROTOTYPE, throwaway.** Variant A of [Architecture diagrams that read at a glance](https://github.com/partialinfinity/dnd-battle-tracker/issues/185). Compare with [B](PROTOTYPE-architecture-B.md) and [C](PROTOTYPE-architecture-C.md).
>
> **A: Three small diagrams.** The README keeps one paragraph and no diagram. `docs/architecture.md` has three top-down flowcharts, one per question, each with a short paragraph above it. Conventions: `flowchart TD`, at most 7 nodes, labels of at most 3 words with no `<br/>`, at most one subgraph, edge labels only where the arrow isn't obvious.

---

## In the README

### How it works

The Battle Tracker is a web app that runs entirely in your browser and keeps your Battle there. A small Cloudflare Worker serves it and relays a Shared Battle to your Players, encrypted so the relay can't read it. See [How the Battle Tracker works](docs/architecture.md).

---

## In `docs/architecture.md`

### In the browser

Everything a Battle needs lives on the Dungeon Master's device. The app autosaves to `localStorage`, saves and loads Battle files, and the service worker caches the app so it opens offline. Monster and spell search ask dnd5eapi, and keep what they load.

```mermaid
flowchart TD
    worker["Cloudflare Worker"] -- "app files" --> app["React app"]
    app <--> sw["Service worker"]
    app --> storage[("localStorage")]
    app <--> files[/"Battle files"/]
    app -- "search" --> api["dnd5eapi"]
```

### Sharing a Battle

The Dungeon Master's device builds the Shared Battle, seals it, and sends it to the relay, one Durable Object per Battle ID. The relay forwards it to every Player and stores nothing. A Controller sends sealed intents back, which reach the Dungeon Master only.

```mermaid
flowchart TD
    dm(["Dungeon Master"]) -- "Shared Battle" --> relay["Relay"]
    relay -- "Shared Battle" --> players(["Players"])
    relay -- "Shared Battle" --> controller(["Controller"])
    controller -. "intents" .-> relay
    relay -. "intents" .-> dm
```

### How it ships

Every pull request gets the checks and its own preview. Every merge to `main` is a release.

```mermaid
flowchart TD
    pr["Pull request"] --> prchecks["Checks"]
    prchecks --> preview["PR preview"]
    merge["Merge to main"] --> checks["Checks"]
    checks --> prod["Production"]
    prod --> release["GitHub release"]
```
