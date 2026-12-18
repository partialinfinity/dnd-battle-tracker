# What the 2024 SRD API gives for spells and monster abilities

Research for [#155](https://github.com/partialinfinity/dnd-battle-tracker/issues/155), part of [#154](https://github.com/partialinfinity/dnd-battle-tracker/issues/154). Measured on 18 December 2026.

## Answer

`https://www.dnd5eapi.co/api/2024` gives enough for both spells and monster abilities, with three gaps:

1. **The Legendary Action pool size is not published.** It can be derived: every SRD pool is 3, or 4 in lair exactly when the monster has `xp_in_lair`.
2. **Two stat block entries are missing**: the Unicorn's *Unicorn's Blessing (3/Day)* and the Pirate Captain's *Captain's Charm*, both bonus actions.
3. **One stat block is missing**: the Octopus.

No second source is needed while the app runs. Open5e has both missing bonus actions, but it does not give the pool size either.

## Sources and method

- The live REST and GraphQL APIs. All 341 monsters and all 339 spells were fetched one at a time and analysed.
- The API's source, [5e-bits/5e-srd-api](https://github.com/5e-bits/5e-srd-api) at `d9cfb27` (its data is in `packages/5e-database`; [5e-bits/5e-database](https://github.com/5e-bits/5e-database) is deprecated).
- [SRD 5.2.1](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf), as text extracted with `pypdf`. Stat blocks and spells were matched to the API by name.
- [Open5e v2](https://api.open5e.com/v2/), only to check the gaps.

The SRD comparison is automated over extracted two-column text. It checked names, usage limits, spell lists and entry headings. It did **not** compare descriptions word for word.

## Spells

### Size and list

- 339 spells, the same set as the SRD 5.2.1 spell headings. 27 are cantrips; levels 1 to 9 hold 57, 57, 42, 34, 38, 31, 20, 17 and 16.
- `GET /spells` returns only `index`, `name`, `level` and `url`: 32,405 bytes.

### Fields of `GET /spells/{index}`

| Field | Present on | Notes |
| --- | --- | --- |
| `name`, `level`, `school`, `classes`, `subclasses` | all | |
| `casting_time` | all | Free text: `Action` (256), `Bonus Action`, `1 minute`, and sentences such as `Reaction, which you take when ...` |
| `range`, `duration` | all | Free text |
| `concentration`, `ritual`, `components` | all | |
| `material` | 189 | On every spell with an `M` component |
| `description` | all, none empty | Newlines and some Markdown (see below) |
| `higher_level` | 103 | |
| `damage`, `dc`, `area_of_effect`, `attack_type`, `heal_at_slot_level` | 89, 128, 85, 21, 5 | Too patchy to rely on; the description is complete without them |

Rendering the details has three catches:

- **Upcast text is in two places.** 103 spells use `higher_level`. Another 21 keep it inside `description` (15 as "Cantrip Upgrade", 6 as "Using a Higher-Level Spell Slot"). No spell with such text in the SRD lacks it in both.
- **Markdown tables** appear in `description` (Creation, Divine Word, Reincarnate, Teleport) and in `higher_level` (Animate Objects, Find Steed, Giant Insect, Summon Dragon).
- In those last four, `higher_level` holds a whole summoned stat block (up to 1,553 characters).

### Response and total sizes

| What | Bytes |
| --- | --- |
| Spell list | 32,405 |
| One spell: smallest / median / largest | 659 / 1,314 / 4,123 |
| All 339 REST spell responses together | 478,066 |
| `description` + `higher_level` alone (characters) | 236,354 (median 553, max 3,464) |
| All spells in one GraphQL query, text fields below | 332,540 (80,077 if gzipped) |

### Fetching many at once

- REST has no bulk detail endpoint. The list filters (such as `?level=3`) return the same summaries.
- GraphQL (`POST https://www.dnd5eapi.co/graphql/2024`) does. `limit` defaults to **100**, so ask for more:

  ```graphql
  { spells(limit: 500) { index name level description higher_level casting_time
      range duration concentration ritual components material school { name } } }
  ```

  This returned all 339 in about 1.5 s. It also filters by level, school, class and others.
- The server sent no compressed response, even when asked with `Accept-Encoding: gzip`, so 333 KB crosses the network. REST responses carry an `ETag` but no `Cache-Control`.
- Rate limit: `X-Ratelimit-Limit: 100`, over a window of a few seconds at most. The source defaults to 50 per second ([`server.ts`](https://github.com/5e-bits/5e-srd-api/blob/main/apps/api/src/server.ts)). One request per spell, on demand, stays far inside it.

For the tracker, fetching one spell when its details are first opened costs 1 to 4 KB. Holding every description costs about 333,000 characters of `localStorage`, which fits but is only worth it for offline use of spells never opened.

## Monster abilities

A monster has `special_abilities` (the SRD's Traits), `actions`, `bonus_actions`, `reactions` and `legendary_actions`. Each entry has `name` and `desc` (never empty), and optionally `usage` and `spellcasting`.

The API has 341 monsters; the SRD has 332 stat blocks. 323 match by name. The other 18 API monsters are the Vampire and five lycanthropes split into three forms each (linked by `forms`). Of the other 9 SRD blocks, 6 are those unsplit creatures, Avatar of Death and Giant Fly are blocks that belong to magic items, and the Octopus is missing.

### Legendary Actions

- 32 monsters have `legendary_actions` (29, plus the three Vampire forms), 87 entries, 2 to 4 per monster.
- An entry is only `name`, `desc` and sometimes `dc`, `damage` or `spellcasting`. There is **no cost field**, because SRD 5.2 has no costs: each Legendary Action expends one use.
- 44 entries (counting Vampire forms) say the monster "can't take this action again until the start of its next turn". That is only in `desc`.
- 29 entries cast a spell. Only 7 have a `spellcasting` object. The other 22 name the spell in prose ("uses Spellcasting to cast Scorching Ray"), so it can't be linked to a spell id without reading the text.

### The pool size

The pool is absent from REST, GraphQL and the source model. The SRD states it in each stat block:

| SRD text | Stat blocks |
| --- | --- |
| Legendary Action Uses: 3 (4 in Lair) | 27 |
| Legendary Action Uses: 3 | 3 (Solar, Tarrasque, Unicorn) |

So: **a monster with `legendary_actions` has a pool of 3; in lair it has 4 if it has `xp_in_lair`.** This holds for every SRD block. 29 API monsters have `xp_in_lair` (the Vampire counted three times), all of them legendary, and none of the three without an in-lair pool has it. It is a derived rule, not a published value, so a future monster could break it.

The rules ([SRD 5.2.1, "Monsters", p. 257](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf)): a use is taken immediately after another creature's turn, all expended uses return at the start of the monster's turn, and none can be taken while Incapacitated.

### Legendary Resistance

A `special_abilities` entry named `Legendary Resistance`, on 34 monsters:

```json
{ "type": "per day", "times": 3, "times_in_lair": 4, "rest_types": [] }
```

| `times` / `times_in_lair` | Monsters |
| --- | --- |
| 3 / 4 | 17 |
| 4 / 5 | 12 |
| 3 / none | 2 |
| 4 / none | 2 |
| 6 / none (Tarrasque) | 1 |

It matches the SRD for every block. Two monsters have it without Legendary Actions (Balor, Pit Fiend). The count is in `usage`, not the name.

### Recharge and other limits

`usage` has these shapes:

| `usage.type` | Other fields | Entries |
| --- | --- | --- |
| `recharge on roll` | `dice: "1d6"`, `min_value` 4, 5 or 6 (5, 69 and 14 entries) | 88 |
| `per day` | `times`, and `times_in_lair` for Legendary Resistance | non-LR: on 24 monsters |
| `recharge after rest` | `rest_types: ["short","long"]` | 1 (Cloaker, Phantasms) |

- 88 monsters have a recharge ability, each exactly one. All values match the SRD.
- A recharge is `min_value` to 6. A recharge ability also returns after a Short or Long Rest (SRD p. 257).
- Restrictions that aren't usage limits are only in the name, such as `Entangling Rope (Requires Magic Rope)` and `Spike (level 5 version)`.

### Spellcasting

67 monsters cast spells, through 90 entries with a `spellcasting` object (`ability`, `dc`, `modifier`, `components_required`, `spells`). Each spell has `index`, `name`, `level`, optionally `usage` and `notes`.

- Every spell `index` resolves to a spell. At-will and X/Day lists match the SRD for every matched block.
- Per spell `usage`: `at will` (153) or `per day` with `times` 1 (129) or 2 (19). These are all in `actions`.
- `level` is the level the monster casts at, which is higher than the spell's own in 41 cases.
- `notes` (28) holds restrictions such as "Self only" or "Cast twice".

The limit is not always on the spell. When no spell in an entry has its own `usage`, the entry's `usage` covers them, shared between them:

| Case | Example | Meaning |
| --- | --- | --- |
| Spell has `usage` | Lich, Spellcasting | Each spell at will or X/Day |
| Entry `per day` | Archmage, Protective Magic (3/Day): Counterspell or Shield | One shared Limited Use |
| Entry `recharge on roll` | Pit Fiend, Hellfire Spellcasting; Drider | One shared recharge |
| Entry `recharge after rest` | 1 bonus action | One shared use |
| Neither | Legendary Actions, the Lich's Protective Magic, the Imp's Invisibility | At will (a Legendary Action still costs a use) |
| Neither, but limited in prose | Coven Magic (Green, Night and Sea Hag) | Each of six spells once per Long Rest, **not structured** |

### Pact Magic

No monster mentions Pact Magic or spell slots. Pact Magic is a Warlock class feature, so there is nothing to prefill: a Dungeon Master enters it by hand as a Limited Use.

## What this means for `src/srd`

[`dnd5eapi.ts`](../../src/srd/dnd5eapi.ts) on `main` keeps only per-day spell limits. Prefilling what [#154](https://github.com/partialinfinity/dnd-battle-tracker/issues/154) settled also needs:

- at-will spells, and each spell's `level`, `index` and `notes`;
- entry-level `recharge on roll` and `recharge after rest`, with and without spells;
- per-day entries that have no spells, including Legendary Resistance (`times`, `times_in_lair`);
- `legendary_actions`, `desc` text, and `xp_in_lair` for the pool;
- a new cache prefix, since the saved shape changes (`srd:v1:` in `cache.ts`).

The two missing bonus actions, the Octopus and Coven Magic's limit are small enough to leave to hand entry, or to patch in a committed table as ADR 0005 does for initiative.

## Licences

- **SRD 5.2.1 content** is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/legalcode). Its legal page asks for this attribution: "This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode." The README on `main` has this statement for "5.2".
- **dnd5eapi's code and database** are [MIT](https://github.com/5e-bits/5e-srd-api/blob/main/LICENSE.md). The deprecated database README still says the underlying material is under the OGL 1.0a, which is about the 2014 SRD's history; SRD 5.2.1 itself states CC BY 4.0.
- **Open5e** labels its `srd-2024` document [CC BY 4.0](https://api.open5e.com/v2/documents/srd-2024/).
