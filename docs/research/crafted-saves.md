# Can a crafted Battle file or autosave break the Dungeon Master's tool?

Research for [#239](https://github.com/partialinfinity/dnd-battle-tracker/issues/239), part of the security audit map [#236](https://github.com/partialinfinity/dnd-battle-tracker/issues/236). Attacker (c): a corrupt or crafted Battle file, or a tampered autosave.

Everything here was read from this repo's code at `ce4df0b` (origin/main, 2026-12-20) and checked with throwaway local tests: Vitest integration tests that put a crafted Battle in jsdom's `localStorage` or load it through the Battle Menu's file input, unit tests against `SaveManager.load`, and Node (V8) for parser limits. No attack traffic went anywhere else.

## How a Battle is loaded today

- A Battle file is read as text (`src/util/fileSystem.ts`, `FileReader.readAsText`, no size limit) and the autosave comes from `localStorage['battle']` (`src/util/localStorage.ts`). Both go through `loadState` in `src/state/SaveManager.ts`.
- `JSON.parse` failure, or a falsy result, gives the empty Battle with "An unexpected error occured" (`getLoadStateJson`, `loadState`).
- The only gate on shape is the save format: `toCurrentSaveFormat` (`src/state/saveFormat.ts`) accepts anything whose `saveFormatVersion` is `6`, or anything whose `battleTrackerVersion` starts with `5.` (it then maps `creatures`, if it is an array, through the format 5 converter). Nothing else about the Battle is checked: `SaveManager.ts` line 21 says so, "A loaded Battle is trusted to have the shape it was saved with."
- `loadSharing` then keeps `battleId` and `battleSecret` if they pass `isBattleId` and `isSecret`, and keeps the sharing state, except that a file in state `sharing` opens Suspended. An autoload keeps `sharing` as it was. Every other field is spread through unchanged, unknown fields included. Only `removals` is dropped, and `errors`, `ariaAnnouncements`, `battleTrackerVersion`, `saveFormatVersion` and `loaded` are overwritten.
- The whole app sits in one `ErrorBoundary` (`src/components/app/App.tsx`, `src/components/error/ErrorBoundary.tsx`). Its page says "Something went wrong!" and offers only a link to `/` and to GitHub issues.

## Findings

| # | Area | Severity | Possible? |
| --- | --- | --- | --- |
| 1 | Sharing state carried in a Battle file | **Serious** | Yes. Details withheld pending advisory |
| 2 | Autosave that crashes every reload | Moderate | Yes, from a tampered or corrupt autosave. Not found from a file |
| 3 | No shape check on load, format 5 converter included | Low | Yes: a file crashes the app until reload |
| 4 | `autoSaveError` and other transient fields taken from a file | Low | Yes |
| 5 | Links taken from a file (`Condition.url`, `statBlock`) | Low | Yes, ordinary `https:` links only |
| 6 | Script or markup through names, notes or spell text | None | No |
| 7 | Prototype pollution | None | No |
| 8 | Huge files and deep nesting | Low | Autosave turns off, no freeze or crash seen |
| 9 | Other planted state: high-water marks, `releases`, Hidden Creatures | Low | Yes, see notes |
| 10 | Other `localStorage` entries | None to low | Player identity and theme are checked, the SRD cache isn't |
| 11 | The Offline Download | Same as above, plus one open question | See notes |

### 1. Sharing state carried in a Battle file: serious

Serious finding in how a loaded Battle's sharing state (Battle ID, secret and Control) is kept and then used by Start Sharing and Resume. Details withheld pending a private security advisory on the fork. It falls under the map's "must fix" bar.

Where it is checked today: `loadSharing` in `src/state/SaveManager.ts` checks only the format of the Battle ID and secret, and `startSharing` in `src/state/BattleManager.ts`. Neither checks where they came from.

### 2. An autosave that crashes every reload: moderate

Possible. Tested by putting each crafted Battle in `localStorage['battle']` and opening the app. Each of these shows the error page on load, and the autosave is left as it was, so every reload shows it again:

- `{"saveFormatVersion": 6}` and nothing else
- `creatures` set to `null` or to an object
- a Creature whose `conditions` or `notes` is `null`, whose `name` is a number or an object, or whose `spellsAndAbilities` holds `null`
- `round` set to a string, `turns` set to a number, or `activeCreature` and `turn` pointing past the list
- a format 5 save (`battleTrackerVersion: "5.0.0"`) whose Creature's `spells` is a number, or holds `null`

The autosave stays because the crash happens while rendering, so `useAutoSave`'s effect in `DungeonMasterAppWrapper` never runs. The error page has no way out: its only link reloads `/`, which autoloads the same Battle. The Dungeon Master has to clear the site's data in the browser, and loses the Battle.

How it gets there: `localStorage` can be changed only by same-origin script, a browser extension, dev tools, or a broken write. A crafted file did not do it in testing: loading a file that crashes the render shows the error page, but the autosave keeps the Battle from before, so a reload recovers. A file that rendered without error and only crashed after a reload would brick the app; none was found, but nothing rules it out, since nothing checks the shape. For the Offline Download, see 11.

Cost: nothing, given write access to `localStorage`.

Suggested fix: validate the shape of a loaded Battle (see 3), so a bad autosave gives the empty Battle with "Cannot autoload battle", as an unparseable one already does. Make the error page a way out: a button that downloads the autosave as a file, then clears it and reloads.

### 3. No shape check on load: low

Possible: the gate is `saveFormatVersion === 6`, or a `5.x` version string, and nothing past it. Every shape from 2 crashes the app when loaded from a file too, though a reload recovers it. The format 5 converter maps whatever `spells` holds (`Object.values(spells ?? {})`) and destructures each entry, so a `null` entry throws.

A top-level array, string or number is refused: `loadedSaveFormat` finds no version and the load fails with the version error.

Where it is checked today: `toCurrentSaveFormat` and `loadedSaveFormat` (`src/state/saveFormat.ts`), and the identity checks in `loadSharing`. Nothing else.

Suggested fix: one validator for a loaded Battle, run after `toCurrentSaveFormat` for files and autosaves alike, that keeps only known fields and checks each one's type and range (whole numbers, string lengths at the limits ADR 0004 already sets for intents, at most one `controllerId` per Creature). A Battle that fails is refused with the existing "not compatible" style of error. The validator also covers 4, 5, 8 and 9.

### 4. Transient fields taken from a file: low

`autoSaveError: true` in a file (or an autosave) passes straight through. `useAutoSave` then never writes, and since `window.onbeforeunload` is set only when a write fails, the Dungeon Master gets no error and no warning on closing the tab. Tested: the Battle loads, no error shows, and `localStorage` keeps the earlier Battle. A reload brings back that earlier Battle and loses the session's changes.

Cost: one field in a file. Suggested fix: drop `autoSaveError` (and `selected`, `focusedCreature` and other UI-only fields, if they should not travel) when loading, as `removals` already is.

### 5. Links from a file: low

`Condition.url` goes straight into `<a href>` (`src/components/creature/Condition.tsx`, `src/components/page/ExternalLink.tsx`), and so does a Creature's `statBlock` (`src/components/creature/card/CardHeader.tsx`). A file can point them anywhere.

- `javascript:` links are neutralised by React 19. Tested: the rendered `href` is React's `javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')`.
- Browsers block top-level navigation to `data:` URLs.
- What is left is an ordinary `https:` link to any site, labelled as a Condition or a stat block: a phishing lure, opened with `noopener noreferrer` in a new tab.

Players never get these links: a Player's Conditions have no `url` (`DisplayedCondition` in `src/domain/types.ts`), and `StatBlockLink` renders for the Dungeon Master only.

Suggested fix: rebuild a Condition's `url` from `src/domain/conditions.ts` by its `id` on load, and accept a `statBlock` only if it is an `https://www.dndbeyond.com/` URL, as `monsterSearchUrl` makes them.

