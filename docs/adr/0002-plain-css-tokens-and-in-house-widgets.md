# Plain CSS on design tokens and in-house accessible widgets; no component library

The redesign styles the app with plain CSS built on design tokens (custom properties, `color-scheme` and `light-dark()`), split into per-area global files ordered with `@layer`. It keeps and hardens the app's own widgets instead of adopting a component library. Every dependency lands 1:1 in the single-file Offline Download. The tests select by role and nesting, which portal-based libraries change. The app also has to ship in small staged PRs. Plain CSS adds no bundle weight, leaves the tests intact and can be migrated one area at a time. We support only browsers from 2024 onward (Baseline `light-dark()`), with no fallbacks.

## Considered Options

- **Tailwind v4**: adds about nothing to the bundle, but means rewriting all 177 `className`s and moves styling into the markup. It was the runner-up, paired with React Aria Components for the combobox and menus.
- **Headless libraries (Radix, Ark UI, Base UI, React Aria Components)**: add 33–68 kB gzip to the Offline Download, and their portals and changed nesting break the role-based tests. Radix has no combobox.
- **Styled libraries (Mantine, shadcn/ui)**: Mantine adds about 480 kB. shadcn/ui needs both a Tailwind rewrite and a primitives swap.
- **CSS Modules**: scoped names, at the cost of touching every `className`. Global class names were kept.

## Consequences

- Accessibility of menus, dialogs, tabs and comboboxes is our own job. `AlertDialog` moves to native `<dialog>.showModal()` (inert page, Esc, focus return). `TabList` gains the WAI-ARIA tabs keyboard model with a roving tabindex. Listbox options become direct `role="option"` children of the listbox.
- Browsers without `light-dark()` lose dark mode and fall back to the light theme.
