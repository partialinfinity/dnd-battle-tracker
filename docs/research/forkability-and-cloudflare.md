# Forkability audit and Cloudflare requirements

Research for [#186](https://github.com/partialinfinity/dnd-battle-tracker/issues/186), part of the map [#180](https://github.com/partialinfinity/dnd-battle-tracker/issues/180). Audited at `596e4b0` on 2026-12-19.

## Answer in brief

- **The deploy pipeline is already almost fork-ready.** Every workflow takes the Cloudflare account from `vars.CLOUDFLARE_ACCOUNT_ID`, the token from `secrets.CLOUDFLARE_API_TOKEN`, URLs from `vars.CLOUDFLARE_WORKERS_SUBDOMAIN`, and the GitHub repo from `github.repository` / `github.server_url`. The Worker serves and checks origins relative to its own host (`worker/index.ts:171`), so it has no hosted URL baked in. A fork that sets one secret and two variables, then enables Actions, deploys without code edits.
- **What a fork can't change without editing code is the app itself.** Six places in `src/` and `index.html`, plus one default in `vite.config.mts`, name `partialinfinity`, its GitHub repo or its `partial.workers.dev` address. A fork's About panel, error footer, commit links and Offline Download would all point back at this repo and its deployment. The fix is two build-time constants derived in Actions: a **repository URL** from `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}`, and a **maintainer name** from `GITHUB_REPOSITORY_OWNER`, overridable by a variable. `HOSTED_URL` is already an env var. Only its fallback needs to stop naming `partial`.
- **Cloudflare:** a fork needs an account (Free is enough), a registered `workers.dev` subdomain (register it once by hand; CI can't answer Wrangler's prompt), and an API token. The "Edit Cloudflare Workers" template covers everything the workflows do: deploy, Durable Object migrations, the rate-limit binding, observability settings, and Preview create/delete. All of these are fields of the Workers Scripts upload, which needs **Workers Scripts Write**. The rate-limit `namespace_id`s `1001`/`1002` are unique only within an account, so a fork can't clash with this deployment.
- **GitHub:** forks get no secrets, variables, environments or Actions settings. Actions, scheduled workflows and Dependabot are all off on a fork by default. The `production` environment is created on the first deploy run, but without the branch restriction this repo has. The release job asks for `contents: write` itself, so it works regardless of the fork's default token permissions.

## 1. Every owner-specific value

Searched the whole repo apart from `node_modules`, `.claude/`, `test/__screenshots__` and `package-lock.json`, for `partialinfinity`, `partial.workers.dev`, `.partial.`, `github.com/`, `Paul-Ladyman`, `dnd-battle-tracker` and `workers.dev`.

### Values that reach the built app (must change for a fork)

| File:line | Value | Suggested source |
|---|---|---|
| `src/components/page/footer/About.tsx:37` | `const repository = 'https://github.com/partialinfinity/dnd-battle-tracker'` (README, Releases and "Report a bug" links on lines 40-42 build on it) | New compile-time constant `__REPOSITORY_URL__`, set in `vite.config.mts` from `GITHUB_SERVER_URL` + `GITHUB_REPOSITORY` |
| `src/components/page/footer/About.tsx:49` | `This project is maintained by partialinfinity.` | New constant `__MAINTAINER__`: `vars.MAINTAINER_NAME` if set, else `GITHUB_REPOSITORY_OWNER` |
| `src/components/page/footer/Footer.tsx:10` | `https://github.com/partialinfinity/dnd-battle-tracker/issues/new` | `${__REPOSITORY_URL__}/issues/new` |
| `src/version.ts:13` | `https://github.com/partialinfinity/dnd-battle-tracker/commit/${sha}` | `${__REPOSITORY_URL__}/commit/${sha}` |
| `index.html:14` | `<meta name="author" content="partialinfinity" />` | Same `__MAINTAINER__` value, injected with Vite's `transformIndexHtml` (`define` doesn't reach `index.html`) or a `%VITE_…%` env replacement |
| `vite.config.mts:10` | `process.env.HOSTED_URL \|\| 'https://dnd-battle-tracker.partial.workers.dev'` | Already an env var: `deploy.yml:132` sets it from `vars.CLOUDFLARE_WORKERS_SUBDOMAIN`. Only the fallback is owner-specific. It's used only by the Offline Download (`ShareControl.tsx:61-73`). Swap it for a neutral fallback, or derive it from `CLOUDFLARE_WORKERS_SUBDOMAIN` when that is set. |

