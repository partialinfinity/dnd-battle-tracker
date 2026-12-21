# Everything from outside the app passes a schema where it comes in

_Partly superseded by ADR 0012_: a save an older build of the app wrote is fitted to this build's limits as it loads, not refused, and anything cut is kept to download. A Set-aside Battle that failed its check comes back on a reload once a release reads it. What no build wrote is still refused whole.

A Battle reaches the app from outside it in a Battle file, which may come from someone else, and from the autosave, which anything that can write the page's `localStorage` can change (ADR 0007). Players and Controllers read the Dungeon Master's messages, and the app reads dnd5eapi's responses and its own SRD cache. Until now each was cast to its type and trusted, so a count of a billion spell slots, or text where a number belongs, went straight to rendering.

Now each passes a schema where it comes in, and a value that fails is refused, never repaired. The Battle schemas (`src/domain/battleSchema.ts`) are the first. Messages and SRD responses get theirs in the same way.

## Battle schemas

- **`types.ts` stays the source of truth.** Each schema is checked against its type at compile time: the same keys, each assignable both ways. A field added to a type without a schema entry fails `tsc`.
- **They hold only what a Battle is saved and shared with.** The fields kept only for the screen (`ariaAnnouncements`, `errors`, `loaded`, `autoSaveError`) and the page's Undo lines (`removals`) are dropped when a Battle is read, and neither the autosave nor a Battle file writes them.
- **Unknown keys are dropped, not refused,** so older files with extra fields still load.
- **Counts are bounded here, and nowhere else.** Rendering trusts the values it is given. Spell slots stop at each level's most, Limited Uses and the Legendary pools at 9, spells and abilities at 50 a Creature, and names and descriptions at their lengths. A Battle holds at most 50 Creatures, a Creature's name or Alias at most 50 characters, and a Creature at most 50 notes of 1,000 characters each and 50 Conditions (`src/domain/limits.ts`). Every other number must be finite. The inputs keep to the same limits, so a Battle the app saves always passes its own check.
- **The check runs after the format 5 conversion,** which now also carries a Creature's old `shared` and `hitPointsShared` across to `shownToPlayers` and `hitPointsShownToPlayers`.

## When a Battle fails

- **A Battle file** is refused whole, with an error saying it is damaged or not a Battle file. The open Battle stays as it was.
- **The autosave** that doesn't parse or fails its check is moved to the **Set-aside Battle**, a separate `localStorage` key that only ever holds the latest. An empty Battle starts, and the error offers the Set-aside Battle as a file.
- **A message to a Player or Controller** that fails to parse, open or pass its check is dropped. The Player keeps the last good Shared Battle or Controller View, a quiet line says an update from the Dungeon Master couldn't be read, and the connection stays open. The relay's own messages, to Players and to the Dungeon Master, are checked the same way.
- **An SRD response** that fails is a failed lookup, handled as if dnd5eapi were down. **An SRD cache entry** that fails is deleted, so it is fetched again, and nothing is cached that wouldn't pass. The SRD keeps its own schemas, apart from the Battle schemas, since their shapes are dnd5eapi's.
- **A crash** may come from a bug and not from data, so the error page offers a way out without clearing site data: **Download the autosave**, and **Start a new battle**, which sets the autosave aside and reloads.

## Considered Options

- **Hand-written type guards,** as intents and hellos have: rejected for Battles and messages. A Battle has dozens of nested fields, and guards drift from the types without anything noticing. A schema states the shape once, bounds it in the same place, and is checked against the type. Intents and hellos keep their hand-written checks: they are small, each op's arguments are checked as the Dungeon Master's own form checks them, and they already have tests for every case.
- **Zod:** rejected. Valibot does the same job, and its functions are imported one by one, so the app carries only those it uses.
- **Repairing what fails,** by clamping counts or dropping bad Creatures: rejected. A repair hides that something was wrong, and a partly repaired Battle is one nobody saved. Refusing it whole, and keeping the autosave to download, loses nothing.

## Consequences

- A Battle file or autosave from a hand-edited or damaged save may now be refused where it loaded before.
- A Battle with a name longer than 50 characters, from before these limits, no longer loads. Rename it in the release that saved it.
- A crash on load no longer needs site data cleared to get past it.
- The save format version doesn't change. The schema reads every Battle the app saved before, and a Battle saved now has no field an older release can't read.
