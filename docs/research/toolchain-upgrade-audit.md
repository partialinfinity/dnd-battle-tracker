# Toolchain upgrade audit: React 19, Vite, Vitest, ESLint 9 and TypeScript

Research for issue #5 (part of map #2). It answers: **what breaks when this codebase moves to React 19, Vite, Vitest, ESLint 9 (flat config, airbnb dropped) and TypeScript (JS and TS side by side), while Playwright stays and an offline single-file download is still produced?**

This is a list of obstacles, not a migration plan. Versions are from the npm registry as of 2026-12-11. Installed versions come from `package-lock.json` on `master` at `9af229a`. Node is not installed on the audit machine, so `npm outdated` was replaced by comparing the lockfile with registry `latest` tags. See [Dependency lag](#dependency-lag).

Severity:
- **Blocker**: the build or tests cannot work until it is resolved.
- **High**: breaks many files, or breaks a requirement such as the offline download.
- **Medium**: a contained fix, but one that is easy to get wrong.
- **Low**: cleanup or a warning.

## Headline findings

1. **CI runs Node 20, which is end-of-life.** Vitest 5, jsdom 31, msw 3, jest-dom 7+ and nanoid 6 all need Node 22 or later. Bump Node first (O1).
2. **JSX lives in `.js` files.** Of the 171 `.js` files in `src`, 120 contain JSX. Vite supports JSX out of the box only in `.jsx`/`.tsx` files (O3).
3. **The offline download changes shape.** The release zip opens over `file://`. Vite emits `type="module"` scripts with absolute `/` paths and lazy chunks, and those fail over `file://`. Use `vite-plugin-singlefile` in a separate offline build. Keep the code-split build for hosting, because an e2e test depends on a lazy chunk failing to load (O4, O5).
4. **ESLint 9 has been end-of-life since 2026-08-06.** The map asks for ESLint 9, but ESLint 10 is current. `eslint-plugin-react`, `jsx-a11y` and `import` don't declare ESLint 10 support, and airbnb supports neither version. Decide 9 or 10 deliberately (O11, O12).
5. **TypeScript `latest` is 7.0, and typescript-eslint doesn't support it.** typescript-eslint accepts `typescript >=4.8.4 <6.1.0`, and closed its TS 7 issue as "not planned". Pin TypeScript 6.0.x (O16).
6. **Jest's implicit root `__mocks__` stop applying.** Jest applies `__mocks__/nanoid.js`, `uuid.js` and `@aws-sdk/client-cognito-identity.js` automatically. Vitest loads them only when `vi.mock()` is called (O7).
7. **React 19 removes `defaultProps` on function components, and 5 components use it.** Nothing else React 19 removes is used (O14, O15).

## Obstacles

### Runtime and platform

**O1. Node 20 in CI is below what the new toolchain needs.** *Blocker*
- Location: `.github/workflows/cicd.yml` (`node-version: '20.x'`). `package.json` has no `engines` field and the repo has no `.nvmrc`.
- Node 20 reached end-of-life on 2026-04-30. Minimum Node for the target packages:
  - `vitest@5.1.2`: `^22.12.0 || ^24 || >=26`
  - `jsdom@31.2.0`: `^22.22.2 || ^24.15.0 || >=26`
  - `msw@3`: `>=22.12.0`
  - `@testing-library/jest-dom@7+`: `>=22`
  - `nanoid@6`: drops Node 18 and 20
  - `vite@8` alone would still accept `^20.19`.
- Resolution: move CI to Node 24 or 26 LTS. Add `"engines": { "node": ">=22.12" }` and an `.nvmrc` so local runs and CI agree.
- Sources: registry `engines` fields; [Vitest 5 migration](https://vitest.dev/guide/migration.html) ("Vitest 5.0 requires Vite >= 6.4.0 and Node.js >= 22.12.0"); [msw v3.0.0 release](https://github.com/mswjs/msw/releases/tag/v3.0.0); [jest-dom v7.0.0 release](https://github.com/testing-library/jest-dom/releases/tag/v7.0.0); [nanoid CHANGELOG](https://github.com/ai/nanoid/blob/main/CHANGELOG.md); [Node.js release schedule](https://github.com/nodejs/Release).

**O2. Node polyfills for the AppSync stack.** *High (goes away if sharing is rebuilt first)*
- Location: `webpack.config.js`:
  - `resolve.fallback: { url: false, util: false, buffer: require.resolve('buffer/') }`
  - `ProvidePlugin({ Buffer: ['buffer', 'Buffer'] })`
  - `buffer` in devDependencies
- `aws-appsync-subscription-link` calls the Node global `Buffer.from(...)` in `realtime-subscription-handshake-link.ts`. Vite doesn't polyfill Node built-ins. It replaces them with an empty browser stub and warns.
- Resolution: preferably, remove Apollo, AppSync and Cognito as part of the sharing rebuild (map #2) before or alongside the Vite switch. That removes the `Buffer`, `url` and `util` needs, `subscriptions-transport-ws`, the `__mocks__/@aws-sdk` and `uuid` mocks, and the AppSync msw handlers. If Vite must land first, alias `buffer` and inject `globalThis.Buffer` in a small entry shim, or use a node-polyfills plugin.
- Sources: [appsync-sdk source](https://github.com/awslabs/aws-mobile-appsync-sdk-js/blob/7dc6d1873c156f1e36bfef9b0ea470d76e67717e/packages/aws-appsync-subscription-link/src/realtime-subscription-handshake-link.ts); [Vite migration guide](https://vite.dev/guide/migration).

### Build: webpack to Vite

**O3. JSX in `.js` files.** *Blocker*
- Location: 120 of the 171 `src/**/*.js` files contain JSX, including the entry `src/index.js`. Babel (`babel.config.js`, `@babel/preset-react`) accepts this today.
- Vite documents `.jsx` and `.tsx` as supported "out of the box" and says nothing about JSX in plain `.js` files. Vite 8 replaced esbuild with Oxc, so the old `esbuild.loader`/`include` recipes become `oxc.*` options. `@vitejs/plugin-react` includes `.js` files in its `include` default, but parsing still goes through Vite's transform.
- Resolution: rename JSX-bearing files to `.jsx` in one mechanical commit (`git mv`, imports are extensionless so no import changes). This fits the "convert as touched" TypeScript plan, because the files later become `.tsx`. The alternative is to configure `oxc.include`/`lang` and the dependency optimiser to treat `.js` as JSX. That works, but it is non-standard and has to be undone later.
- Sources: [Vite features: JSX](https://vite.dev/guide/features); [Vite 8 migration: `esbuild` to `oxc`](https://vite.dev/guide/migration); [plugin-react README](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md).

**O4. Offline download: Vite output doesn't work from `file://`.** *High*
- Location:
  - The `githubrelease` job in `.github/workflows/cicd.yml` zips `dist/`.
  - The README (lines 15-20) tells users to unzip it and open `index.html`. The README's "Releases" section (line 147) still describes a single `dnd-battle-tracker.html`.
  - The app has 4 `lazy(() => import(...))` chunks:
    - `src/index.js` (PlayerAppWrapper)
    - `src/components/app/DungeonMasterApp.js` (DungeonMasterTips)
    - `src/components/app/DungeonMasterAppWrapper.js` (RefreshingApolloProvider, SharedDungeonMasterApp)
- Webpack emits classic scripts and loads chunks with JSONP, and both work from `file://`. Vite emits `<script type="module" crossorigin src="/assets/...">` with `base: '/'`. Browsers block module scripts and dynamic `import()` of files over `file://`, and the absolute `/assets` paths point at the filesystem root.
- Resolution: add `vite-plugin-singlefile` (v2.3.4, which supports Vite `^5.4.21 || … || ^8`) in a separate build mode, for example `vite build --mode offline --outDir dist-offline`. The plugin sets:
  - `base: './'`
  - `assetsInlineLimit: () => true`
  - `cssCodeSplit: false`
  - `codeSplitting: false` on Vite 8 (`inlineDynamicImports` on older versions)

  The result is one HTML file with all JS and CSS inline. Attach that file to the GitHub release, and update the README.
- Things to handle:
  - The plugin does not inline `public/` files. The favicon is already an absolute `https://dndbattletracker.com/favicon.png` URL, which is fine.
  - `navigator.serviceWorker.register('./sw.js')` will reject over `file://`. Guard it with `location.protocol !== 'file:'`, or catch the rejection.
  - The plugin keeps `type="module"` on the inlined script. Inline module scripts run from `file://`. The external fetch was the problem.
- Sources: [vite-plugin-singlefile README](https://github.com/richardtallent/vite-plugin-singlefile); [plugin source `src/index.ts`](https://github.com/richardtallent/vite-plugin-singlefile/blob/main/src/index.ts).

**O5. Don't use the single-file build for hosting, because the e2e tests rely on code splitting.** *Medium*
- Location: `test/e2e.spec.js`:
  - "An error message is displayed if the DM Tips view cannot be downloaded" (line 88)
  - "The view can be changed when the application is offline" (line 99)

  Both depend on `DungeonMasterTips` being a separately fetched chunk.
- Resolution: build twice. The default `vite build` produces the code-split site that is deployed and tested by Playwright. The offline mode (O4) produces the release asset. Optionally, add a Playwright smoke test that opens the single file over `file://`.

**O6. Replace webpack-only pieces.** *Medium*

| Today (webpack) | Location | Under Vite |
|---|---|---|
| `html-webpack-plugin` with `src/index.html.ejs` and the EJS `<%= BUILD_TIME %>` | `webpack.config.js`, `src/index.html.ejs:25`, read in `src/components/page/footer/Info.js:11` as `window.BUILD_TIME` | Move the template to `/index.html`, the root entry Vite requires, and add `<script type="module" src="/src/index.jsx">`. Replace the EJS with `define: { __BUILD_TIME__: JSON.stringify(Date.now()) }`, or with `transformIndexHtml`. |
| `favicon: './public/favicon.png'` option | `webpack.config.js` | `public/` is served as-is by Vite. Add a `<link rel="icon">` if needed. |
| `MiniCssExtractPlugin`, `css-loader`, `CssMinimizerPlugin` | `webpack.config.js`, `import '../App.css'` in `DungeonMasterApp.js` | Built in. Vite 8 minifies CSS with Lightning CSS by default. |
| `TerserPlugin` with comments stripped | `webpack.config.js` | Built in. Vite 8 uses the Oxc minifier by default. |
| `html-loader` rule | `webpack.config.js` | Unused. No `.html` imports exist in `src`. Delete it. |
| `scripts/bundle-public.js` copies `sw.js` and the webmanifest into `dist/` | `package.json` `build` script | Vite copies everything in `public/` to `dist/` already. Delete the script. |
| `[name].[contenthash].js`, `output.clean` | `webpack.config.js` | Vite's defaults are equivalent: hashed `assets/` and a cleared `outDir`. |
| `browserslist` in `package.json` | `package.json` | Vite ignores it and uses `build.target`. The Vite 8 default is Chrome/Edge 111, Firefox 114, Safari 16.4. Set `build.target` if older browsers matter. |
| `"eslintConfig": { "extends": "react-app" }` | `package.json` | A leftover from Create React App that does nothing. Delete it. |
| `start`, `build` and `start:ci` scripts | `package.json` | `vite`, `vite build` (plus the offline build), and `vite preview --port 3000 --strictPort`, which can replace `test/appServer.js` and Express. |

- Also check: Vite 8 changed how `default` imports of CommonJS modules resolve. Smoke-test `import isHotkey from 'is-hotkey'` (8 files) and `file-saver`. `legacy.inconsistentCjsInterop` is the escape hatch.
- Also check: JSON imports of `package.json` (`src/state/BattleManager.js`, `src/components/page/footer/Info.js`) work in Vite. They bundle the whole `package.json`, as webpack does today. `import { version } from '../../package.json'` would let the bundler drop the rest of the file.
- Sources: [Vite features](https://vite.dev/guide/features); [Vite 8 migration](https://vite.dev/guide/migration).

### Tests: Jest to Vitest

**O7. Root `__mocks__` for packages stop applying automatically.** *High*
- Location:
  - `__mocks__/nanoid.js` (`jest.fn().mockReturnValue('random-battle-id')`)
  - `__mocks__/uuid.js`
  - `__mocks__/@aws-sdk/client-cognito-identity.js`
- Jest applies mocks next to `node_modules` without any `jest.mock` call. Vitest says: "mocked modules in `<root>/__mocks__` are not loaded unless `vi.mock()` is called". Only `src/state/SyncManager.test.js` calls `jest.mock('nanoid')`. The integration tests rely on these mocks implicitly, for example for the `random-battle-id` share ID.
- Resolution:
  - Call `vi.mock('nanoid')` and the others in a `setupFiles` entry, and rewrite the mock files with `vi.fn()`.
  - The `uuid` and `@aws-sdk` mocks go away with the AppSync removal (O2).
  - Note that `server.deps.inline` is needed if a mock must reach inside another dependency.
- Source: [Vitest: Migrating from Jest](https://vitest.dev/guide/migration/jest).

**O8. `jest.*` API calls: 53 occurrences in 20 files.** *Medium*
- Locations:
  - `src/**/*.test.js`: 7 files
  - `test-integration/**`: 7 files
  - the 3 `__mocks__` files
  - `jest.setup.js`
- What the code uses:
  - `jest.fn`
  - `jest.spyOn`, including on `global.Math` and `Storage.prototype`
  - `jest.resetAllMocks`, `jest.restoreAllMocks`
  - `jest.mock(path)` automocks of local modules: `./CreatureManager`, `./TimeManager`, `../util/date`, `../util/random`, `../util/fileSystem`, `../util/localStorage`, `./ErrorManager`, `../client/dndBeyond`, `is-hotkey`
- Not used: fake timers, `done` callbacks, `requireActual`.
- Resolution:
  - Mechanical rename to `vi.*`. Factory-less `vi.mock(path)` automocks like Jest.
  - `jest.mock('../../package.json', () => ({ version: '1.0.0' }))` in `src/state/BattleManager.test.js` must become `() => ({ default: { version: '1.0.0' } })`, because Vitest factories must return named exports explicitly.
  - Behaviour differences to watch:
    - In Vitest, `mockReset` restores the original `vi.fn(impl)` implementation, where Jest's returns `undefined`.
    - Vitest 5 defaults `clearMocks: true`.
    - Hooks may not implicitly return a value other than a teardown function.
    - `vi.mock` must be top-level. It already is.
- Sources: [Vitest: Migrating from Jest](https://vitest.dev/guide/migration/jest); [Vitest 5 migration](https://vitest.dev/guide/migration.html).

**O9. Test environment, setup and discovery.** *Medium*
- `jsdom-extended.js` exists only to copy Node's `fetch`, `Request`, `Response`, `Blob`, `TextEncoder`, `structuredClone` and so on into Jest's sandboxed jsdom. Vitest's `environment: 'jsdom'` runs on the Node globals. Delete the file and the `testEnvironmentOptions.customExportConditions` hack, then verify that msw interception still works.
- `jest.setup.js` imports `cross-fetch/polyfill`. Node 22+ has native `fetch`, and the polyfill can shadow it underneath msw. Drop it.
  - Keep the `scrollIntoView`/`scrollTo` stubs and the msw `server.listen/resetHandlers/close` lifecycle in a Vitest `setupFiles` entry.
  - Import `@testing-library/jest-dom/vitest` once there, instead of `import '@testing-library/jest-dom'` in about 40 test and page-object files.
- Set `globals: true`, or import from `vitest` everywhere. Without globals, Testing Library's automatic `cleanup` doesn't run.
- Vitest's default `include` matches `**/*.{test,spec}.?(c|m)[jt]s?(x)`, which would pick up the Playwright file `test/e2e.spec.js`. The Jest scripts exclude it with `--testPathIgnorePatterns`. Set `include: ['src/**/*.test.*', 'test-integration/**/*.test.*']`, or exclude `test/**`.
- The Jest `moduleNameMapper` for CSS and images (`__mocks__/styleMock.js`, `fileMock.js`) and `transformIgnorePatterns` for `nanoid`/`uuid` are unneeded in Vitest. Delete them.
- Unverified risk: Node 25+ ships Web Storage (`localStorage`) enabled by default. Confirm that the tests spying on `Storage.prototype` (`test-integration/auto-save-load.test.js`) hit jsdom's storage, not Node's, on the chosen Node version.
- Sources: [Vitest: Migrating from Jest](https://vitest.dev/guide/migration/jest); [jest-dom v8.0.0 release](https://github.com/testing-library/jest-dom/releases/tag/v8.0.0).

**O10. Testing Library and msw version coupling.** *Low*
- `@testing-library/react@16.3.3` supports React `^18 || ^19`. `@testing-library/dom@10.4.0` is only an auto-installed peer. Add it to devDependencies explicitly.
- `@testing-library/jest-dom@8.0.0` supports only Vitest `>=5 <6`, and v7 requires Node 22.
- msw 3.0 (2026-09-28) changes:
  - It is ESM-only, which is fine under Vitest and fatal under Jest. Don't upgrade msw before leaving Jest.
  - `graphql` moves to `msw/graphql`. `handlers.js` and 4 test files import `graphql` from `msw`, but those are AppSync mocks that go away with O2.
  - `onUnhandledRequest` is renamed to `onUnhandledFrame`. It isn't used here.
  - The minimum TypeScript is 5.9.
- msw 2.x also works with Vitest, so msw 3 is optional.
- Sources: [msw v3.0.0 release](https://github.com/mswjs/msw/releases/tag/v3.0.0); registry peer ranges.

### Lint: ESLint 8 + airbnb to flat config

**O11. airbnb has no flat config and no ESLint 9 support.** *High (already decided: drop it)*
- Location: `.eslintrc.js` (`extends: ['plugin:react/recommended', 'airbnb']`), `eslint-config-airbnb@19.0.4`.
- That release is from 2021-12-25 and its peer range is `eslint ^7.32.0 || ^8.2.0`. Airbnb's "eslint v9 support" (#2961) and "Support of new eslint flat config" (#2804) issues are both still open.
- Resolution: write `eslint.config.js` from:
  - `@eslint/js` recommended
  - `eslint-plugin-react` `configs.flat.recommended` plus `configs.flat['jsx-runtime']`
  - `eslint-plugin-jsx-a11y` `flatConfigs.recommended`
  - `eslint-plugin-react-hooks` `configs.flat.recommended`
  - `globals.browser`
  - `typescript-eslint` for `**/*.{ts,tsx}` only
  - `@vitest/eslint-plugin` for test files, replacing `eslint-plugin-jest`
  - for stylistic rules, a formatter (Prettier) or `@stylistic/eslint-plugin`
  - for `import/*` rules, `eslint-plugin-import-x`, which declares ESLint `^8.57 || ^9 || ^10`, instead of `eslint-plugin-import`

  Keep the two custom rules (`no-unused-vars` with the `^_` patterns, and `no-eval` with `allowIndirect`). Set `caughtErrors` explicitly, because ESLint 9 changed its default to `"all"`.
- Sources: [airbnb/javascript#2961](https://github.com/airbnb/javascript/issues/2961); [airbnb/javascript#2804](https://github.com/airbnb/javascript/issues/2804); [ESLint v9 migration](https://eslint.org/docs/latest/use/migrate-to-9.0.0).

**O12. ESLint 9 has been end-of-life since 2026-08-06.** *Medium (needs a decision on the map)*
- ESLint's version-support page lists v9.0.0-v9.39.5 as EOL from 2026-08-06. v10 has been current since 2026-02-06. v10 removes eslintrc entirely, looks up config files from each file's directory, and adds `no-unassigned-vars`, `no-useless-assignment` and `preserve-caught-error` to `eslint:recommended`.
- Latest plugin peer ranges:
  - `eslint-plugin-react@7.37.5`: `^9.7` max
  - `eslint-plugin-jsx-a11y@6.10.2`: `^9` max
  - `eslint-plugin-import@2.32.0`: `^9` max
  - `eslint-plugin-react-hooks@7.1.1`, `typescript-eslint@8.75.0`, `import-x` and `@vitest/eslint-plugin` accept `^10`.
- Resolution: either:
  - stay on `eslint@9.39.x` as the map says, and accept an unpatched linter (dev-only, low exposure), or
  - go to ESLint 10 and install the react and jsx-a11y plugins with `--legacy-peer-deps`/`overrides`, using `@eslint/compat` if a rule calls a removed `context` method.

  Record the choice on map #2.
- Sources: [ESLint version support](https://eslint.org/version-support/); [ESLint v10 migration](https://eslint.org/docs/latest/use/migrate-to-10.0.0); registry peer ranges.

**O13. Lint fallout from the rule swap.** *Low*
- The `npm run lint` script uses `eslint --ext js,jsx src`. Under flat config, file selection belongs in the config's `files` globs. Make the script `eslint .` with `ignores` for `dist`, `public/sw.js` and so on. The script also covers only `src/`, so `test-integration/` is never linted today. Decide whether to keep that scope.
- About 55 `eslint-disable` comments name airbnb or plugin rules: `import/no-extraneous-dependencies` (about 22), `class-methods-use-this`, `react/jsx-props-no-spreading`, `import/prefer-default-export`, `react/jsx-one-expression-per-line` and others.
  - If a rule's plugin is not loaded, ESLint reports "Definition for rule … was not found".
  - If the rule is loaded but off, ESLint 9's default `reportUnusedDisableDirectives: "warn"` flags the comment.
  - Remove the comments with `eslint --fix` (`--report-unused-disable-directives`) after the config settles.
- `eslint-plugin-react-hooks` is not enabled today, because the config extends `airbnb`, not `airbnb/hooks`. Turning on v7's `recommended` adds `rules-of-hooks`, `exhaustive-deps` and the React Compiler rules. Expect new findings, for example the conditional hook `inputRef || useRef()` in `src/components/form/ComboboxList.js:37`.
- Sources: [ESLint v9 migration](https://eslint.org/docs/latest/use/migrate-to-9.0.0); [eslint-plugin-react-hooks README](https://github.com/facebook/react/blob/main/packages/eslint-plugin-react-hooks/README.md).

### React 18 to 19

**O14. `defaultProps` on function components is removed.** *High (silent behaviour change, small fix)*
- Locations:
  - `src/components/creature/HealthPoints.js:51` (`short: false`)
  - `src/components/creature/toolbar/tools/CreatureToolbarInput.js:53` (`integer`, `enabled: true`, `min`, `customClasses: ''`)
  - `src/components/creature/toolbar/tools/MonsterSearcher.js:27` (`asButton: true`)
  - `src/components/form/Input.js:167` (`leftControls: {}`, `rightControls: {}`)
  - `src/components/page/Timer.js:53` (all `undefined`, a no-op)
- React 19 ignores these. `enabled: true` and `asButton: true` would silently become `undefined` and change the UI.
- Resolution: move the defaults into destructuring parameters, for example `function MonsterSearcher({ search, asButton = true })`. `CreatureToolbarInput` takes `props`, so destructure it first. Do this before or with the React bump. The `react/require-default-props` rule from airbnb is what pushed these in, so drop that rule.
- Source: [React 19 upgrade guide](https://react.dev/blog/2024/04/25/react-19-upgrade-guide).

**O15. Everything else React 19 removes is unused.** *Low*
- Searches of `src/` found none of the removed APIs:
  - `propTypes`
  - string refs
  - legacy context (`contextTypes`/`getChildContext`)
  - `ReactDOM.render`/`hydrate`/`unmountComponentAtNode`
  - `findDOMNode`
  - `createFactory`
  - `react-dom/test-utils`
  - `react-test-renderer`
  - `act` imports
- The app already uses `createRoot` (`src/index.js`) and `createContext` (3 contexts).
- Two class components remain, and they are still supported: `CreatureWrapper`, and `ErrorBoundary`, which catches render errors.
- `React.forwardRef` (`src/components/form/Rollable.js`, `src/components/page/Creatures.js`) still works. Ref-as-prop is now available, so converting it is optional cleanup.
- React 19 no longer re-throws render errors. Uncaught ones go to `window.reportError`, and caught ones to `console.error`. Expect console noise in tests that render `ErrorBoundary`.
- Dependency peers already allow 19: `@apollo/client@3.12.4` (`>=19.0.0-rc`) and `@testing-library/react@16`. No other React-dependent libraries are installed.
- Resolution: bump `react`/`react-dom` to `^19.3`, and optionally run `npx codemod@latest react/19/migration-recipe` as a check.
- Source: [React 19 upgrade guide](https://react.dev/blog/2024/04/25/react-19-upgrade-guide).

### TypeScript side by side

**O16. Pin TypeScript 6.0.x. `latest` is 7.0 (the Go port), and typescript-eslint doesn't support it.** *High*
- `typescript@latest` is 7.0.2, released 2026-07-08. `typescript-eslint@8.75.0` declares `typescript >=4.8.4 <6.1.0`, and issue #12518 "TypeScript 7.0.2 Support" was closed as not planned. `eslint-plugin-jest` caps at `<8.0.0`. msw 3 needs `>=5.9`.
- The repo has no TypeScript today. `typescript@5.3.3` is in the lockfile only as a transitive peer. `playwright.config.ts` is already TS, and Playwright transpiles it itself.
- Resolution: `typescript@~6.0.3`. Treat TS 7 (`tsgo`) as a later swap once typescript-eslint supports it, or use it only for a fast `--noEmit` check.
- Sources: [typescript-eslint#12518](https://github.com/typescript-eslint/typescript-eslint/issues/12518); registry peer ranges.

**O17. TS 6.0 defaults bite a mixed JS/TS project.** *Medium*
- TS 6.0 changed these defaults:
  - `strict: true`
  - `types: []`, so `@types/*` packages and `vite/client` types are no longer picked up automatically
  - `target` is the current-year ES version
  - `module: esnext`
  - `noUncheckedSideEffectImports: true`, which affects `import '../App.css'` without `vite/client` types
- It also deprecated `baseUrl` and `moduleResolution: node`.
- Vite only transpiles TS and does no type checking. It requires `isolatedModules: true`.
- Resolution: a `tsconfig.json` with:
  - `allowJs: true`, `checkJs: false`
  - `jsx: 'react-jsx'`
  - `module: 'esnext'`, `moduleResolution: 'bundler'`
  - `isolatedModules: true`
  - `resolveJsonModule: true`, because `package.json` is imported
  - `noEmit: true`
  - `types: ['vite/client', 'vitest/globals']`
  - `strict` decided on the map. The map lists "how strict" as open.
  - `include: ['src', 'test-integration']`

  Add `@types/react@19` and `@types/react-dom@19`. Run `tsc --noEmit` in CI next to `vite build`.
- Converting a file means renaming `.jsx` to `.tsx`. React 19 types then flag `useRef()` without an argument (`src/components/app/PlayerApp.js:52`, `src/components/form/ComboboxList.js:37`), and the global `JSX` namespace becomes `React.JSX`. Run `npx types-react-codemod@latest preset-19` on converted files.
- Sources: [Announcing TypeScript 6.0](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/); [Vite features: TypeScript](https://vite.dev/guide/features); [React 19 upgrade guide: TypeScript changes](https://react.dev/blog/2024/04/25/react-19-upgrade-guide).

### Playwright

**O18. Playwright stays, and only its server changes.** *Low*
- Location: `playwright.config.ts` (`webServer.command: 'npm run start:ci'`, port 3000), `test/appServer.js` (Express serving `dist/`).
- The `test:e2e` script uses POSIX `VAR=1 cmd` syntax (`PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS=1`), which fails on Windows shells. It's fine in CI.
- Resolution: point `webServer.command` at `vite preview --port 3000 --strictPort` and delete `appServer.js` and Express, which is a major version behind (4 to 5). Bump `@playwright/test` from 1.48 to 1.66. Use `cross-env`, or set the variable in `playwright.config.ts` (`process.env.…`), to make the script portable.
- The service-worker test ("The application is available offline after the first page load") still needs `dist/sw.js` served at the root. Vite's `public/` copy does that.

## Dependency lag

Locked version compared with npm `latest` on 2026-12-11. **More than one major behind** is in bold. Most of these packages are deleted by the migration, not upgraded.

| Package | Locked | Latest | Majors behind | Fate in the migration |
|---|---|---|---|---|
| **eslint-plugin-react-hooks** | 4.6.2 | 7.1.1 | **3** | Upgrade. v7 is flat-config native, and it adds the compiler rules (O13). |
| **eslint** | 8.52.0 | 10.17.0 | **2** | 9.39.x or 10 (O12) |
| **@testing-library/jest-dom** | 6.4.5 | 8.0.0 | **2** | Upgrade with Vitest 5 and Node 22 or later (O10) |
| **webpack-cli** | 5.1.4 | 7.3.3 | **2** | Delete |
| @apollo/client | 3.12.4 | 4.3.11 | 1 | Delete with the sharing rebuild. Don't upgrade, because v4 needs `rxjs` and the AppSync links v4. |
| aws-appsync-auth-link / -subscription-link | 3.0.7 / 3.1.3 | 4.0.2 / 4.0.3 | 1 | Delete (sharing rebuild) |
| graphql | 16.9.0 | 17.1.0 | 1 | Delete with Apollo (keep only if msw graphql mocks remain) |
| react / react-dom | 18.3.1 | 19.3.1 | 1 | Upgrade (O14, O15) |
| @babel/core, preset-env, preset-react | 7.x | 8.1.x | 1 | Delete (Vite and Oxc replace Babel) |
| babel-loader | 9.2.1 | 10.1.1 | 1 | Delete |
| css-minimizer-webpack-plugin | 7.0.0 | 8.0.0 | 1 | Delete |
| webpack-dev-server | 5.0.4 | 6.2.1 | 1 | Delete |
| jest / jest-environment-jsdom | 29.7.0 | 30.5.2 | 1 | Delete (Vitest) |
| eslint-plugin-jest | 28.5.0 | 29.17.5 | 1 | Replace with `@vitest/eslint-plugin` |
| msw | 2.3.5 | 3.0.10 | 1 | Optional upgrade after Vitest (O10) |
| nanoid | 5.0.7 | 6.0.2 | 1 | Upgrade freely after Node 22 or later. The only breaking change is the dropped Node 18/20 support. |
| express | 4.21.1 | 5.3.0 | 1 | Delete (`vite preview`) |
| eslint-config-airbnb | 19.0.4 | 19.0.4 | 0 (abandoned) | Delete (O11) |
| eslint-plugin-react / jsx-a11y / import | 7.37.2 / 6.8.0 / 2.31.0 | 7.37.5 / 6.10.2 / 2.32.0 | 0 | Keep react and jsx-a11y. Swap import for import-x. |
| html-loader, html-webpack-plugin, mini-css-extract-plugin, css-loader, terser-webpack-plugin, webpack, buffer | | | 0 | Delete |
| cross-fetch | 4.0.0 | 4.1.0 | 0 | Delete (native fetch) |
| subscriptions-transport-ws | 0.11.0 | 0.11.0 | 0 (deprecated upstream) | Delete (sharing rebuild) |
| @aws-sdk/client-cognito-identity | 3.632.0 | 3.1189.0 | 0 (about 550 minors behind) | Delete (sharing rebuild) |
| @playwright/test | 1.48.2 | 1.66.0 | 0 | Upgrade |
| @testing-library/react, user-event; file-saver; is-hotkey | | | 0 | Upgrade or keep |

New packages the target toolchain needs, with their current versions:
- `vite@8.4.2`
- `@vitejs/plugin-react@6.3.1` (requires Vite `^8`)
- `vite-plugin-singlefile@2.3.4`
- `vitest@5.1.2`
- `jsdom@31.2.0`
- `typescript@6.0.3`
- `typescript-eslint@8.75.0`
- `@eslint/js` (`9.x` to match ESLint 9, or `10.0.1`)
- `globals@17`
- `@vitest/eslint-plugin@1.6.28`
- `eslint-plugin-import-x@4.20.0`
- `@types/react@19.3.3`, `@types/react-dom@19.3.0`
- `@testing-library/dom@10`

## Suggested order

Order the work by these dependencies; the steps themselves are not planned here:
1. Node 22 or later (O1).
2. Rename JSX files to `.jsx` (O3) and remove `defaultProps` (O14). Both are safe under the current webpack, Babel and Jest setup.
3. Sharing rebuild removes AppSync (O2).
4. Vite with both builds (O4-O6).
5. Vitest (O7-O10).
6. Flat-config ESLint (O11-O13).
7. TypeScript (O16, O17).

## Sources

- React: [React 19 upgrade guide](https://react.dev/blog/2024/04/25/react-19-upgrade-guide)
- Vite: [Features](https://vite.dev/guide/features); [Migration from v7 (Vite 8)](https://vite.dev/guide/migration); [@vitejs/plugin-react README](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md)
- vite-plugin-singlefile: [README](https://github.com/richardtallent/vite-plugin-singlefile); [`src/index.ts`](https://github.com/richardtallent/vite-plugin-singlefile/blob/main/src/index.ts)
- Vitest: [Migrating to Vitest 5](https://vitest.dev/guide/migration.html); [Migrating from Jest](https://vitest.dev/guide/migration/jest)
- ESLint: [Migrate to v9](https://eslint.org/docs/latest/use/migrate-to-9.0.0); [Migrate to v10](https://eslint.org/docs/latest/use/migrate-to-10.0.0); [Version support](https://eslint.org/version-support/)
- ESLint plugins: [eslint-plugin-react-hooks README](https://github.com/facebook/react/blob/main/packages/eslint-plugin-react-hooks/README.md); airbnb [#2961](https://github.com/airbnb/javascript/issues/2961) and [#2804](https://github.com/airbnb/javascript/issues/2804)
- TypeScript: [Announcing TypeScript 6.0](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/); [typescript-eslint#12518](https://github.com/typescript-eslint/typescript-eslint/issues/12518)
- msw: [msw v3.0.0 release notes](https://github.com/mswjs/msw/releases/tag/v3.0.0)
- Testing Library: [jest-dom v7.0.0](https://github.com/testing-library/jest-dom/releases/tag/v7.0.0) and [v8.0.0](https://github.com/testing-library/jest-dom/releases/tag/v8.0.0) release notes
- nanoid: [CHANGELOG](https://github.com/ai/nanoid/blob/main/CHANGELOG.md)
- AppSync: [aws-appsync-subscription-link `Buffer` usage](https://github.com/awslabs/aws-mobile-appsync-sdk-js/blob/7dc6d1873c156f1e36bfef9b0ea470d76e67717e/packages/aws-appsync-subscription-link/src/realtime-subscription-handshake-link.ts)
- Node.js: [Release schedule](https://github.com/nodejs/Release); [dist index](https://nodejs.org/dist/index.json)
- npm registry (`https://registry.npmjs.org/<pkg>/latest`): versions, `engines`, `peerDependencies`, 2026-12-11