### Tests pinned to those values (follow whatever the app changes)

| File:line | Value | Suggested source |
|---|---|---|
| `test-integration/footer-dm.test.tsx:148` | `'This project is maintained by partialinfinity.'` | Stub `__MAINTAINER__` as a global in `vitest.setup.ts`, as `__HOSTED_URL__` already is (`vitest.setup.ts:11`) |
| `test-integration/footer-dm.test.tsx:156,157,160` | `https://github.com/partialinfinity/dnd-battle-tracker#readme`, `/releases`, `/issues/new` | Stub `__REPOSITORY_URL__` with a neutral value such as `https://github.example/owner/repo` |
| `test-integration/footer-dm.test.tsx:209` | `https://github.com/partialinfinity/dnd-battle-tracker/commit/a1b2c3d` | Same stub |
| `test/__screenshots__/…` (About panel scenes) | Rendered "maintained by partialinfinity" | Visual tests build with real env. In CI, `GITHUB_REPOSITORY_OWNER` differs per fork, so these scenes would change on a fork. Pin the e2e/visual build to fixed values (for example `MAINTAINER_NAME=partialinfinity` only in the screenshot jobs), or accept that a fork remakes its screenshots with `update-screenshots.yml`. |

### Workflow values (already parameterized, or fine as they are)

| File:line | Value | Status |
|---|---|---|
| `checks.yml:151,154`; `deploy.yml:65,96,119` | `…dnd-battle-tracker.${{ vars.CLOUDFLARE_WORKERS_SUBDOMAIN }}.workers.dev` | Subdomain is a variable. The Worker name `dnd-battle-tracker` is hardcoded here and must match `wrangler.jsonc:5`. Fine unless a fork renames the Worker. If renaming should be supported, add an optional `vars.WORKER_NAME` and pass `--name` to wrangler. |
| `checks.yml:170-171`; `deploy.yml:89-90`; `preview-cleanup.yml:30-31`; `pr.yml:25` | `secrets.CLOUDFLARE_API_TOKEN`, `vars.CLOUDFLARE_ACCOUNT_ID` | Parameterized |
| `deploy.yml:37,91,120,138-180`; `checks.yml:173` | `github.repository`, `github.server_url`, `github.run_id` | Derived; nothing hardcoded |
| `checks.yml:178` | `<!-- dnd-battle-tracker-preview -->` comment marker | Internal; fine |
| `deploy.yml:147` | `v5.*` upstream-lineage note in release notes | Harmless: it keys on the latest GitHub *release*, and releases are not copied to a fork, so a fork never prints it. |
| `wrangler.jsonc:5` | `"name": "dnd-battle-tracker"` | Account-scoped, so no clash (Workers are named per account: [workers.dev routing](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)) |
| `wrangler.jsonc:24,65` | `namespace_id` `"1001"`, `"1002"` | Account-scoped, so no clash (see section 3) |

### Values that should stay as they are

| File:line | Value | Why |
|---|---|---|
| `src/sharing/battleKey.ts:13`, `battleId.ts:14`, `playerKeys.ts:9-10`, `protocol.ts:205` and their tests | `dnd-battle-tracker …` HKDF info strings and the WebSocket subprotocol | Protocol constants (ADR 0003), not identity. Changing them breaks share links between deployments for no gain. |
| `src/styles/base.css:18,32`; `index.html:23` | `.dnd-battle-tracker` CSS class | Internal |
| `package.json:2`; `vite.config.mts:11`; `deploy.yml:166`; `test/*.spec.ts` | `dnd-battle-tracker.html`, package name | Product file names, not owner |
| `About.tsx:66,69`; `README.md:19,23,82` | `Paul-Ladyman` links | Attribution to the original author, required in spirit by the license notice. A fork keeps it. |
| `LICENSE:4` | `Copyright (c) 2026 partialinfinity` | Legal notice. A fork keeps it and may add its own line. Never templated. |

