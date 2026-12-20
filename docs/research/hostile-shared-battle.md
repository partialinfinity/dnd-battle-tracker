# Can a hostile Shared Battle hurt a Player's device?

Research for [#237](https://github.com/partialinfinity/dnd-battle-tracker/issues/237), attacker (b) on the map [#236](https://github.com/partialinfinity/dnd-battle-tracker/issues/236). Read against `origin/main` at `ce4df0b`. Each behaviour marked "tried" was run locally, in a throwaway Vitest file (jsdom, React 19) that rendered `PlayerApp` inside the app's `ErrorBoundary` with crafted `battle` and `view` props. The file was not committed. No traffic went to production, a PR preview, Cloudflare or dnd5eapi.

## Summary

A crafted Shared Battle can crash or freeze a Player's tab, and can put a link of the sender's choosing on a Controller's card. It can't run script, inject markup, pollute prototypes, write to the Player's `localStorage`, or make the Player's device send a request without a click. None of these findings meets the map's bar for "serious". Only the Dungeon Master can send them, or someone holding the battle file (which carries the secret, ADR 0001, Consequences). That person can already stop the Battle for everyone, and the damage lasts only as long as they keep sending.

| # | Finding | Possible? | Cost to the Player | Severity |
| - | ------- | --------- | ------------------ | -------- |
| 1 | A message of the wrong shape crashes the whole Player Session | Yes, tried | Error page, socket closed, until they reload | Low |
| 2 | A huge spell-slot or Limited Use count freezes or crashes the tab | Yes, tried | Tab hangs or runs out of memory, for every message while it's sent | Moderate |
| 3 | A Condition's link on a Controller's card goes wherever the message says | Yes, tried | A phishing link styled as a rules link. `javascript:` is blocked | Low |
| 4 | Oversized arrays, strings or deep nesting | Bounded by the relay | Some jank at most; deep nesting in a field crashes it (as #1) | Low |
| 5 | Script or markup injection | No, tried | None | None |
| 6 | Prototype pollution | No, tried | None | None |
| 7 | Filling or corrupting `localStorage` | No | None (the SRD cache only grows on a click, bounded by the SRD) | None |
| 8 | Requests the Player didn't ask for | No, without a click | One dnd5eapi lookup per details opened, of an SRD id the sender picks | Low |

## Who can send a crafted message

- Every message to a Player is AES-256-GCM sealed under the Battle Key (`src/sharing/battleKey.ts:46-73`), and the relay forwards binary frames to Players only from a connection that presented the proof (`worker/index.ts:119-121`, `worker/index.ts:194-199`).
- A Player holds the Battle Key but not the proof, so they can't publish. Their frames go to the Dungeon Master alone (`worker/index.ts:124-128`). A third party without the link can't make a frame that opens: `openMessage` returns null and the Player shows `unreadable` (`src/sharing/playerClient.ts:179-184`).
- So the attacker is the Dungeon Master, or anyone given the battle file, which holds the secret and lets them take over as the Dungeon Master, visibly (ADR 0001, Consequences; ADR 0004, Consequences).
- A Controller's part is sealed under a key derived from their Player key (`src/sharing/controllerViews.ts`, ADR 0004 Design). The Dungeon Master learns every Player key from the hello, so they can craft a part for any Player who has said hello, Controller or not (`src/sharing/playerClient.ts:194-199` only checks the Player ID is a key in `controllers`).

## How a message reaches the screen

1. `read` parses the opened text and casts it: `JSON.parse(text) as DungeonMasterMessage` (`src/sharing/playerClient.ts:185`). Nothing checks the shape.
2. A part is opened and cast the same way: `JSON.parse(text) as ControllerView` (`src/sharing/controllerViews.ts:18`), inside a `try` that turns a bad part into null.
3. `handle` puts `message.battle` straight into the session state (`src/sharing/playerClient.ts:204-213`).
4. `PlayerApp` lays the view over the battle with `withControllerView` (`src/display/controlledBattle.ts:25-51`) and renders `Creatures`. Other Players' Creatures render as `PlayerCard`; a Controller's own Creatures render as the Dungeon Master's card (`CreatureWrapper`), with `SpellRows` and, while active or expanded, `ExpandedCreature`.
5. A step that throws is dropped by the `inOrder` queue, and the ones after it still run (`src/sharing/inOrder.ts:8-14`). A render that throws reaches the one `ErrorBoundary`, around the whole app (`src/components/app/App.tsx:24-32`).

What protects the Player today is all generic: the relay's size and rate limits, the AES-GCM tag, `inOrder`'s catch, React's escaping, React 19 blocking `javascript:` URLs, and `encodeURIComponent` in `src/srd`. Nothing on the Player's side checks what the Dungeon Master's device is trusted to have checked.

## 1. A message of the wrong shape crashes the Player Session

Possible, tried. Each of these sent the app to its error page (`.main__error`):

- `battle` a number, or `creatures` a string: `withControllerView` and `Creatures` call array methods on it.
- A Creature's `name` an object (React: "Objects are not valid as a React child"), or its `conditions` a number (`PlayerCard` calls `.some`).
- A Limited Use entry missing the fields its row reads.

Cost: the `ErrorBoundary` is above `PlayerAppWrapper`, so its effect cleanup closes the socket (`src/components/app/PlayerAppWrapper.tsx:55`). The Player sees the error page and can't recover until they reload, even if the next message is good. Nothing is saved, so a reload after the sender stops brings the Session back.

Checked today: only invalid JSON is caught (`inOrder`), and a part that won't open. A message that parses is trusted whole.

Severity low: the Dungeon Master can already end the Session for everyone by stopping sharing. It matters more as robustness: an honest Dungeon Master's bug, or a future version skew, would take every Player down the same way.

## 2. A huge count freezes or crashes the tab

Possible, tried. `spellRows` takes a slot level's total straight from `totalSpellSlots` (or `usedSpellSlots`) and a Limited Use's from `entry.total` (`src/display/spellRows.ts:78-106`). `SpellRows` then draws one pip per use with `Array.from({ length: pips.total }, ...)` (`src/components/creature/card/spells/SpellRows.tsx:243`). These rows render on a Controller's own card without opening anything.

- `totalSpellSlots: { "1st": 100000 }` drew 100,000 pips and took about 2 seconds to render in jsdom; time grows with the count.
- `2 ** 32` threw `RangeError: Invalid array length`, which crashed the Session as in #1.
- A count around 10 million, about 20 bytes of JSON, makes the tab hang or run out of memory. Every new Battle message, up to 5 a second, renders it again.

Cost: the Controller's tab freezes, and on a phone the browser may kill it. Reloading freezes it again for as long as the sender keeps the count in their messages.

Checked today: the Dungeon Master's state manager caps a slot level at `maxSpellSlots` (`src/state/CreatureManager.ts:613-615`) and a Limited Use at `MAX_LIMITED_USES`, and a Controller's intents go through those (`src/state/ControllerIntents.ts:115-122`). The Player trusts the Dungeon Master's device to have done so. Nothing at render caps the count.

Severity moderate: a few bytes buy unbounded work on someone else's device. It still needs the Dungeon Master's role, and stops when they stop.

## 3. A Condition's link goes wherever the message says

Possible, tried. The Dungeon Master's projection sends each Condition object whole, `url` included (`src/sharing/projection.ts:83`, `src/sharing/projection.ts:156`). The Controller's card renders it, while the Creature is active or expanded, through `ExpandedCreature` → `CreatureNoteList` → `Condition`, as `<ExternalLink url={condition.url}>` (`src/components/creature/Condition.tsx:18`, `src/components/page/ExternalLink.tsx:28`). The Player's own card for others' Creatures (`PlayerCard`) shows Conditions as chips with no link.

- A `url` of `https://evil.example/` was rendered as the link's `href`.
- A `url` of `javascript:alert(1)` was replaced by React 19 with `javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')`, so it runs nothing.

Cost: a link that looks like the rules link for "Blinded" opens a page of the sender's choosing in a new tab (`rel="noopener noreferrer"`). Phishing, at most.

Checked today: only React's `javascript:` block. The Player doesn't derive the link from the Condition's name, though every honest link comes from the fixed list in `src/domain/conditions.ts`.

Severity low.

## 4. Oversized arrays, strings and deep nesting

Bounded. The relay closes a Dungeon Master frame over 256 KiB and a connection sending more than 5 a second (`worker/index.ts:108-117`, `LIMITS` in `src/sharing/protocol.ts:216-223`). A Player can't be sent more than that, whoever sends it.

- 2,500 Creatures is about 340 KB of JSON, so a full frame holds roughly 1,900. 2,500 rendered in about 0.4 seconds in jsdom: some jank at 5 a second, not a freeze.
- `JSON.parse` of 130,000 nested arrays took 10 ms and didn't overflow.
- 20,000 nested arrays as a Creature's `name` crashed the render (React recurses into nested children), as #1.
- A long string renders as one text node.

The counts in #2 are the way past this bound: a small number, not a big message.

Severity low.

## 5. Script or markup injection

Not possible, tried. Every name, Alias, note, Condition text, spell name and description reaches the DOM as a React text child or attribute, so React escapes it. A name of `<img src=x onerror=alert(1)>` and a note of `<script>alert(1)</script>` made no `img` or `script` element. There's no `dangerouslySetInnerHTML` or `innerHTML` in `src`. SRD text goes through `markdownBlocks`, which returns plain data for React to render, never HTML (`src/display/markdown.ts`), and that text comes from dnd5eapi, not the message. Links: see #3. The health bar's CSS custom property is a computed step, not a value from the message (`src/components/player/PlayerCard.tsx:16-31`).

## 6. Prototype pollution

Not possible, tried. `JSON.parse` makes `__proto__` an own property, not the prototype. The Player's path only reads the message, spreads it into new objects (`{ ...state, ...next }`, `src/sharing/playerClient.ts:122`), and keys `Map`s and `Set`s by id (`src/display/controlledBattle.ts:40-46`). Nothing assigns by a key from the message. A battle and view with `__proto__` and `constructor.prototype` keys, sent through `withControllerView` and a render, left `Object.prototype` unchanged.

## 7. The Player's `localStorage`

Not touched by a message. The Player writes three things:

- Their identity, under a key made from the Battle ID in the link, holding only their own Player key, counter and display name (`src/sharing/playerIdentity.ts:52-63`). Read back through `isIdentity`, so a corrupt value is replaced, not trusted.
- The theme.
- The SRD cache (`src/srd/cache.ts`). It saves only what dnd5eapi returns, and only once it parses (`fetchMonster` and `fetchSpell` throw without an `index`, `src/srd/dnd5eapi.ts:188-250`). Writes swallow a full or blocked store (`src/srd/cache.ts:19-25`). Its keys are the ids the message names, so a sender could cache every SRD entry under the Player's origin, one click each. That is bounded by the size of the SRD. Whether dnd5eapi answers one entry under several spellings, which would store it under several keys, wasn't tried, to keep traffic off dnd5eapi.

Severity none.

## 8. Requests the Player didn't ask for

None without a click. A Controller's part carries `srdSpell` and `srdMonster` ids. They are looked up only when the Controller opens a spell's details or the Add panel (`useSpellLookup` from `SpellDetails` and `SrdInfo`; `useSrdReaction` from `AddSpellPanel`), always from the fixed dnd5eapi host, with the id encoded into one path segment (`src/srd/dnd5eapi.ts:17`, `:53`, `:189`, `:247`). An id of `..` resolves to the API's root, still on dnd5eapi, and fails as malformed. ADR 0006 already says each device looks up SRD text itself. No message makes the Player load an image, a stylesheet, or any other host. The one link is #3, which needs a click.

Severity low: a click on details tells dnd5eapi, by the Player's IP, which SRD entry the sender picked.

## Suggested fixes

1. **Read messages, don't cast them (#1, #2, #3, #4).** Replace the two casts (`playerClient.ts:185`, `controllerViews.ts:18`) with a reader that returns a `SharedBattle` or `ControllerView` of the right shape, or null. It keeps known fields of the right type, clamps counts to the state manager's own limits (`maxSpellSlots`, `MAX_LIMITED_USES`) and text to the intent limits, and drops anything else, `url` included. A message that fails keeps the last good one, as a part that won't open does today. This fixes the class, for honest bugs and version skew too.
2. **Take Condition links from the Condition's name (#3).** Look the link up in `src/domain/conditions.ts` on the Player's side, and stop sending `url` and `id` in `projection.ts`.
3. **Cap pips at render (#2).** Draw at most `MAX_LIMITED_USES` or the level's `maxSpellSlots` pips, whatever the count. This also guards the Dungeon Master's own screen against a crafted battle file (attacker (c)), which this research didn't check.
4. **Keep the Session alive through a bad render (#1).** An error boundary around the Player's `Creatures`, reset by the next Battle, would show "This battle can't be shown" and keep the socket, instead of the whole-app error page.

## For the other tickets

- A crafted battle file or autosave (attacker (c)): `saveFormat.ts` doesn't clamp spell-slot totals, Limited Use totals or Condition links as it loads. If the load path doesn't either, #2 and #3 reach the Dungeon Master's own screen and every Controller's. Not checked here.
