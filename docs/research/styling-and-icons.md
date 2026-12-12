# Research: which styling approaches and icon sets fit this app?

Ticket: [#61](https://github.com/partialinfinity/dnd-battle-tracker/issues/61), part of map [#60](https://github.com/partialinfinity/dnd-battle-tracker/issues/60).
Researched 2026-12-12 against `origin/main` at `d6130b9`. This file lives on the throwaway branch `research/styling-and-icons`, which is never merged.

The comparison table and the recommendation are at the end. The recommendation is input only: the decision belongs to the grilling ticket (#62).

## 1. What the app has today

These facts come from the codebase.

| Fact | Value | How measured |
| --- | --- | --- |
| `src/components/App.css` | 1,505 lines, about 315 rule blocks, about 37 `@media` blocks (breakpoints 280/300/600/825/1175/1565 px) | line count, grep |
| Design tokens | **None.** There are no CSS custom properties and no `var(--…)`. The `--` strings in the file are BEM modifiers such as `alert-dialog--button`. | grep |
| Colours | 7 hex values hard-coded in CSS. `#822000` (the brand red) appears 68 times, `#979aa4` 17 times and `#ebe1ad` 14 times. Another **49 hex colours sit in 34 `.tsx` files**, mostly `fill="#822000"` in the icon components and inline `style` in, for example, `Disclosure.tsx`. | grep |
| Dark mode | None: no `prefers-color-scheme` and no `color-scheme` | grep |
| Markup | 177 `className=` and 40 `style={…}` in `.tsx` | grep |
| Fonts | IM Fell Great Primer SC and Open Sans, loaded from Google Fonts in `index.html`. The Offline Download therefore fetches them from the network, or falls back to system fonts. | `index.html` |
| Icons | 31 hand-inlined SVG components in `src/components/icons`, all from game-icons.net under CC BY 3.0, with credits in `README.md` | `README.md` lines 82-101 |
| Build sizes (`vite build`) | Hosted: main JS 351.6 kB (113.0 kB gzip), CSS 24.0 kB (4.9 kB gzip). Offline Download (`vite build --mode offline`): **404.3 kB** single HTML file (128.6 kB gzip). | ran both builds |
| Offline build | `vite-plugin-singlefile` inlines all JS and CSS into one HTML file (`vite.config.mts`). Because that file is opened from disk, its **raw bytes** are what count, not its gzip size. Every dependency added below lands in it 1:1. | `vite.config.mts` |

### Own accessible widgets (`src/components/widgets`, `src/components/form/ComboboxList.tsx`)

- **`AlertDialog`**: `role="alertdialog"` with `aria-modal`, labelled and described. The focus trap is built from two `tabIndex=0` sentinel divs. Escape is handled by a `keyup` listener on `window`. Nothing makes the rest of the page inert, and focus does not return to the opener on close. Native `<dialog>.showModal()` does all of this in the browser: it moves focus in, makes the rest of the page inert, sets `aria-modal`, and closes on Esc. It has been Baseline widely available since March 2022 ([MDN `<dialog>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog)).
- **`TabList`**: `role="tablist"`, `tab` and `tabpanel` with `aria-selected` and `aria-controls`. It has **no arrow-key, Home or End handling and no roving `tabindex`**: every tab is a separate Tab stop, which the WAI-ARIA tabs pattern does not expect.
- **`Disclosure`**: a correct `aria-expanded` and `aria-controls` button.
- **Menus** (`BattleMenu`, `CreatureToolbar`): `role="menu"` and `menuitem`, with arrow, Home and End handling through `useNavigableList` and click-outside, Tab-out and Escape handling through `useAutoClosable`. These hooks use the deprecated `keyCode`.
- **Combobox** (`ComboboxList`): an ARIA 1.2-style combobox with `aria-activedescendant`, `aria-autocomplete="list"` and a `listbox`. Each option is wrapped in a plain `<div class="combobox-dropdown-group">` inside the `<ul role="listbox">`, which is invalid listbox ownership. It also binds app-specific hotkeys, such as removing a note from the list.
- In short, the widgets work and are better than most hand-rolled code, but they have real gaps (tabs keyboard model, dialog inertness and focus return, listbox structure). A mature headless library or native elements would close these gaps.

### How tests select elements

This matters for migration cost. The ticket assumed the tests select by class name. **They mostly don't.**

- Unit and integration tests (74 files): **460** `ByRole`, `ByText` or `ByLabelText` queries and 12 `data-testid` queries. Only **2** structural selectors exist (`section[data-creature-id]` and `button[aria-expanded="true"]` in `accessibility.test.ts`), plus 2 `.closest('form')` calls in a page object. No test selects by CSS class.
- Playwright specs (`test/*.spec.ts`) use `role=…[name=…]`, `text=…` and `[data-creature-id]` only.
- So restyling is almost free for tests. What **would** break them is a change to roles, accessible names or DOM nesting, for example:
  - menu items becoming `menuitem` where a spec expects `role=menu >> role=button` (`sharing.spec.ts:47`);
  - popups moving into a portal outside the toolbar that `toolbar.locator(...)` scopes to (`sharing.spec.ts:44-49`) or that the `within(toolMenu)` page objects scope to.

  Headless libraries make exactly these changes (they portal popovers and menus by default). Plain CSS does not.

## 2. Styling approaches

### 2.1 Plain CSS on design tokens

- **Compatibility:** Nothing to install. It works with React 19 and Vite 8 as the app is built today.
- **Size:** Adds no JS. Tokenising should shrink `App.css` rather than grow it.
- **Theming:** Native CSS covers it. Set `:root { color-scheme: light dark }` and write colours with `light-dark(light, dark)`. That has been Baseline widely available since May 2024 and follows the OS without a media query ([MDN `light-dark()`](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/light-dark)). To override, set `color-scheme: light` or `dark` on `<html>` from a stored preference. MDN notes that forcing a scheme this way is fine as long as it is a user choice.
- **Accessibility:** Unchanged unless the widgets are improved. The browser can now do much of the hard work:
  - `<dialog>.showModal()` (above) for the alert dialog;
  - the Popover API (`popover="auto"`, light dismiss) for menus. It is **Baseline 2025, newly available since January 2025** ([MDN Popover API](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API)), so older iPads and phones may lack it. Treat it as progressive, or keep `useAutoClosable`.
- **Migration:** It can be done in place and one stage at a time:
  1. Introduce a token layer (`--color-*`, `--space-*`, `--radius-*`, `--font-*`).
  2. Replace the 7 CSS hex values and the 49 inline hex values in `.tsx` (icons should use `currentColor`).
  3. Add dark values.
  4. Then restyle component by component.

  Existing class names and DOM stay, so tests are unaffected. This fits the map's preference to "ship in stages as several smaller PRs" best.
- **Licence:** Not applicable.

### 2.2 Tailwind CSS v4

- **Compatibility:**
  - `tailwindcss` 4.3.5 and `@tailwindcss/vite` 4.3.5, both MIT. The plugin's peer range is `vite ^5.2.0 || ^6 || ^7 || ^8` (`npm view @tailwindcss/vite peerDependencies`), so Vite 8 is supported. It works with any React, since it is CSS only.
  - Tailwind v4 requires **Chrome 111, Safari 16.4 and Firefox 128** ([Tailwind compatibility](https://tailwindcss.com/docs/compatibility)). That rules out older tablets that some Dungeon Masters may use.
- **Size:** A measured Vite 8 build with `@import "tailwindcss"` and about 15 utilities produced **11.5 kB of CSS (2.9 kB gzip)** and no JS. Output grows only with the utilities actually used, so a full app would likely land near today's 24 kB.
- **Theming:** By default `dark:` follows `prefers-color-scheme`. For a toggle, override it with `@custom-variant dark (&:where(.dark, .dark *))` (or a `[data-theme=dark]` selector) and set the class from a small inline `<head>` script that reads `localStorage` and `matchMedia`, following the OS when nothing is stored ([Tailwind dark mode](https://tailwindcss.com/docs/dark-mode)). Tokens live in `@theme` as native CSS variables.
- **Accessibility:** Neutral. It styles, it adds no behaviour.
- **Migration:** The most expensive option.
  - Every one of the 177 `className`s and 1,505 CSS lines is rewritten into markup.
  - Tailwind's Preflight reset changes base styles under the old CSS while both coexist. A staged move therefore needs care, for example importing without Preflight at first or using cascade layers.
  - The docs advise against mixing Tailwind with CSS modules or preprocessors ([compatibility](https://tailwindcss.com/docs/compatibility)).
  - Tests are unaffected, since they don't use classes.
- **Licence:** MIT.

### 2.3 Headless component libraries

Sizes come from a measured Vite 8 + `@vitejs/plugin-react` production build. Each test entry renders an alert dialog, a menu, tabs and a combobox (Radix: popover instead, since it has no combobox). Deltas are over a bare React 19 baseline of 218.3 kB (68.2 kB gzip).

| | Radix Primitives (`radix-ui`) | React Aria Components | Ark UI (`@ark-ui/react`) | Base UI (`@base-ui/react`) |
| --- | --- | --- | --- | --- |
| Version, licence | 1.8.4, MIT ([repo](https://github.com/radix-ui/primitives): "Maintained by WorkOS") | 1.23.0, **Apache-2.0** (Adobe) | 5.40.3, MIT | 1.9.0, MIT (MUI) |
| React 19 | peer `^19.0` | peer `^19.0.0-rc.1` | peer `>=18` | peer `^19` |
| Vite 8 | builds fine (measured) | builds fine | builds fine | builds fine |
| Dialog, Menu, Tabs | yes | yes | yes | yes |
| **Combobox** | **no.** There is no combobox package in the `radix-ui` dependency list. The docs list combobox only as a pattern it aims at ([intro](https://www.radix-ui.com/primitives/docs/overview/introduction)). | yes (`ComboBox`) | yes (`Combobox`, Zag.js machines) | yes (`Combobox`) ([quick start](https://base-ui.com/react/overview/quick-start)) |
| Size added (raw / gzip) | +102 kB / **+32.7 kB** (without a combobox) | +229 kB / +68.2 kB | +192 kB / +55.2 kB | +189 kB / +62.8 kB |
| Styling hooks | `data-state` attributes, `asChild` | default `react-aria-*` classes, `data-*` state attributes, render props, a Tailwind v4 plugin ([styling](https://react-aria.adobe.com/styling)) | `data-scope`, `data-part` and `data-state` attributes | `data-*` attributes, a `className` function |
| Theming | none (bring your own) | none | none | none |
| Last npm publish | 2026-12-11 | 2026-12-02 | 2026-12-10 | 2026-10-09 |

All four follow the WAI-ARIA patterns and handle focus, keyboard and roving tabindex, so all four close the gaps in our tabs, dialog and listbox. React Aria is widely regarded as the most rigorous (screen-reader and touch testing, i18n). It is also the largest here.

**Migration cost (all four):**

- Each widget is replaced, not restyled.
- Popovers are portalled by default, which breaks the `toolbar.locator(...)` and `within(toolMenu)` scoping in the specs and page objects.
- Menu children become `menuitem` in place of `button`.
- The app's own hotkeys in the combobox and menus have to be layered onto the library's key handling, and that needs checking per widget so that no keyboard shortcut regresses.
- Behaviour under jsdom (portals, pointer events) is a risk to prototype, not a verified problem.

### 2.4 Styled component libraries

- **shadcn/ui** (CLI `shadcn` 4.24.1, MIT):
  - **How it works:** Not a dependency. `npx shadcn add` copies component source into `src/components/ui` and needs Tailwind (`@tailwindcss/vite`) plus an `@/` path alias ([Vite install](https://ui.shadcn.com/docs/installation/vite)).
  - **Primitives:** It is built on headless primitives. Its changelog shows **Base UI became the default in July 2026**, with Radix and React Aria also offered ([changelog](https://ui.shadcn.com/docs/changelog)).
  - **Size and theming:** Size is the chosen primitive library plus Tailwind plus the copied code. Theming uses CSS variables and a `.dark` class.
  - **Migration and licence:** Migration cost is Tailwind's and a headless library's combined. Its look is the familiar generic shadcn style, so it would need deliberate restyling to feel like a D&D tool. MIT.
- **Mantine** (`@mantine/core` 9.9.1, MIT):
  - **Compatibility:** Requires **React `^19.2.0`** (met) and `@mantine/hooks`. The Vite setup needs `postcss-preset-mantine` and `postcss-simple-vars`, plus `@mantine/core/styles.css` and a `MantineProvider` ([Vite guide](https://mantine.dev/guides/vite/)).
  - **Size:** Measured: **+216 kB of JS (+64.5 kB gzip) and 268 kB of CSS (39.2 kB gzip)**. The full stylesheet ships even when four components are used, so the Offline Download would roughly double, from 404 kB to about 890 kB.
  - **Theming:** The best built-in theming of any option: `defaultColorScheme="auto"`, `useMantineColorScheme`, and a stored preference in `localStorage` out of the box ([colour schemes](https://mantine.dev/theming/color-schemes/)).
  - **Accessibility and migration:** Good accessibility. Migration means a full rewrite into Mantine components, with the same role and portal effects on tests as the headless libraries, and a strongly "Mantine" look.

## 3. Icon sets

Sizes come from a measured Vite 8 build of 30 icons per set, chosen for this app (swords, shield, heart, skull, wand, dice, flask, scroll, book, hourglass, ghost, biohazard, eye-off, crown, flame, tombstone, menu, share, lock, trash, plus, minus, check and so on). Deltas are over the same React baseline.

| | Lucide (`lucide-react`) | Tabler (`@tabler/icons-react`) | Phosphor (`@phosphor-icons/react`) | game-icons.net (via `react-icons/gi`, or inlined as today) |
| --- | --- | --- | --- | --- |
| Version | 1.91.0 | 3.57.0 | 2.1.10 | `react-icons` 5.7.0 (`gi` has 4,040 icons) |
| Licence | **ISC**. A listed subset derived from Feather is MIT. No attribution needed in the UI. (`LICENSE`) | MIT | MIT | **CC BY 3.0**: attribution required per icon author (already done in `README.md`). The `react-icons` wrapper is MIT. |
| Icons | about 1,700 (2,509 ESM modules including aliases) | 5,561 outline and 1,373 filled | 1,512 × 6 weights | about 4,000 |
| React 19 peer | `^19.0.0` | `>= 16` | `>= 16.8` | `*` |
| Tree-shaking | yes (`sideEffects: false`) | yes | yes, but **each icon component embeds all 6 weights** | yes in production builds. `gi` is one big module, which slows dev. |
| 30 icons added (raw / gzip) | +12.9 kB / **+4.9 kB** | +8.8 kB / **+2.6 kB** | +94.9 kB / **+23.4 kB** | +38.3 kB / +16.8 kB (detailed glyphs) |
| Style | 24 px, 2 px stroke, `currentColor`, `strokeWidth` and `size` props | 24 px stroke (plus filled variants), `stroke` prop | 6 weights including duotone | Detailed filled silhouettes, heavy at small sizes |
| Last npm publish | 2026-12-12 | 2026-12-10 | **2025-05-22** (stale) | 2026-09-21 |

**D&D concept coverage**, checked against each package's exported names:

| Concept | Lucide | Tabler | Phosphor | game-icons |
| --- | --- | --- | --- | --- |
| Initiative / turn | `Swords`, `Hourglass` | `IconSwords`, `IconHourglass` | `Sword`, `Hourglass` | `GiCrossedSwords`, `GiHourglass` |
| HP | `Heart`, `HeartPulse`, `HeartCrack` | `IconHeart`, `IconHeartbeat`, `IconHeartBroken` | `Heart`, `Heartbeat`, `HeartBreak` | `GiHearts`, `GiHealthPotion` |
| AC | `Shield` (+ variants) | `IconShield` | `Shield` | `GiCheckedShield` (+ many) |
| Conditions | `Skull`, `Ghost`, `Biohazard`, `EyeOff`, `Flame` | `IconSkull`, `IconGhost`, `IconBiohazard`, `IconEyeOff`, `IconBlind` | `Skull`, `Ghost`, `Biohazard`, `EyeSlash`, `Fire` | `GiPoison`, `GiBlindfold`, `GiDeathSkull` and many more, one per condition |
| Spellcasting | `Wand`, `WandSparkles`, `Sparkles`, `Scroll` | `IconWand`, `IconSparkles`, `IconFlask` (no scroll) | `MagicWand`, `Sparkle`, `Scroll` | `GiFireSpellCast`, `GiCrystalWand`, `GiScrollUnfurled` |
| Dead / stable | `Tombstone`, `Skull` | `IconGrave`, `IconCoffin` | `Skull` (no tombstone) | `GiTombstone` |
| Dice (roll each / group) | `Dices`, `Dice1`-`Dice6` (**no d20**) | `IconDice`, `IconDice1`-`IconDice6` (no d20) | `DiceOne`-`DiceSix` (no d20) | `GiDiceTwentyFacesTwenty` (true d20) |
| Monster | `Ghost`, `Skull` (no dragon) | `IconDragon` | none | `GiDragonHead` and others |

All four general sets cover the UI chrome well (menu, share, lock, trash, plus/minus, check, chevrons). For D&D-specific glyphs, only game-icons has a d20, a dragon and a dedicated icon per condition. Lucide and Tabler cover the core concepts acceptably with generic metaphors.

## 4. Comparison

### Styling

| Option | React 19 / Vite 8 | Offline Download added (raw) | Menus / dialog / tabs / combobox a11y vs own widgets | Dark/light + toggle | Licence | Migration cost (CSS / tests) |
| --- | --- | --- | --- | --- | --- | --- |
| **Plain CSS + tokens** | yes / yes, nothing new | **0** | same as now; improve with native `<dialog>` and a tabs fix | native `color-scheme` + `light-dark()`, a few lines of JS for the toggle | n/a | **Low**: in place, staged, no test changes |
| Tailwind v4 | yes / yes (`@tailwindcss/vite` peer `^8`) | about 0 net (CSS replaces CSS) | same as now (styling only) | `dark:` follows OS; `@custom-variant` for toggle | MIT | **High** CSS (rewrite all markup classes); tests none. Needs Chrome 111 / Safari 16.4 / Firefox 128. |
| Radix | yes / yes | +102 kB | better, **no combobox** | bring your own | MIT | High: replace widgets; portals and roles change tests |
| React Aria Components | yes / yes | +229 kB | best-in-class, all four | bring your own | Apache-2.0 | High: same as Radix |
| Ark UI | yes / yes | +192 kB | better, all four | bring your own | MIT | High: same |
| Base UI | yes / yes | +189 kB | better, all four | bring your own | MIT | High: same |
| shadcn/ui | yes / yes (needs Tailwind + alias) | primitives + Tailwind | as its primitive (Base UI by default) | CSS variables + `.dark` | MIT | **Highest**: Tailwind rewrite + widget swap + restyle from a generic look |
| Mantine | yes (needs ^19.2) / yes (+PostCSS preset) | **+484 kB** (JS + CSS) | good, all four | **built in** (`auto`, stored) | MIT | Very high: full component rewrite, tests change |

### Icons

| Set | Licence | Tree-shaking (30 icons, gzip) | D&D coverage | React package quality |
| --- | --- | --- | --- | --- |
| **Lucide** | ISC (+MIT Feather subset) | +4.9 kB | good core (swords, heart, shield, skull, wand, tombstone); no d20 or dragon | excellent: very active, typed, `currentColor`, `sideEffects: false` |
| Tabler | MIT | **+2.6 kB** | good core plus dragon, grave, coffin; no scroll or d20 | excellent: very active, huge set, outline and filled |
| Phosphor | MIT | +23.4 kB (all weights per icon) | fair (no tombstone or dragon) | stale (last publish May 2025), heavy per icon |
| game-icons.net | **CC BY 3.0** (attribution) | +16.8 kB | **best** (d20, per-condition, dragons) | via `react-icons`; detailed glyphs read poorly at small UI sizes and clash with a modern stroke style |

## 5. Recommendation (for the grilling ticket to decide)

> **Recommendation:** rebuild on **plain CSS with design tokens**, keep and harden the app's own widgets, and switch icons to **Lucide**. Where Lucide has no fitting glyph (a d20 for rolls, perhaps a dragon for monster search), keep a **small number of game-icons.net glyphs**, redrawn or restroked to match, and keep their CC BY credits.

Why:

1. **Offline Download and size:** It adds nothing to the single-file build, while every library option adds 100-480 kB to a 404 kB file.
2. **Staged PRs:**
   - Tokens can be introduced without touching the DOM: first the colours and dark mode, then restyling per area.
   - The tests select by role and text, so they keep passing.
   - Every headless or styled library changes roles, nesting and portals, and would churn the Playwright specs and page objects.
3. **Dark and light, following the OS, with a toggle:** `color-scheme` + `light-dark()` covers this natively (Baseline 2024), with a tiny stored-preference script.
4. **Accessibility can only get better:** The real gaps are narrow and fixable in place:
   - move `AlertDialog` to `<dialog>.showModal()` for inertness and focus return;
   - give `TabList` the roving-tabindex arrow-key model;
   - fix the listbox `<div>` wrappers;
   - replace `keyCode` with `key`.

   This keeps full control over the app's custom keyboard shortcuts, which a library's built-in key handling would have to be reconciled with.
5. **Lucide** is ISC (no UI attribution), tree-shakes to about 0.16 kB gzip per icon, is the most active React icon package, and covers initiative, HP, AC, conditions and spellcasting with clean stroke icons that suit a modern theme. **Tabler** is an equally good alternative (smaller per icon, more icons, has a dragon) if its look is preferred in the prototype. **Avoid Phosphor** (stale, and ships every weight in each icon).

**Runner-up, if the grilling prefers a library:** Tailwind v4 for styling plus **React Aria Components** used selectively for the combobox and menus. It has the strongest accessibility, and its default `react-aria-*` classes and `data-*` states also work with plain CSS, so it can be adopted without Tailwind. Accept about +230 kB in the Offline Download and a pass over the specs for portals and `menuitem` roles. **Not recommended:** Mantine (weight and look) and shadcn/ui (needs both Tailwind and a primitive swap, with a generic look).

## Sources

- Codebase: `src/components/App.css`, `src/components/widgets/*`, `src/components/form/ComboboxList.tsx`, `src/components/icons/*`, `vite.config.mts`, `index.html`, `README.md`, `test/*.spec.ts`, `test-integration/**`, all `*.test.*` files.
- Builds: `vite build` and `vite build --mode offline` on this repo, plus a scratch Vite 8.4 / React 19 project that built each candidate (entries described above).
- npm registry metadata (`npm view <pkg> version license peerDependencies time.modified`) for every package named.
- Licence files: `lucide-react/LICENSE` (ISC + Feather MIT), `react-icons` README (Game Icons: CC BY 3.0).
- [Tailwind: dark mode](https://tailwindcss.com/docs/dark-mode), [Tailwind: compatibility](https://tailwindcss.com/docs/compatibility)
- [Radix Primitives intro](https://www.radix-ui.com/primitives/docs/overview/introduction), [radix-ui/primitives README](https://github.com/radix-ui/primitives)
- [React Aria: styling](https://react-aria.adobe.com/styling)
- [Ark UI](https://ark-ui.com/)
- [Base UI quick start](https://base-ui.com/react/overview/quick-start)
- [shadcn/ui Vite install](https://ui.shadcn.com/docs/installation/vite), [shadcn/ui changelog](https://ui.shadcn.com/docs/changelog)
- [Mantine Vite guide](https://mantine.dev/guides/vite/), [Mantine colour schemes](https://mantine.dev/theming/color-schemes/)
- [MDN `light-dark()`](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/light-dark), [MDN `<dialog>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog), [MDN Popover API](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API)
