# TypeScript 7 and linting: what can this project use?

Research for wayfinder ticket #10 (map #2). Date of research: 2026-12-11. Method: npm registry metadata fetched today (peer ranges, dist-tags), plus official docs, release notes and GitHub issues. Where a claim is my inference rather than a quoted source, it is marked **(inference)**.

## Short answer

- You can run TypeScript 7 for `tsc` / type-checking today. You cannot run typescript-eslint against TypeScript 7 as the `typescript` module, because TS 7.0 has no JS API.
- Supported route A (lowest risk): ESLint 10 + typescript-eslint, with `typescript` aliased to `@typescript/typescript6` (for the linter only) and TS 7 installed as `@typescript/native` (for `tsc`). Microsoft documents this exact setup.
- Supported route B (bigger change, fastest): Oxlint with `oxlint-tsgolint` (which embeds TS 7.0 itself), keeping ESLint only for what Oxlint lacks.
- Biome is viable but covers fewer of the planned rules and is the odd one out for the Vitest/import/a11y checks.
- typescript-eslint's own TS 7.1 support exists but is experimental and type-aware only. Not needed for this project's plan (non-type-aware `recommended`).

## 1. typescript-eslint and TS 7

### Facts

- Registry today: `typescript@latest` = 7.0.2 (published 2026-07-08). `typescript-eslint@8.75.0` and `@typescript-eslint/parser@8.75.0` declare `typescript: ">=4.8.4 <6.1.0"` and `eslint: "^8.57.0 || ^9.0.0 || ^10.0.0"`. (npm registry)
- Issue #12518 "TypeScript 7.0.2 Support" was closed by maintainer kirkwaiblinger as not planned: "typescript-eslint isn't compatible with TS 7 at this time, because there is no TS 7 API at this time." Later (2026-08-10) bradzacher marked it a duplicate, blocked by #10940, and locked it. The reporter saw `TypeError: Cannot read properties of undefined (reading 'Cjs')` in typescript-estree, because `require("typescript")` in 7.0.2 exports only `version` and `versionMajorMinor`. https://github.com/typescript-eslint/typescript-eslint/issues/12518
- Tracking issue #10940 "Use TS 7 (tsgo) for type information": open, assigned, "blocked by external API" label removed 2026-09-11. A 2026-09-29 update says WIP TS 7.1 support is "looking more and more stable"; no date; expected performance is not significantly better than TS 6 for the first IPC-based version. https://github.com/typescript-eslint/typescript-eslint/issues/10940
- The TS 7.0 announcement: "it does not ship with an API. We expect TypeScript 7.1 to ship with a new (and different) API." https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/
- TS 7.1 RC (2026-12-04) describes new entry points (`typescript/sync`, `typescript/async`; `typescript/wasm` experimental) and says stable 7.1 is expected "in the next two weeks". It does not mention typescript-eslint. https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-rc/
- typescript-eslint v8.73.0 added `projectService.EXPERIMENTAL_backend` "for TypeScript 7.1 native parser support over IPC" (PR #12803, merged). Set `parserOptions.projectService.EXPERIMENTAL_backend: 'tsgo'`. It drives a separate `tsgo` process; author measured it up to ~1.5-1.7x slower than classic on some typed rules. https://github.com/typescript-eslint/typescript-eslint/pull/12803
- `@typescript-eslint/typescript-estree@8.75.0` has an optional peer `@typescript/native: npm:typescript@>=7.1.0-dev.20261009.1 || >=7.1.0-beta <7.1.0-dev`, alongside the unchanged `typescript >=4.8.4 <6.1.0` peer. (npm registry) So the TS 6 peer is still required.
- Support policy page still says "`>=4.8.4 <6.1.0`" and "We will always endeavor to support the latest stable version of TypeScript"; no TS 7 mention. https://typescript-eslint.io/users/dependency-versions/

### What the issue tells users to do

Keep typescript-eslint on TS 6 and use TS 7 separately; many projects pinned `typescript <7` or told Dependabot/Renovate to ignore the major while waiting. The thread points to Microsoft's side-by-side guidance (next section). No official "use alias X" statement from typescript-eslint itself was found.

### Side-by-side alias (Microsoft guidance)

From the TS 7.0 announcement: the `@typescript/typescript6` package re-exports the 6.0 API and ships a `tsc6` binary. Because tools like typescript-eslint import `typescript` via peer dependency, the post recommends:

```
npm install -D typescript@npm:@typescript/typescript6
npm install -D @typescript/native@npm:typescript@^7.0.2   # restores `npx tsc` as TS 7
```

Registry check today: `@typescript/typescript6@6.0.2` exists (published 2026-07-06, bin `tsc6`). `@typescript/native` is not a published package name; it is only the alias name given to `typescript@7`. Nightlies are `typescript@next`.

Consequence: `import ts from 'typescript'` inside typescript-estree resolves to the TS 6.0.2 API, which is inside the declared peer range `<6.1.0`. I did not run this install; the TS team's post and the declared ranges say it should work. **(inference: untested here)**. Verify with a spike (`npm i`, `eslint .`) before committing.

### Does non-type-aware `recommended` need the compiler API?

Yes, still. typescript-estree parses TS/TSX by calling the TypeScript compiler's parser (`ts.createSourceFile` family) and converts that AST to ESTree; the crash in #12518 happened on a plain lint run, not a typed one. The experimental `tsgo` backend only covers the project service (type information), per PR #12803. So even with only non-type-aware `recommended`, the `typescript` module must expose the old JS API, i.e. TS 6 (aliased). **(inference from the sources above; the PR text does not state this explicitly)**

TS 6 vs your tsconfig: TS 7 turns TS 6's deprecations into hard errors (`target: es5`, `moduleResolution: node`, `baseUrl`, etc.) and defaults `strict` true, `types` `[]`. Make `tsc` (TS 7) the type-checker and ensure tsconfig is valid for 7, so the TS 6 alias is only a linter dependency.

### Community forks

None credible found. Not searched exhaustively; the maintainers' stance is "wait for the 7.1 API", and the official experimental backend already exists.

## 2. Oxlint

Sources: https://oxc.rs/docs/guide/usage/linter/ pages (type-aware, js-plugins, migrate-from-eslint, plugins, rules), tracking issues in oxc-project/oxc, npm registry.

- Versions today: `oxlint@1.97.0` (2026-12-07), `oxlint-tsgolint@7.0.2009`, `eslint-plugin-oxlint@1.97.0` (peer `oxlint ~1.97.0`), `oxfmt@0.82.0`, `@oxlint/migrate@1.97.0`. Node `^20.19.0 || >=22.12.0`. `oxlint` has optional peer `oxlint-tsgolint >=7.0.2008`.
- Rules: 889 total, 111 on by default. Built-in plugins include `react`, `react-perf`, `jsx-a11y`, `import`, `typescript`, `vitest`, `jest`, `unicorn`. Setting `plugins` replaces the defaults, so list `eslint`, `typescript` etc. explicitly. react-hooks rules live in the `react` plugin.
- TypeScript: the `typescript` plugin ports typescript-eslint rules; parsing is done by Oxc's parser, with no dependency on the `typescript` package. No TS 6 alias needed.
- Type-aware: via `--type-aware` or `options.typeAware: true`. "tsgolint uses the Go implementation of TypeScript 7.0"; `tsrs` is a Rust port based on 7.1. "You do not need to install TypeScript separately." "60 of the 62 type-aware rules from typescript-eslint." Stability notes from the page: coverage "incomplete (but very close)", high memory possible on very large codebases. Legacy tsconfig options like `baseUrl` are unsupported. `--type-check` exists but they advise still running `tsc --noEmit`. This matches your goal: TS 7 for type information, with no dependence on typescript-eslint.
- Coverage vs the planned ESLint set:
  - jsx-a11y: tracking issue #1141 closed; all 36 active rules implemented (31 recommended, 5 other); only 3 deprecated ones skipped. Effectively complete.
  - react / react-hooks (issue #1022): recommended 31 of 37 implemented, 6 "not intended" (e.g. `prop-types`, `jsx-uses-react`, `no-deprecated`, `jsx-uses-vars`). Non-recommended: 50 implemented, 35 not intended, 7 TODO (e.g. `jsx-no-bind`, `no-typos`, `no-invalid-html-attribute`). React Compiler-derived rules from `eslint-plugin-react-hooks` v7: a maintainer said (Jul 2026) they would be split into separate rules, with an Aug 2026 comment saying they ship in the next release. So treat compiler rules as not yet native; `exhaustive-deps` and `rules-of-hooks` are covered.
  - import (issue #1117): recommended 7 of 8 (`no-unresolved` deliberately not implemented due to false positives); `named`, `default` implemented; not implemented: `no-extraneous-dependencies`, `no-useless-path-segments`, `no-relative-packages`, `no-restricted-paths`, `no-unused-modules`, etc.; `order` intentionally dropped in favour of Oxfmt import sorting. Missing `no-unresolved` is a loss versus import-x, but TS and Vite already catch unresolved imports **(inference)**.
  - vitest: plugin exists with rules like `no-disabled-tests`, `expect-expect`, `max-expects`. A per-rule diff versus `@vitest/eslint-plugin` was not obtained.
- JS plugins (run real ESLint plugins inside Oxlint): in alpha. Listed as conformance-tested: react-hooks, testing-library, storybook, sonarjs, stylistic, etc. jsx-a11y and import-x are not on the list. Limits: no custom parsers/file formats, no type-aware ESLint rules, ESLint v9+ plugin API.
- Alongside ESLint: documented and supported. Run `oxlint && eslint`, and `eslint-plugin-oxlint` turns off ESLint rules Oxlint already covers. `@oxlint/migrate` converts a flat config (v9/v10) to `.oxlintrc.json` (or `oxlint.config.ts`).
- Formatter: Oxfmt, status not labelled; claims about 99% of files match Prettier on Oxc's conformance suite; JS/TS/JSX/CSS/JSON/Markdown/YAML etc.; built-in import sorting and Tailwind class sorting. Pre-1.0 version (0.82.0). https://oxc.rs/docs/guide/usage/formatter.html
- ESLint 10 / TS 7: n/a as a dependency for Oxlint itself. If run alongside ESLint 10, that ESLint still needs the TS 6 alias for typescript-eslint.
- Maturity: linter is v1.x and releases weekly; type-aware path rests on tsgolint, which is currently in `1.x`/`7.0.x` versioning of the oxc tooling but is described with incomplete coverage; JS plugins alpha; formatter pre-1.0.

## 3. Biome

Sources: https://biomejs.dev/blog/ , /linter/domains/ , /linter/javascript/rules/ , /formatter/differences-with-prettier/ , the type-inference post.

- Version today: `@biomejs/biome@2.6.10` (2026-12-03). v2.6 (2026-10-15) added Markdown/YAML/SCSS and JS plugins (developer preview). v2.5 (2026-06-05) passed 500 lint rules, added cross-file linting.
- TypeScript 7: Biome parses TS itself; it does not use the `typescript` package or `tsc`. The blog is not mentioned of TS 7. Its type inference post says it implements "a subset of the TypeScript type system" inside Biome, focused on inference not checking, deliberately accepting false negatives to avoid false positives; Biome does not check types, so keep running `tsc`. A Go `tsc` "isn't usable by other tools yet", and they expect IPC to be slower than in-core inference. So type-aware rules (e.g. `noFloatingPromises`) work without TS but are less complete than typescript-eslint's.
- Coverage vs plan (from the JS rules page, partly truncated):
  - a11y group: 37 rules, several map to jsx-a11y (`useAltText`, `useValidAnchor`, `noAutofocus`).
  - React domain (auto-enabled when `react` is a dependency): `useExhaustiveDependencies` (port of `exhaustive-deps`), `useHookAtTopLevel` (rules-of-hooks), `useJsxKeyInIterable`, `noChildrenProp`, `noNestedComponentDefinitions`, `noDangerouslySetInnerHtml`, nursery `useReactCompiler`, etc. Known gaps reported in Biome issues: `useExhaustiveDependencies` differs from the ESLint rule in setter handling and merges missing/extra deps checks.
  - Import: `noUnresolvedImports`, `noUndeclaredDependencies`, `noUnusedImports`, `noPrivateImports`, `noDefaultExport`, `noRestrictedImports`, etc.; `noImportCycles` unconfirmed in what I read.
  - Test domain (auto-enabled for `vitest`): mostly nursery rules (`useExpectToHaveLength`, `useValidTestTitle`, `useTopLevelDescribe`, ...), not a 1:1 of `@vitest/eslint-plugin`.
  - I could not read Biome's per-plugin "rules sources" tables (page truncated), so exact counts versus eslint-plugin-react/jsx-a11y/vitest are not established.
- Formatter: replaces Prettier; "matches Prettier's output in 97% of cases"; differences include quote handling on object keys; tabs by default; `biome migrate prettier` exists.
- Interaction with ESLint: replaces rather than complements; no `eslint-plugin-biome`-style bridge was checked. JS plugins are developer preview, so you cannot lean on ESLint plugins inside Biome.
- Risk: less Oxlint-style rule parity with jsx-a11y/react; naming differs, so no migration tool for rule-for-rule parity; the rules the project cares about from `@vitest/eslint-plugin` are mostly nursery.

## 4. Other options

- `@typescript/native-preview`: still on npm (`7.0.0-dev.20260707.2`, 2026-07-07), but that predates 7.0.0 GA; the stable compiler is now `typescript@7`. Not useful for linting.
- TS 7 native API: lands in 7.1. RC out 2026-12-04, stable expected within about two weeks of the RC post (so roughly late December 2026). typescript-eslint has an opt-in experimental backend (`EXPERIMENTAL_backend: 'tsgo'`) for type-aware linting only; the parser still requires the TS 6 module.
- `@typescript/typescript6`: the supported compatibility package (above).
- Community typescript-eslint forks: none found.
- Other linters with TS 7 awareness: tsgolint (Oxlint), see section 2. `eslint-plugin-react-x` / `@eslint-react` were not researched.

## 5. ESLint 10 compatibility of the planned plugins (npm peer ranges, today)

| Package | Latest | Declares ESLint 10? |
|---|---|---|
| eslint | 10.17.0 | n/a |
| eslint-plugin-react | 7.37.5 (2025-04) | No (`... ^9.7`) |
| eslint-plugin-react-hooks | 7.1.1 | Yes (`^10.0.0`) |
| eslint-plugin-jsx-a11y | 6.10.2 (2024-10) | No (`... ^9`) |
| eslint-plugin-import-x | 4.20.0 | Yes (`^8.57 \|\| ^9 \|\| ^10`) |
| @vitest/eslint-plugin | 1.6.28 | Yes (`>=8.57.0`) but peers `typescript >=6.0.0` and `@typescript-eslint/eslint-plugin` |
| typescript-eslint | 8.75.0 | Yes, but `typescript <6.1.0` |

`eslint-plugin-react` and `eslint-plugin-jsx-a11y` are the weak spot of the ESLint-only path: no ESLint 10 peer declaration, both stale on npm. Whether they actually run on ESLint 10 was not tested here; npm would need `--legacy-peer-deps` or `overrides` to install them. This is also where Oxlint is strongest: it has native jsx-a11y and react rules and no such constraint.

## Options compared

| | ESLint 10 + ts-eslint + TS6 alias | Oxlint (+ ESLint for gaps) | Biome |
|---|---|---|---|
| TS 7 for `tsc` | Yes (alias) | Yes | Yes |
| TS 7 for linting | No (needs TS 6 alias) | Yes, via tsgolint (7.0) | Not used; own inference |
| React/hooks rules | Full (react plugin stale peers) | Mostly; compiler rules pending; some React rules "not intended" | Partial, different names |
| jsx-a11y | Full (stale peers) | Full | 37 a11y rules, parity unverified |
| import | import-x full | Missing `no-unresolved`, `no-extraneous-dependencies` | Own set |
| Vitest | `@vitest/eslint-plugin` | Native subset (parity unverified) | Mostly nursery |
| Formatter | Prettier | Oxfmt (pre-1.0) or keep Prettier | Biome (97% Prettier) |
| Maturity | Highest | Fast-moving v1; JS plugins alpha | v2.x, plugins preview |

## Recommendation

Start with route A, and keep route B as an upgrade path.

1. Install `typescript@npm:@typescript/typescript6` (linter only) and `@typescript/native@npm:typescript@^7.0.2` (so `tsc`/`vite` tooling uses TS 7). Run `tsc` (TS 7) in CI and lint with ESLint 10 + typescript-eslint `recommended` (non-type-aware). This satisfies "do not pin TS 6" in the sense that the project compiler is TS 7; TS 6 exists only as a hidden linter dependency. Drop it when typescript-eslint ships stable TS 7.1 support (watch #10940 and PR #12803 follow-ups).
2. Spike before committing: `npm i` and `eslint .` on a .ts and .tsx file, to confirm the alias works with typescript-eslint 8.75, `@vitest/eslint-plugin` (peer `typescript >=6.0.0`), and import-x.
3. Treat `eslint-plugin-react` and `eslint-plugin-jsx-a11y` as risk items; if either fails on ESLint 10, that is the strongest argument to move react/a11y/import/vitest checks to Oxlint (route B) and keep ESLint only for `typescript-eslint` and `react-hooks` compiler rules.

Trade-offs:
- Route A: a dependency alias that must be explained and later removed; two TypeScript copies in `node_modules`; stale peers on two plugins. In return: the most mature, widest rule coverage, and everything documented by TypeScript and ESLint.
- Route B: faster, TS 7 type-aware linting for free, native jsx-a11y; but gaps (`no-unresolved`, `no-extraneous-dependencies`, React Compiler rules, `jsx-no-bind`), Oxfmt/JS plugins are pre-1.0/alpha, and it means a second config file if combined with ESLint.
- Biome: single tool including formatter, but the weakest parity with your planned rule set; I would not choose it for this plan.
- Waiting for TS 7.1: stable 7.1 is a few weeks away, but typescript-eslint's support is explicitly experimental and type-aware only, so do not wait on it.

## Open questions (not verified)

- Whether `typescript@npm:@typescript/typescript6` plus typescript-eslint 8.75 and import-x really lint cleanly end to end (not run here).
- Whether `eslint-plugin-react` 7.37.5 and `eslint-plugin-jsx-a11y` 6.10.2 run on ESLint 10 (peer ranges say no).
- Exact Oxlint `vitest` and Biome test-domain parity with `@vitest/eslint-plugin`.
- Biome per-plugin rule-source counts (page truncated when fetched).
