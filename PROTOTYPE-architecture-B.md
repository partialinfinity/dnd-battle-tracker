> **PROTOTYPE, throwaway.** Variant B of [Architecture diagrams that read at a glance](https://github.com/partialinfinity/dnd-battle-tracker/issues/185). Compare with [A](PROTOTYPE-architecture-A.md) and [C](PROTOTYPE-architecture-C.md).
>
> **B: One small diagram, then prose and tables.** The README's "How it works" carries one five-node overview. `docs/architecture.md` repeats it at the top, then explains each part in prose and tables, with no further diagrams. Conventions: one diagram, `flowchart TD`, at most 5 nodes, labels of at most 3 words.

---

## In the README

### How it works

```mermaid
flowchart TD
    dm(["Dungeon Master's browser"]) -- "Shared Battle" --> relay["Cloudflare relay"]
    relay -- "Shared Battle" --> players(["Players' browsers"])
    worker["Cloudflare Worker"] -- "app files" --> dm
    dm -- "search" --> api["dnd5eapi"]
```

The Battle Tracker runs entirely in your browser and keeps your Battle there. A small Cloudflare Worker serves it and relays a Shared Battle to your Players, encrypted so the relay can't read it. See [How the Battle Tracker works](docs/architecture.md).

---

## In `docs/architecture.md`

(The same diagram, then:)

### In the browser

| Part | What it does | Where |
| --- | --- | --- |
| React app | The whole Battle Tracker | `src/` |
| Autosave | Keeps the Battle in `localStorage` | `src/state/SaveManager.ts` |
| Battle files | Saves and loads a Battle as JSON | `src/state/saveFormat.ts` |
| Service worker | Caches the app so it opens offline | `public/sw.js` |
| SRD lookups | Monster and spell search through dnd5eapi, kept once loaded | `src/srd` |

### Sharing a Battle

| Who | Sends | To |
| --- | --- | --- |
| Dungeon Master | The Shared Battle, sealed with the Battle Key | Every Player, through the relay |
| Controller | Intents: named edits, sealed twice | The Dungeon Master only |
| Relay | Nothing of its own; stores nothing and holds no key | |

One Durable Object per Battle ID (`worker/index.ts`). The decisions are in [ADR 0001](adr/0001-storage-free-relay-with-secret-derived-battle-id.md), [ADR 0003](adr/0003-end-to-end-encrypted-share-links.md) and [ADR 0004](adr/0004-controllers-send-sealed-intents-to-the-dungeon-master.md).

### How it ships

| When | Workflow | What happens |
| --- | --- | --- |
| A pull request opens or changes | `pr.yml` | Checks, then a preview at `pr-<number>-…`, then a smoke test |
| It merges or closes | `preview-cleanup.yml` | The preview is deleted |
| A push to `main` | `deploy.yml` | Checks, production deploy, smoke test, tag and GitHub release |
