> **PROTOTYPE, throwaway.** Variant C of [Architecture diagrams that read at a glance](https://github.com/partialinfinity/dnd-battle-tracker/issues/185). Compare with [A](PROTOTYPE-architecture-A.md) and [B](PROTOTYPE-architecture-B.md).
>
> **C: The right diagram for each question.** The README keeps one paragraph and no diagram. In `docs/architecture.md`, what lives in the browser is a table (it's a list, not a flow), sharing is a **sequence diagram** (it's a conversation in order, and it grows downwards, not sideways), and shipping is a top-down flowchart. Conventions: at most 4 participants in a sequence diagram, at most 7 nodes in a flowchart, `TD` only, labels of at most 4 words.

---

## In the README

### How it works

The Battle Tracker is a web app that runs entirely in your browser and keeps your Battle there. A small Cloudflare Worker serves it and relays a Shared Battle to your Players, encrypted so the relay can't read it. See [How the Battle Tracker works](docs/architecture.md).

---

## In `docs/architecture.md`

### In the browser

| Part | What it does |
| --- | --- |
| React app | The whole Battle Tracker, served by a Cloudflare Worker |
| Autosave | Keeps the Battle in `localStorage` |
| Battle files | Saves and loads a Battle as JSON |
| Service worker | Caches the app so it opens offline |
| SRD lookups | Monster and spell search through dnd5eapi, kept once loaded |

### Sharing a Battle

```mermaid
sequenceDiagram
    participant DM as Dungeon Master
    participant R as Relay
    participant P as Player
    participant C as Controller
    DM->>R: Shared Battle (sealed)
    R->>P: Shared Battle
    R->>C: Shared Battle
    C->>R: Intent (sealed twice)
    R->>DM: Intent
    Note over DM: Checks Control, applies it
    DM->>R: New Shared Battle
    R->>P: New Shared Battle
    R->>C: New Shared Battle
```

The relay is one Durable Object per Battle ID. It can't read either message, and stores nothing.

### How it ships

```mermaid
flowchart TD
    pr["Pull request"] --> prchecks["Checks"]
    prchecks --> preview["PR preview"]
    merge["Merge to main"] --> checks["Checks"]
    checks --> prod["Production"]
    prod --> release["GitHub release"]
```