### 6. Script or markup through names, notes or spell text: none

Not possible as far as this audit found. There is no `dangerouslySetInnerHTML`, `innerHTML` or `Object.assign` from loaded data anywhere in `src`, so names, aliases, notes and spell text are rendered by React as text. The only attribute sink is `href` (5). An SRD id from a file (`srdMonster`, `srdSpell`) is only used through `src/srd/dnd5eapi.ts`, which passes it through `encodeURIComponent` into a GET on dnd5eapi. There is no Content Security Policy, so if a markup sink were ever added there would be no second line of defence; that belongs to the Hosted app's headers ticket.

### 7. Prototype pollution: none

Not possible. `JSON.parse` defines a `"__proto__"` key as an own property and never sets a prototype. The code that copies loaded records (`{ ...controllers }`, `{ ...releases }`, `Object.fromEntries(Object.entries(...))` in `src/state/ControlManager.ts`) copies own properties, and neither touches `Object.prototype`; checked in Node. Lookups by an inherited name such as `controllers["constructor"]` would be truthy, but every lookup key is a Player ID computed as a SHA-256 on the Dungeon Master's device, or a Creature id number, and `useDungeonMasterSharing` uses `Object.hasOwn`.

### 8. Huge files and deep nesting: low

- Size: `FileReader` and `JSON.parse` have no limit. V8 parsed a 200 MB JSON string in about 0.1 s. A Battle bigger than the `localStorage` quota (about 5 MB in most browsers) loads and renders, then the autosave throws, which is caught: "An error occurred while autosaving the battle", autosave off until reload, and a warning on leaving. Tested with a 6 MB Creature name.
- Nesting: V8's `JSON.parse` doesn't recurse. 10 million levels of `[` parsed in 1.3 s. `JSON.stringify` does recurse and throws `RangeError` well below that. A file with a 200,000-deep array in an unknown field loaded and rendered, and the autosave failed with the same caught error. Saving to a file would throw the same `RangeError` inside the Save handler.
- No freeze or crash beyond that was seen. A file with thousands of Creatures would render slowly, but only for the Dungeon Master who chose to load it.

