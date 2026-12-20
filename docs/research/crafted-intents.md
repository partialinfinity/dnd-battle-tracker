# Can a crafted intent or hello do more than ADR 0004 allows?

Research for [#238](https://github.com/partialinfinity/dnd-battle-tracker/issues/238), part of the security audit map [#236](https://github.com/partialinfinity/dnd-battle-tracker/issues/236). Attackers (a), a malicious Controller, and (e), a link holder or Player trolling through dev tools. Checked against [ADR 0004](../adr/0004-controllers-send-sealed-intents-to-the-dungeon-master.md), threat model (f) and (g), at commit `ce4df0b`.

Every claim here comes from reading the code named beside it. Where a claim says "measured", it was tried in a throwaway Vitest test run locally against the state managers and sealing code, and the test was not committed. Nothing was sent to a deployed relay, a PR preview, Cloudflare or dnd5eapi.

## Summary

| #   | Finding                                                                                     | Severity | Possible                 |
| --- | ------------------------------------------------------------------------------------------- | -------- | ------------------------ |
| 1   | Controller intents and the size of the battle message                                       | Serious  | Yes: details withheld    |
| 2   | Announcements grow without end, and are autosaved                                           | Moderate | Yes                      |
| 3   | Roster churn keeps a real Player off the roster                                             | Moderate | Yes                      |
| 4   | Player keys from hellos are never forgotten                                                 | Moderate | Yes                      |
| 5   | A Grant's high-water mark comes from the last hello, not the last intent                    | Low      | Only by the relay        |
| 6   | Display names can dodge the Player ID suffix                                                | Low      | Yes                      |
| 7   | Numbers: any safe integer is taken                                                          | Low      | Yes, as ADR 0004 accepts |
| 8   | Control is checked as each intent is applied, for every op                                  | None     | No                       |
| 9   | Ids of another Creature's notes, spells and Limited Uses                                    | None     | No                       |
| 10  | Odd types, NaN, Infinity, fractions, prototype keys, deep nesting                           | None     | No                       |
| 11  | Counters: overflow, replay, reorder, two tabs, jumping to the maximum                       | None     | Only against oneself     |
| 12  | Dev-tools sends: a forced Recharge roll, repeated releases, intents with no Control         | None     | As ADR 0004 accepts      |

## Findings

### 1. Controller intents and the size of the battle message: serious

**Serious finding in how a Controller's allowed edits add up in the battle message the Dungeon Master publishes. Details withheld pending advisory.** It falls under the map's bar "take a Battle down for others", and needs only Control of one Creature. Revoke Control does not undo it on its own.

### 2. Announcements grow without end, and are autosaved: moderate

Every state-manager edit appends a line to `ariaAnnouncements` (`updateCreature` in `src/state/creatureUpdates.ts`, `updateAnnouncements` in `src/state/CreatureManager.ts`). Nothing trims the list: only a new Battle or a load resets it (`src/state/BattleManager.ts`, `src/state/SaveManager.ts`). `useAutoSave` writes the whole state, announcements included, to `localStorage` on every change (`SaveManager.ts`, `setLocalState(JSON.stringify(state))`), and `AriaAnnouncements.tsx` renders every line inside one `role="status"` region.

A Controller can drive it from their device with any allowed edit. Measured: 20,000 `setName` intents with 100-character names leave an autosave of 4.4 MB, close to the usual 5 MB `localStorage` quota. Past the quota the autosave fails, `useAutoSave` shows its error and turns autosave off until reload. Every intent before that re-serialises the whole, growing state.

- **Cost:** 20,000 intents is about 67 minutes on one connection at the relay's 5 a second, and less with several connections using the same Player key (the relay limits each connection, not each Player).
- **Checked today:** nowhere. The Dungeon Master's own edits grow it too, only more slowly.
- **Fix:** keep only the last few announcements (a screen reader reads the newest), and leave `ariaAnnouncements` and `errors` out of autosave, as `save()` already does for the file.

### 3. Roster churn keeps a real Player off the roster: moderate

`heardFrom` in `src/sharing/roster.ts` keeps at most 50 Players who Control nothing, dropping the oldest first, as ADR 0004 (g) says. A Player's hello is sent only when their socket opens, when the Dungeon Master comes back after being away or Suspended, or when they change their display name (`playerClient.ts`, `sayHello` and `helloDue`). So a link holder who sends hellos under 50 fresh Player keys pushes every real Player who isn't yet a Controller off the roster, and they don't come back until one of those happens. `grant` in `useDungeonMasterSharing.ts` grants only to a Player on the roster, so the Dungeon Master can't grant them Control.

Measured: after 50 hellos from other keys, the first Player is gone from the roster.

- **Cost:** 50 hellos: about 10 seconds on one connection. Nothing links a hello to the connection it came on (finding 4), so one connection is enough.
- **Checked today:** the cap bounds the roster's size, not who can fill it.
- **Fix:** for #242 to choose. Options: Players re-send their hello now and then, and the roster drops the Player heard from least recently instead of the one heard from first; a cap on how many new Players join the roster each minute; blocking a Player identity.

### 4. Player keys from hellos are never forgotten: moderate

`learnKey` in `src/sharing/dungeonMasterClient.ts` adds every new Player key that a hello brings to `playerKeys`, with two HKDF derivations, and `onHello` in `useDungeonMasterSharing.ts` adds its counter to `counters`. Neither map is ever pruned while the page is open, even after the roster has dropped the Player. Each hello also sets the roster, which re-renders the Dungeon Master's app.

Measured in Node: about 850 bytes for each remembered key. A link holder sending hellos with fresh keys at the relay's limits, 5 a second on each of up to 49 connections, grows the Dungeon Master's tab by roughly 200 KB a second, about 0.7 GB an hour. The cost of re-rendering on every hello was not measured.

- **Checked today:** only by the relay's per-connection rate and connection cap. Whether those hold against many IPs is #240's question.
- **Fix:** keep `playerKeys` and `counters` only for Players on the roster or saved as Controllers, dropping an entry when the roster drops its Player; and coalesce roster updates so a burst of hellos renders once.

### 5. A Grant's high-water mark comes from the last hello, not the last intent: low

`grant` in `useDungeonMasterSharing.ts` gives a new Controller the mark `counters.current.get(playerId)`, which is the counter in their latest hello. A hello carries the counter as it stands (`PlayerAppWrapper.tsx`), and intents sent since raise it without the Dungeon Master's `counters` hearing of it. The saved mark that tracks intents goes away when Revoke Control leaves a Player holding nothing (`pruneSavedControllers` in `src/state/ControlManager.ts`). So after Revoke Control and a new Grant of the same Creature, intents the Controller sent after their last hello are above the mark again. `onHello` also overwrites `counters` with whatever counter a hello carries, so a replayed old hello lowers it, where `rememberHello` keeps the higher.

Measured: a damage intent applied, then Revoke and Grant with the hello's counter, then the same sealed intent again, applies twice.

- **Who can:** only someone holding the Controller's sealed frames, which the relay forwards to the Dungeon Master alone. That's the relay itself. ADR 0004 (h) claims the relay can't replay; the map puts the relay acting alone out of scope. Give back is not affected: it uses the mark saved with the release.
- **Fix:** keep the highest counter heard from each Player, from hellos and from every intent that opens, and grant with that; or keep a Player's mark after Revoke Control until Stop Sharing.

### 6. Display names can dodge the Player ID suffix: low

`isDisplayName` in `src/sharing/playerIdentity.ts` checks only that a name is a string of at most 40 UTF-16 code units. `playerLabels` in `roster.ts` adds the Player ID suffix only when two names are the same after trimming. Measured: `Alice`, `Alice` followed by a zero-width space, and `Аlice` with a Cyrillic А all show as `Alice` with no suffix. Bidirectional controls and other invisible characters pass too. React renders names as text, so this is spoofing, not markup.

- **Checked today:** ADR 0004 accepts display-name spoofing, and relies on the suffix. The suffix is what this gets past.
- **Fix:** for #242. Options: strip control and format characters (`\p{C}`), compare names after Unicode NFKC and case folding, or show the suffix always.

### 7. Numbers: any safe integer is taken: low

`damage`, `heal`, `setMaxHp` and `setTempHp` take any whole number from 1 to `Number.MAX_SAFE_INTEGER`; `setAc` from 0; `setInitiative` any safe integer, negative included (`isAmount`, `isArmorClass` and `Number.isSafeInteger` in `src/state/ControllerIntents.ts`). The Dungeon Master's own fields set no upper limit either. Spell slots are capped by `maxSpellSlots`, Limited Uses by `MAX_LIMITED_USES` and the Limited Use's total, spells and abilities by `MAX_SPELLS_AND_ABILITIES`. Huge numbers stay exact enough and only stretch the card's layout. This is ADR 0004's accepted "abuse of allowed edits"; #242 asks whether to limit it.

### 8. Control is checked as each intent is applied, for every op: none

`useDungeonMasterSharing.ts` applies each intent inside the `setBattle` updater, against the state as it is then. `receiveControllerIntent` drops it unless its sender is a saved Controller and its counter is above their mark; `applyControllerIntent` then drops it unless the target Creature's `controllerId` is the sender's Player ID, before any op runs. That covers `releaseControl` too. A repeated release finds the Creature no longer theirs and does nothing. The release records the mark that includes its own counter, so Give back (a Dungeon Master button, never an intent) can't let it replay. An intent for a Player whose hello hasn't opened is dropped in `hearPlayer`, because there's no key to open it.

### 9. Ids of another Creature's notes, spells and Limited Uses: none

Each id is looked up on the target Creature alone: notes by `hasNote` and `updateNoteForCreature`; spells and abilities by `locateSpell` on the target's own list; Limited Uses by `setLimitedUseUsed` and `pendingRecharges`; `undoRemoval` by a removal whose `creatureId` is the target. Legendary Actions are refused by `checkedUse`, `removeSpell` and `undoRemoval` guards, and `setLimitedUseUsed` matches `usedAs === 'limitedUse'` only.

### 10. Odd types, NaN, Infinity, fractions, prototype keys, deep nesting: none

- JSON can't carry NaN or Infinity, and every number field is checked with `Number.isSafeInteger` or `isUses`, which refuse fractions, strings and negatives where a minimum is set.
- `openIntent` refuses an op not in `CONTROLLER_OPS` and a `creatureId` that isn't a safe integer; `applyControllerIntent` uses `Object.hasOwn(APPLY, op)`, so `toString` or `constructor` do nothing.
- Player keys are held in a `Map`, and Player IDs are SHA-256 output, so `__proto__` can't be one. The `playerId` an intent claims only selects a key already learnt.
- The state managers build new spells, abilities and changes from checked fields, never storing the object sent, so extra or nested fields go no further. A frame is at most 16 KiB.
- Each Player frame is handled through `inOrder`, which drops a step that throws and carries on with the next. No intent handler was found that throws on a well-formed frame with odd values.

### 11. Counters: overflow, replay, reorder, two tabs, jumping to the maximum: none

Counters must be safe integers of 0 or more (`isCounter` in `playerMessages.ts`). A counter at `Number.MAX_SAFE_INTEGER` locks out only the Player whose key sealed it: no one else can seal under that key, so it can't lock out another Controller. That Player's next counter fails the identity check on reload and they become a new Player (`isIdentity` in `playerIdentity.ts`). Replays at or below the mark, and reordered intents below it, are dropped (`receiveControllerIntent`). A replayed hello can't lower a saved Controller's mark (`rememberHello`); see finding 5 for the in-memory counter. Two tabs racing on one counter lose a message, as ADR 0004 accepts.

### 12. Dev-tools sends: none beyond what ADR 0004 accepts

From a console, a Player or Controller can send any intent on the list. Without Control it is dropped. With Control:

- **A forced Recharge roll:** `answerRecharge` takes only a whole number from 1 to 6 for a prompt still pending, and the first answer settles it (`isD6` in `src/state/RechargeManager.ts`). Always sending 6 is accepted in ADR 0004. A Controller can also answer before the Dungeon Master does, or send Not now.
- **Repeated releases:** the first ends Control; the rest do nothing (finding 8).
- **Many intents a second:** the relay limits each connection, not each Player, so several connections multiply the rate. That feeds findings 1 and 2.

## Not covered here

- Connection floods and the relay's own limits: #240.
- What a crafted battle message does to a Player: #237.
- Remedies for trolling and spoofing: #242.
