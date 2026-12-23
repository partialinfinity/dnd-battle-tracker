# Which dashboard settings do the workflows overwrite?

Research for [#293](https://github.com/partialinfinity/dnd-battle-tracker/issues/293), part of [#285](https://github.com/partialinfinity/dnd-battle-tracker/issues/285). Wrangler 4.173.1 (`package-lock.json`). No call was made to Cloudflare. Custom domains were researched for [#286](https://github.com/partialinfinity/dnd-battle-tracker/issues/286) ([findings](https://github.com/partialinfinity/dnd-battle-tracker/blob/research/custom-domain-wrangler/docs/research/custom-domain-wrangler.md)).

Each claim is marked:

- **Docs**: stated in Cloudflare's documentation or API schema.
- **Source**: read in Wrangler 4.173.1 (`node_modules/wrangler/wrangler-dist/cli.js`; the function is named, with its file in `workers-sdk`).
- **Tried**: the real Wrangler 4.173.1 was run with `CLOUDFLARE_API_BASE_URL` pointing at a local mock, with a fake token, and its requests were recorded. This shows what Wrangler sends, not what Cloudflare does with it.
- **Inferred**: my conclusion.

## What writes to Cloudflare

| Workflow | Command | Writes (**Tried**) |
| --- | --- | --- |
| `deploy.yml` | `wrangler deploy --tag --message` | assets upload, `POST …/scripts/{name}/versions`, `POST …/deployments`, `PATCH …/script-settings`, `POST …/subdomain` |
| `checks.yml` | `wrangler preview --name pr-<n>` | `POST` or `PATCH …/workers/{name}/previews`, assets upload, `POST …/previews/{id}/deployments` |
| `preview-cleanup.yml` | `wrangler preview delete` | `DELETE …/previews/pr-<n>` only |

No workflow runs a secrets, domains, routes or zone command. `release` and `update-screenshots` write nothing to Cloudflare. None of the runs called a zone, domain, route or schedule endpoint (**Tried**).

## `wrangler deploy`: setting by setting

"Now" means with the committed `wrangler.jsonc`.

| Setting | Now | How to leave it as the dashboard has it | Mark |
| --- | --- | --- | --- |
| `workers.dev` on or off | **Overwritten** (`true`) | No config value does this. Omitting `workers_dev` sends `true`, as there are no routes. Read the current value in CI and write it into the config, or use the `versions` commands | Source `getSubdomainValues`, `subdomainDeploy` (`triggers/deploy.ts`); Tried; [Docs](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) |
| Preview URLs on or off | **Overwritten** (`true`) | **Omit `preview_urls`**: it is then left out of the request | [Docs](https://developers.cloudflare.com/workers/previews/custom-domains/#enable-workersdev-preview-urls); Source `subdomainDeploy`; Tried |
| Observability (logs, traces, issues, sampling, invocation logs, query redaction, destinations) | **Overwritten** with the config's block | **Omitting it turns observability off**: Wrangler sends `{"enabled": false}`. Read and write back, or omit it and use the `versions` commands | Source `deployWorker` (`deploy/deploy.ts`); Tried |
| Custom domains and their production and preview switches | Not touched | Keep them out of the config and flags | Source, Tried, #286 |
| Routes | Not touched | Keep `route` and `routes` out | [Docs](https://developers.cloudflare.com/workers/wrangler/configuration/#source-of-truth); Source `triggersDeploy`; Tried |
| Cron Triggers | Not touched | Keep `triggers.crons` out. `[]` removes them all | [Docs](https://developers.cloudflare.com/workers/wrangler/configuration/#triggers); Source; Tried |
| Plain text and JSON variables | **Removed** if added in the dashboard | `"keep_vars": true` or `--keep-vars`. A variable the config also names is still replaced | [Docs](https://developers.cloudflare.com/workers/wrangler/configuration/#source-of-truth); Source `createWorkerUploadForm`; Tried (`keep_bindings` holds only secret types) |
| Secrets | Kept | Nothing to do | [Docs](https://developers.cloudflare.com/workers/wrangler/commands/workers/#deploy); Source `keepSecrets: true`; Tried |
| Other bindings added in the dashboard (KV, R2, service, and so on) | **Removed** | No option in the config keeps them short of listing them | Source `createWorkerUploadForm` (`keep_bindings`); effect of `bindings_inherit=strict` Inferred |
| Logpush on the Worker | Not sent | Keep `logpush` out. The first upload and a migration release are unverified | Source; Tried (normal release) |
| Tail Workers, streaming tail consumers | Not sent | Keep them out. Same caveat | Source; Tried (normal release) |
| Placement | Not sent | Keep `placement` out. Whether a new version inherits it is **unverified** | Source `parseConfigPlacement`; Tried (request only) |
| CPU and subrequest limits, cache | Not sent | Keep them out. Inheritance **unverified** | Source; Tried (request only) |
| Compatibility date | **Overwritten** | Belongs to the code | Tried |
| Compatibility flags | **Overwritten**: `[]` is sent though the config has none | Belongs to the code; a flag added in the dashboard is lost (Inferred) | Tried |
| Rate limit, Durable Object and assets bindings | **Overwritten** | Belong to the code | Tried |
| Durable Object migrations | Applied by tag. Nothing is sent when the deployed tag is current | Not a dashboard setting | Source `getMigrationsToUpload` (`helpers/durable.ts`); Tried |
| Traffic split between versions | **Replaced** by the new version at 100%, after a prompt CI answers yes | No option found; `--strict` does not reach this prompt | Source `confirmLatestDeploymentOverwriteAndGetLatest` |
| Worker tags | Re-sent as read | Nothing to do | Source `applyServiceAndEnvironmentTags`; Tried |
| WAF, bot protection, zone rate limiting, zone cache rules, Logpush jobs, DNS | Not touched | Nothing to do | Tried: no zone or Logpush endpoint called |
| Cloudflare Access on the Worker's hostnames | Not sent | The config has no `access` key. That switching `workers.dev` off and on keeps a policy is **unverified** | Tried (request only) |

### Observability in detail

`wrangler deploy` on a Worker that exists, with no pending migration, uploads a version and then sends `PATCH …/script-settings` with `observability: <config value> ?? { enabled: false }` (**Source**, **Tried**). Consequences:

- Removing the block is the opposite of leaving it alone.
- A partial block is sent as written, for example `{"logs": {"enabled": true}}` (**Tried**). Whether Cloudflare merges it with the current settings or replaces them is **unverified**. A block needs at least one `enabled`, so an empty one is not an option (**Source**, config validation).
- The first deploy and a release with a new Durable Object migration upload with `PUT …/scripts/{name}`, where an omitted block is left out of the metadata (**Source**). What Cloudflare does then is **unverified**.
- If the committed block is removed, nothing in the repository keeps `invocation_logs` off, which `wrangler.jsonc` does so the Dungeon Master's proof is not logged (#258). Newly created Workers have observability on [by default](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) (**Docs**), and `invocation_logs` defaults to `true` ([configuration](https://developers.cloudflare.com/workers/wrangler/configuration/#observability), **Docs**).

### Dashboard edits produce a warning, not a stop

If the Worker was last deployed from the dashboard, Wrangler downloads its configuration, prints the differences and asks to continue. In CI it answers yes. With `--strict` it aborts with a non-zero exit (**Source** `preUploadApiChecks`, `getDeployConfirmFunction`). It only warns about differences it judges destructive, and which dashboard edits set "last deployed from dashboard" is **unverified**. It detects, it does not preserve.

## `wrangler preview` and `preview delete`

Neither writes production's `workers.dev`, Preview URL, domain, route, cron, variable or observability settings when the Worker already exists (**Source** `runPreview`, `preview/preview.ts`; **Tried**).

| What | Behaviour | Mark |
| --- | --- | --- |
| Worker does not exist yet (a fork's PR before its first release) | `preview` creates it with `workers.dev` and Preview URLs from the config | Source `provisionParentWorker` |
| A Preview's observability and Logpush | Taken from `previews.*`, else the **top-level** value. Sent when the Preview is created, and `PATCH`ed on every later run, over dashboard edits to that Preview | Source `assemblePreviewScriptSettings`; Tried; [Docs](https://developers.cloudflare.com/workers/previews/configuration/#what-goes-in-the-previews-block) |
| Both omitted | No observability is sent and no `PATCH` is made | Tried. That the Previews Base settings then apply is Inferred |
| Tail Workers | Only `previews.tail_consumers`, when set | Source; [Docs](https://developers.cloudflare.com/workers/previews/configuration/) |
| Placement, limits, cache | `previews.*`, else top level, on each Preview deployment | Source `assemblePreviewDeploymentSettings` |
| Variables and bindings | From the `previews` block, not production. Secrets on the latest Preview deployment are inherited | [Docs](https://developers.cloudflare.com/workers/previews/configuration/); Source; how Previews Base values merge with them is unverified |
| Previews Base settings (dashboard) | Never written | Source; Tried. `--ignore-base-config` ignores them at creation |
| `preview_defaults` | No such key in this version. The equivalent is Previews Base (`previews_base_config` in the API) | Source; [Docs](https://developers.cloudflare.com/api/resources/workers/) |
| `preview delete` | Deletes that Preview, its settings and deployments | Source `previewDelete`; Tried |

There is no `preview_defaults` handling to configure; the `previews` block in `wrangler.jsonc` is the only config input. A new Preview is sent the production-level observability block, so it overrides the Base observability for that Preview (**Inferred** from the request).

## Ways to leave `workers.dev` and observability alone

### 1. Read the current value in CI and write it into the config

| Value | Endpoint | Permission |
| --- | --- | --- |
| `enabled`, `previews_enabled` | `GET /accounts/{account_id}/workers/scripts/{script_name}/subdomain` | Workers Scripts Read (Write also allows it) |
| `observability`, `logpush`, `tail_consumers` | `GET /accounts/{account_id}/workers/scripts/{script_name}/script-settings` | the same |

Both endpoints and their permission groups are in Cloudflare's [API schema](https://github.com/cloudflare/api-schemas/blob/main/openapi.json) (**Docs**). The token `docs/self-hosting.md` asks for already has Workers Scripts Write, so nothing has to be added (**Inferred**: no call was made).

Things this has to handle (all **Inferred**):

- A Worker that does not exist yet answers not found: keep the committed defaults.
- A failed read must stop the deploy, or the defaults overwrite the dashboard.
- A change made between the read and the deploy is lost.
- Whether every field the API returns for observability is accepted back by Wrangler's config validation is **unverified**.
- #286 tried `experimental_patchConfig` for editing the checked-out config.

### 2. `wrangler versions upload` then `wrangler versions deploy`

These never call the `subdomain`, route, domain or schedule endpoints (**Tried**). `versions deploy` patches only the non-versioned settings the config defines (`logpush`, `tail_consumers`, `streaming_tail_consumers`, `observability`), so an omitted one is left alone (**Source** `maybePatchSettings`, `versions/deploy.ts`; **Tried**: with observability omitted, no `PATCH` was sent).

Limits:

- They cannot create the Worker (**Source** `preUploadApiChecks`).
- They cannot apply a Durable Object migration ([Docs](https://developers.cloudflare.com/workers/versions-and-deployments/gradual-deployments/with-durable-objects/#durable-object-class-lifecycle-changes); **Source** `uploadWorkerVersion`). So the first release, and any release with a new migration, still needs `wrangler deploy`, which overwrites as above.
- Routes, domains and crons in the config are not applied ([`wrangler triggers deploy`](https://developers.cloudflare.com/workers/wrangler/commands/workers/) does that, and it writes `workers.dev` too). This config has none.
- Variables are still replaced unless `keep_vars` is set (**Source**).

### What does not work

- Omitting `workers_dev`: sends `true`.
- Omitting `observability` with `wrangler deploy`: sends `enabled: false`.
- `--strict`: aborts on some dashboard-made changes but preserves nothing.

## Side effects of a setting left off

The workflows build `workers.dev` addresses for the environment URL, the smoke tests, the PR comment, the release notes and the Offline Download's `HOSTED_URL`. If the self-hoster turns `workers.dev` or Preview URLs off and the deploy respects it, those steps point at an address that does not answer (**Inferred**; #286 covers addresses on a custom domain).

## Unverified

- What Cloudflare does with a partial observability block, and with an omitted one on `PUT …/scripts/{name}`.
- Whether placement, limits, cache, Logpush and Tail Workers set in the dashboard survive a new version or a `PUT` upload that omits them.
- Which dashboard edits mark a Worker as last deployed from the dashboard.
- How Previews Base values merge with a Preview's request.
- Access policies on `workers.dev` hostnames across a disable and enable.
- The token's permissions against the real API.

A spare Worker on a test account would settle the first two: set each in the dashboard, deploy with the key omitted, and read `…/settings` back.
