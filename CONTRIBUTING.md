# Contributing

For anyone who wants to change the Battle Tracker's code. Back to the [README](README.md).

## Before you start

For anything bigger than a small fix, open an issue first, or comment on one, so the change can be agreed before you build it. Bug reports and ideas are welcome as issues too.

The maintainer triages and labels new issues. Issues labelled `ready-for-human` are open for someone to pick up.

If you find a security problem, don't open a public issue. Report it privately instead, as [SECURITY.md](SECURITY.md) explains.

## Set up

You need [Git](https://git-scm.com/) and [Node.js](https://nodejs.org/), at the version in `.nvmrc`. You don't need a Cloudflare account: the checks and the e2e tests run without credentials, and only PR previews use Cloudflare.

Fork the repository on GitHub, then clone your fork and install:

```sh
git clone https://github.com/<you>/dnd-battle-tracker.git
cd dnd-battle-tracker
npm install
```

## Run and build

Run the app with hot reloading:

```sh
npm start
```

Build the Hosted app into `dist/`:

```sh
npm run build
```

Build the Offline Download, a single `dnd-battle-tracker.html` that opens from disk, into `dist-offline/`:

```sh
npm run build:offline
```

## Check your change

Before you push, run what the **Lint and unit tests** check of the **Checks** workflow covers: lint, formatting, types, both test suites and the doc checks. CI splits it across the **Lint and relay tests** and **Unit shard** jobs, and the check passes when all of them do.

```sh
npm run check
```

It doesn't build the app, lint the workflows or run the e2e tests: those are the workflow's other jobs, and the e2e tests are below. The rest of this section is each check on its own.

Unit and integration tests (Vitest):

```sh
npm test
```

The sharing relay's tests run inside the Workers runtime. `npm run test:ci` runs both suites once:

```sh
npm run test:relay
```

Lint, formatting and types:

```sh
npm run lint
npm run format:check
npm run typecheck
```

The doc checks: every relative link and image in the README and `docs/` resolves, and `docs/self-hosting.md` names every variable and secret the workflows use:

```sh
npm run check:links
npm run check:names
```

End-to-end tests (Playwright) run against `wrangler dev`, which serves `dist/` with the sharing relay as in production, and open the Offline Download from `dist-offline/`. So install the browsers and build both first:

```sh
npx playwright install --with-deps
npm run build
npm run build:offline
npm run test:e2e
```

The e2e suite also runs the accessibility checks (axe) and the screenshot comparisons. In CI, the suite is split across the **E2E shard** checks, and **E2E tests** passes when all of them do. Each failing e2e test also shows as an annotation on its shard's check, with its error. To run one shard's tests yourself, use `npm run test:e2e -- --shard=1/3`.

A change in behaviour comes with a unit or e2e test that shows it. There's no style guide to read: ESLint and Prettier enforce the style.

## Changes that need extra care

- When the shape of a saved Battle changes, raise `saveFormatVersion` (`src/state/saveFormat.ts`) and add a converter from the previous format. See [Saved Battles](docs/architecture.md#saved-battles).
- When the Battle schemas start refusing a value that an older build could save, such as a new limit or a stricter type, fit it in `src/state/fitOlderSave.ts`, so the save still loads ([ADR 0012](docs/adr/0012-a-save-that-loaded-yesterday-loads-today.md)).
- When the Dungeon Master's messages to Players change, raise `MESSAGE_VERSION` (`src/sharing/protocol.ts`). See [Players' messages](docs/architecture.md#players-messages).

## Screenshots

The e2e suite compares screenshots of the app with reference images in `test/__screenshots__/`, including the README's images. A change to how the app looks fails that comparison until the images are remade.

To look at a change before CI does, build it and run the e2e tests with `SAVE_SCREENSHOTS` set to a folder outside the repository (a folder inside it is refused). Each screenshot state is saved there as a PNG, on any platform, in a folder per spec file, once the page has settled; each run clears what earlier runs saved. Fonts render a little differently off Linux, but layout shows true. The e2e tests serve the last build, so build first:

```sh
npm run build && npm run build:offline
SAVE_SCREENSHOTS=../shots npm run test:e2e -- test/readme-scenes.spec.ts
```

In PowerShell, where the variable lasts until the window closes or you remove it:

```powershell
npm run build; npm run build:offline
$env:SAVE_SCREENSHOTS = '..\shots'; npm run test:e2e -- test/readme-scenes.spec.ts
Remove-Item Env:SAVE_SCREENSHOTS
```

Never commit images made on your own computer: Windows and macOS render differently from the Linux that CI uses. Instead, remake them in CI, on your branch in your own fork, once Actions is turned on there. Run the **Update screenshots** workflow from the **Actions** tab (**Run workflow**, then choose your branch), or:

```sh
gh workflow run update-screenshots.yml --ref <branch>
```

It commits the remade images to your branch. Its push doesn't start the checks, so push again or re-run them. If you can't run it, say so in your pull request and the maintainer will.

With the GitHub CLI signed in, one command does all of that:

```sh
npm run screenshots:update -- <branch>
npm run screenshots:update -- --stack <bottom> <middle> <top>
```

Start it from a branch that has the script, such as `main`, with a clean working tree. The branches it updates don't need the script, but each must match its copy on `origin`: it checks them all first and runs nothing if one doesn't. It uses the repository `origin` points to.

It runs the workflow on each branch in turn and waits for it. If the workflow committed new images, it brings them into your local branch and pushes an empty commit to start the checks. With `--stack`, the branches are layers of one [gh stack](https://github.com/github/gh-stack), bottom first, and none may need rebasing. After a layer gets new images, it rebases the layers above onto it and pushes them, so each layer's images include the layers below. A layer with nothing new leaves the layers above as they are.

If an upper layer already has an image commit of its own, that rebase can stop on a conflict in an image. Either side will do, as that layer's run remakes it: `git checkout --theirs <file>` (or `--ours`), `git add <file>`, then `gh stack rebase --continue` and `gh stack push`. Then run the script again for the remaining layers. To give up instead, `gh stack rebase --abort`.

## TypeScript

- All code is TypeScript (`.ts`/`.tsx`), checked strictly. The one exception is `public/sw.js`, which browsers load as it is.
- After renaming a file to `.ts`/`.tsx`, run the React 19 types codemod on it: `npx types-react-codemod@latest preset-19 <path>`, keeping every transform selected (it asks).
- `npm run typecheck` uses TypeScript 7 (installed as `typescript7`). The `typescript` package is TypeScript 6's compatibility release, there only because typescript-eslint can't parse with TypeScript 7 yet, so `npx tsc` is TypeScript 6: use the script.
- In VS Code, TypeScript 7 comes from the TypeScript Native Preview extension, which the workspace recommends. Once installed, switch it on (see the extension's page) to replace the built-in TypeScript language service. It runs its own bundled TypeScript 7, which can differ from `typescript7`, so `npm run typecheck` is the one CI trusts.

## Words and decisions

Use the terms in [GLOSSARY.md](GLOSSARY.md) in code, UI text and docs: "Creature", not "monster" or "combatant". When a new concept appears, add a term for it.

Read the decision records in [docs/adr/](docs/adr/) before changing what they cover. Propose a new one when a decision is hard to reverse, would surprise a future reader, and came from a real trade-off.

## Docs

A pull request that changes what the README or one of its linked docs describes updates that doc in the same pull request. The [trigger table in CLAUDE.md](CLAUDE.md#docs) says which change updates which doc.

## Pull requests

1. Fork the repository, and branch off `main`.
2. Open a pull request to `main`. In its description, say which docs changed, or why none needed to.
3. Pull requests are squash-merged, so the pull request's title becomes the commit's: make it say what the change does.

Every pull request runs the checks: linting, formatting, types, the unit, relay and e2e tests, and two doc checks. The doc checks make sure every relative link and image in the README and `docs/` resolves, and that `docs/self-hosting.md` names every variable and secret the workflows use. A pull request from a fork gets no preview, because previews need the repository's Cloudflare token.

How the checks, previews and releases fit together is in [How it ships](docs/architecture.md#how-it-ships).

Contributions are made under the [MIT license](LICENSE).

## Dependencies

Dependabot proposes npm and GitHub Actions updates weekly. Minor and patch npm updates are grouped into one pull request, as are Actions updates, and each major npm update gets its own. Security fixes don't wait for the week. Its pull requests run the checks like any other, but get no preview.

A release has to be 7 days old before we take it, so that a compromised one has time to be caught. Dependabot waits that long, and 14 days for a major (security updates don't wait), and so does `npm install`, through `min-release-age` in `.npmrc`. npm older than 11.10 ignores that setting.

## Smoke testing a deployment by hand

Run the smoke tests against any deployed address:

```sh
SMOKE_BASE_URL=<address> npm run test:smoke
```

In PowerShell:

```powershell
$env:SMOKE_BASE_URL = '<address>'; npm run test:smoke
```