### Docs that name the owner (a fork edits them by hand, or leaves them)

| File:line | Value | Note |
|---|---|---|
| `README.md:1,13` | `https://dnd-battle-tracker.partial.workers.dev/` | This project's live app. It belongs in this repo's README. The self-hosting guide should tell a fork to swap it. |
| `README.md:5,7,17,18,105,197` | `partialinfinity`, `github.com/partialinfinity/dnd-battle-tracker/…` | Same. Line 105's `git clone` could use a placeholder `<you>` in the self-hosting guide. |
| `README.md:195` | `https://pr-<number>-dnd-battle-tracker.partial.workers.dev` | Write as `<your-subdomain>` in the new docs |
| `CLAUDE.md:3,13,25`; `docs/agents/issue-tracker.md:15` | `partialinfinity/dnd-battle-tracker` | Agent instructions for this repo. A fork that uses the agent setup edits them. Out of scope for runtime forkability. |

## 2. What GitHub Actions gives a build

From [Contexts reference](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts) and [Variables reference](https://docs.github.com/en/actions/reference/workflows-and-actions/variables):

| Context | Env var on the runner | Example | Stands in for |
|---|---|---|---|
| `github.repository` | `GITHUB_REPOSITORY` | `octocat/Hello-World` | `partialinfinity/dnd-battle-tracker` in About, Footer, version |
| `github.server_url` | `GITHUB_SERVER_URL` | `https://github.com` | `https://github.com` prefix (also works on GHES) |
| `github.repository_owner` | `GITHUB_REPOSITORY_OWNER` | `octocat` | `partialinfinity` in "maintained by" and `<meta name="author">` |
| `vars.<NAME>` | (only if mapped into `env:`) | | Owner overrides such as a display name |

- **These default env vars are set on every runner step**, so `vite.config.mts` can read `process.env.GITHUB_SERVER_URL` and `process.env.GITHUB_REPOSITORY` directly, with no workflow edits. That covers the `build` job (`checks.yml:73`), the Offline Download build in `deploy.yml:128-133` and `update-screenshots.yml`. Outside Actions (local `npm run build`), fall back to a fixed default, or to `git remote get-url origin` the way `appVersion()` already shells out to git (`vite.config.mts:16-25`).
- **A display name override** (`MAINTAINER_NAME`) has to be mapped into the build step's `env:` (`MAINTAINER_NAME: ${{ vars.MAINTAINER_NAME }}`), because `vars` are not exported to the runner on their own. "If a configuration variable has not been set, the return value of a context referencing the variable will be an empty string" ([Contexts](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts)), so `process.env.MAINTAINER_NAME || process.env.GITHUB_REPOSITORY_OWNER` falls through correctly.
- **`vars` is allowed in `jobs.<id>.environment.url`**, which the workflows already rely on ([Contexts](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts), context availability table).
- **Variable names** can't start with `GITHUB_`, contain only letters, numbers and underscores, and the lowest level wins (environment over repository over organization) ([Variables](https://docs.github.com/en/actions/reference/workflows-and-actions/variables)).
- **Reaching the bundle:** add `__REPOSITORY_URL__` and `__MAINTAINER__` to the `define` block (`vite.config.mts:56-63`), declare them in `src/globals.d.ts` and `eslint.config.mjs:71`, and stub them in `vitest.setup.ts`, the same path `__HOSTED_URL__` takes today. `define` doesn't touch `index.html`, so the author meta needs a small `transformIndexHtml` like the existing `dropPublicFileLinks` (`vite.config.mts:39-47`).

## 3. What a fork needs in Cloudflare

### Account and `workers.dev` subdomain

- A Cloudflare account. The Workers Free plan is enough: this deployment's `wrangler.jsonc` already sticks to Free features (SQLite-backed Durable Objects, `wrangler.jsonc:20`).
- A `workers.dev` subdomain. "Accounts come with" one, and it can be changed under **Workers & Pages → Your subdomain** ([workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)). Its URL is `<worker-name>.<subdomain>.workers.dev`. That subdomain is the `CLOUDFLARE_WORKERS_SUBDOMAIN` variable.
- **Register the subdomain by hand before the first CI deploy.** On an account without one, Wrangler refuses to publish to `workers.dev`, and its registration prompt is interactive, so CI can't answer it. Do it once in the dashboard (Workers & Pages onboarding) or with Wrangler locally. (Older Wrangler source and the [`workers_dev` config docs](https://developers.cloudflare.com/workers/wrangler/configuration/) describe this. No current page spells out the CI failure, so treat it as a strong expectation, not verified.)
- Worker names must be 63 characters or fewer for `workers.dev`, and a Preview alias plus the Worker name must also fit in 63 ([configuration](https://developers.cloudflare.com/workers/wrangler/configuration/), [Version URLs](https://developers.cloudflare.com/workers/configuration/previews/)). `pr-<n>-dnd-battle-tracker` is far under the limit.

### API token permissions

What the workflows run:

| Workflow | Command | What it touches |
|---|---|---|
| `deploy.yml:92` | `wrangler deploy --tag … --message …` | Script upload with assets, the Durable Object binding and `migrations` (`new_sqlite_classes`), the `ratelimits` binding, `observability`, `workers_dev`, `preview_urls` |
| `checks.yml:172` | `wrangler preview --name pr-<n>` | Creates or updates a Preview of the same Worker, with its own Durable Object namespace and rate-limit binding (`wrangler.jsonc:56-68`) |
| `preview-cleanup.yml:33` | `wrangler preview delete --name pr-<n> --skip-confirmation` | Deletes that Preview |

- The Workers Scripts upload endpoint accepts **Workers Scripts Write** (or the Workers Admin/Editor roles). Its `metadata` carries `migrations` ("Migrations to apply for Durable Objects associated with this Worker"), the `ratelimit` binding (with `namespace_id`) and `observability` ([API: Upload Worker Module](https://developers.cloudflare.com/api/resources/workers/subresources/scripts/methods/update/)). So **Durable Object migrations, the rate-limit binding and observability need no permission beyond Workers Scripts Write**. There is no separate Durable Objects or Observability permission in the template.
- Cloudflare's Previews example says: "The API token needs permission to edit Workers Scripts and the resources used by the Preview" ([Previews examples](https://developers.cloudflare.com/workers/previews/examples/)). This Preview uses only its own Durable Objects and a rate-limit namespace, both part of the script, so Workers Scripts Write covers create and delete too.
- The **Edit Cloudflare Workers** template, which Cloudflare's GitHub Actions guide recommends ([GitHub Actions](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)), grants ([token templates](https://developers.cloudflare.com/fundamentals/api/reference/template/)):

  | Permission | Scope | Needed here? |
  |---|---|---|
  | Workers Scripts Write | Account | **Yes**: deploy, migrations, bindings, Previews |
  | Account Settings Read | Account | Probably: Wrangler reads account details such as the `workers.dev` subdomain (inferred, not documented per command) |
  | User Details Read, User Memberships Read | User | Probably only for Wrangler's account lookups (inferred). Harmless to keep. |
  | Workers Tail Read | Account | No (no `wrangler tail` in CI) |
  | Workers KV Storage Write, Workers R2 Storage Write | Account | No (no KV or R2) |
  | Workers Routes Write | Zone | No (no custom domain or route) |

  **Recommendation for the guide:** use the template, scoped to the one account, as Cloudflare advises ("scoping these down as much as possible"). Trimming KV, R2, Tail and Routes is optional hardening, untested here, and the owner ruled out a test deploy from a fresh account (#180, Out of scope). So the guide should present the template as the supported path and the trimmed list as "should work".
- `CLOUDFLARE_ACCOUNT_ID` can be an env var instead of `account_id` in `wrangler.jsonc` ([configuration](https://developers.cloudflare.com/workers/wrangler/configuration/)), which is how this repo keeps the account out of the file.

### Free-plan constraints

| Topic | Fact | Source | Impact on a fork |
|---|---|---|---|
| Durable Objects | "Only Durable Objects with SQLite storage backend are available" on Free. Key-value backend is Paid-only. Free: 100,000 requests/day, 13,000 GB-s/day, 5 GB stored | [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) | `new_sqlite_classes` (`wrangler.jsonc:21`) is already right. Don't change it to `new_classes`. |
| Workers | 100,000 requests/day (Error 1027 past it), 10 ms CPU per request, 100 Workers per account, 20,000 static asset files per version | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) | Fine for a hobby deployment |
| Rate limiting `namespace_id` | "A string containing a positive integer that uniquely defines this rate limiting namespace **within your Cloudflare account**". Bindings sharing an ID share counters, per Cloudflare location | [Rate Limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) | `1001`/`1002` can't clash across accounts, so a fork keeps them. Within one account they must stay distinct (production versus Previews), as they are. |
| Rate limiting on Free | The docs name no plan restriction (needs Wrangler 4.36.0+; repo pins 4.173.1). `wrangler.jsonc:22-23` calls it "Unconfirmed on Free". This repo's production deploys with the binding succeed (the last three `deploy.yml` runs on 2026-12-19 passed) | [Rate Limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) | Expected to work on a fork. The guide can drop the caveat, or keep the existing fallback note. |
| Previews | Available on Free: 100 Previews per Worker (500 Paid), 100 deployments per Preview. The oldest is deleted automatically at the limit. Needs Wrangler 4.135.0+. Each Preview gets its own Durable Object namespace and storage, deleted with the Preview. `previews` bindings aren't inherited | [Previews](https://developers.cloudflare.com/workers/previews/), [Resources and isolation](https://developers.cloudflare.com/workers/previews/resources/), [Configuration](https://developers.cloudflare.com/workers/previews/configuration/) | Works as configured. `preview-cleanup.yml` keeps a fork under 100, and Cloudflare evicts old ones anyway. |
| Version URLs | Not generated for Workers that implement a Durable Object, so Previews (not `wrangler versions upload --preview-alias`) are the right tool | [Version URLs](https://developers.cloudflare.com/workers/configuration/previews/) | Confirms the current design. `preview_urls: true` (`wrangler.jsonc:28`) affects Version URLs only. |
| Workers Logs | Free: 0.5 GB/day ingestion, 7-day retention. `invocation_logs` defaults on (off here on purpose), `persist` defaults on | [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) | Fine for a fork |
| Traces | 7-day retention. "Starting December 1, 2026, stored traces count toward account-level usage under Cloudflare Observability pricing". Free-plan availability isn't stated | [Traces](https://developers.cloudflare.com/workers/observability/traces/) | Production deploys with `traces.enabled: true` succeed here. The guide should mention traces may count toward a usage allowance, and that a fork can set `traces.enabled: false` if it wants. |

## 4. What a fork needs in GitHub

| Need | Fact | Source |
|---|---|---|
| Enable Actions | "Workflows don't run in forked repositories by default. You must enable GitHub Actions in the Actions tab of the forked repository." | [Events that trigger workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows) |
| Scheduled workflows | "When a public repository is forked, scheduled workflows are disabled by default." This repo has none, so nothing to do | [Disable and enable workflows](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows) |
| `CLOUDFLARE_API_TOKEN` | Repository **secret**. Secrets are never copied to a fork, and "secrets are not passed to the runner when a workflow is triggered from a forked repository" (except `GITHUB_TOKEN`) | same |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_WORKERS_SUBDOMAIN` | Repository **variables**. An unset variable reads as empty string, so a fork that forgets the subdomain gets `https://dnd-battle-tracker..workers.dev` URLs and a failing smoke test, not an error at the start. Worth a guard step that fails early when either is empty. | [Contexts](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts) |
| `production` / `preview` environments | "Running a workflow that references an environment that does not exist will create an environment with the referenced name", with no protection rules. On GitHub Free, environments can be configured only on public repos (forks of a public repo are public). This repo restricts `production` to selected branches (custom branch policy). A fork should add that restriction by hand (`main` only) | [Manage environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments), [Deployments and environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments), `gh api repos/…/environments` |
| Workflow permissions | Every job sets `permissions:` explicitly, and "all of those that are not specified are set to `none`". So the fork's default token setting (read or permissive) doesn't matter. The release job asks for `contents: write` and `deployments: write` (`deploy.yml:113-115`), which is enough for `gh release create` and deployment statuses | [Workflow syntax: permissions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax) |
| Allowed actions | This repo allows only GitHub-owned and verified actions and requires SHA pinning (repo Actions settings). That setting isn't copied, so a fork defaults to its own settings. All actions are pinned by SHA already, so they run under either setting | `gh api repos/…/actions/permissions` |
| Dependabot | "Version updates are not automatically enabled on forks when a `dependabot.yml` configuration file is present". A fork turns them on under Settings → Advanced Security if wanted | [Configure version updates](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/configure-version-updates) |
| PR previews from contributors' forks | `pr.yml:23` gives a preview only when `head.repo.full_name == github.repository` and the actor isn't Dependabot. Cloudflare's own example recommends the same check. For fork PRs the token is read-only ("write permissions … read only") | [Previews examples](https://developers.cloudflare.com/workers/previews/examples/), [Workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax) |
| `update-screenshots.yml` push | Its push with `GITHUB_TOKEN` doesn't start the PR checks ("events triggered by the `GITHUB_TOKEN` will not create a new workflow run"), as the workflow's comment says. Same on a fork | [GITHUB_TOKEN](https://docs.github.com/en/actions/concepts/security/github_token) |
| Release tags | `deploy.yml` numbers releases from the fork's own `v<today>-*` tags (`deploy.yml:37-40`), so a fork starts at `-1` | local |

## 5. Suggested design inputs for the forkability ticket

1. Add `__REPOSITORY_URL__` (from `GITHUB_SERVER_URL` + `GITHUB_REPOSITORY`, with a local fallback) and `__MAINTAINER__` (from `MAINTAINER_NAME` var, else `GITHUB_REPOSITORY_OWNER`) to `vite.config.mts`. Use them in `About.tsx`, `Footer.tsx`, `version.ts` and `index.html`. Stub them in `vitest.setup.ts` and update `footer-dm.test.tsx`.
2. Replace the `partial` fallback of `HOSTED_URL` (`vite.config.mts:10`), ideally deriving it from `CLOUDFLARE_WORKERS_SUBDOMAIN` when that is set.
3. Decide what the visual tests' About scenes show on a fork: pin the screenshot builds to fixed values, or let forks remake them.
4. Add an early guard to `deploy.yml` and `checks.yml` (preview job) that fails with a clear message when `CLOUDFLARE_ACCOUNT_ID` or `CLOUDFLARE_WORKERS_SUBDOMAIN` is empty.
5. Optional: `vars.WORKER_NAME` for forks that rename the Worker (also needs `--name` on the wrangler commands and in the URL expressions).
6. Self-hosting guide checklist: Cloudflare account → register `workers.dev` subdomain → token from "Edit Cloudflare Workers", scoped to the account → GitHub secret and two variables (plus optional `MAINTAINER_NAME`) → enable Actions → push to `main` → restrict the `production` environment to `main` → optionally enable Dependabot.