Suggested fix: refuse a file over a few MB before reading it, and let the validator (3) drop unknown fields, which also removes the deep one.

### 9. Other planted state: low

- **Hidden Creatures and Aliases** in a file are the file author's own Creatures, so planting them reveals nothing the author didn't already have.
- **High-water marks** are compared with `<=` and raised with `Math.max` (`receiveControllerIntent` in `src/state/ControllerIntents.ts`, `rememberHello` in `src/state/ControlManager.ts`). A non-number mark, such as a string, makes `Math.max` give `NaN`, and `counter <= NaN` is always false, so that Controller's replays would never be dropped. Only the relay sees a Player's intents to replay them, and the relay acting alone is out of scope (ADR 0004). A huge mark silences that Player ID's intents. Both concern only Player IDs written into the file, and are part of the area in 1.
- **`releases`**: a planted release shows a Give back for a Player ID the file chose. Granting it takes the Dungeon Master's click. Also part of the area in 1.
- `rechargePrompts` and `legendaryCuesSettled` from a file only show or settle cues.

### 10. Other `localStorage` entries: none to low

- **Player identity** (`player:<Battle ID>`, `src/sharing/playerIdentity.ts`): parsed in a `try` and checked by `isIdentity` (a 256-bit key, a safe non-negative whole-number counter, a display name of at most 40 characters or `null`). Anything else makes a new identity. None.
- **Theme** (`theme`, `src/theme/themeSetting.ts`): only the three known values are used. None.
- **SRD cache** (`srd:v7:<key>`, `src/srd/cache.ts`): parsed in a `try`, with no shape check, and handed to the SRD views as if it came from dnd5eapi. It is refreshed behind each first use, so a bad entry is overwritten on the next load that reaches dnd5eapi, but not offline. Only the app writes it, from dnd5eapi responses, so a tampered entry needs the same access as a tampered autosave. Low; hostile dnd5eapi responses are attacker (h)'s ticket.

### 11. The Offline Download

The same loader and autosave run in the Offline Download. `__SHARING__` is compiled out there, so nothing it loads can connect, but `loadSharing` still keeps a Battle ID and secret, and a Battle saved from the Offline Download carries them into the Hosted app.

Open question, not tested here: the Offline Download runs from a `file://` URL. Whether its `localStorage` is shared with other local HTML files opened in the same browser depends on how the browser treats `file://` origins. If it is shared, any local HTML file the Dungeon Master opens can rewrite the autosave, which makes 2 reachable without an extension or dev tools. Worth a local Playwright check against Chromium, Firefox and WebKit.

## Suggested next steps

1. Open the private advisory for 1 and fix it first.
2. One shape validator for a loaded Battle (3), which closes 2 to 5, 8 and 9.
3. A way out of the error page (2).
4. Check `file://` storage for the Offline Download (11).
