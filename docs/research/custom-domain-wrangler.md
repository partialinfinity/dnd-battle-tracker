# How can a deploy add a custom domain and toggle `workers.dev`?

Research for [#286](https://github.com/partialinfinity/dnd-battle-tracker/issues/286), part of [#285](https://github.com/partialinfinity/dnd-battle-tracker/issues/285). Wrangler is 4.173.1 (`package-lock.json`). Nothing was deployed and no Cloudflare resource was called.

Each claim is marked:

- **Docs**: stated in Cloudflare's documentation or API schema.
- **Source**: read in Wrangler 4.173.1.
- **Inferred**: my conclusion. Not documented, not read, not tested.

Line numbers are for [`publish-routes.ts`](https://github.com/cloudflare/workers-sdk/blob/wrangler%404.173.1/packages/deploy-helpers/src/triggers/publish-routes.ts) and [`deploy.ts`](https://github.com/cloudflare/workers-sdk/blob/wrangler%404.173.1/packages/deploy-helpers/src/triggers/deploy.ts) at the `wrangler@4.173.1` tag. The function bodies were read in the published bundle, `wrangler-dist/cli.js`.

## Short answer

1. **Don't let Wrangler add the domain.** In CI, `wrangler deploy` with a custom domain tells Cloudflare to take it from another Worker and to override conflicting DNS records, without asking.
2. Add it with a separate workflow step that calls the Cloudflare API: look the hostname up, leave it if it is this Worker's, otherwise attach it without any override flag.
3. Keep custom domains out of the Wrangler config, so `wrangler deploy` never calls a domain endpoint.
4. `workers_dev` has no CLI flag. Patch the checked-out config in CI.
5. The **Edit Cloudflare Workers** template already has the permissions.
6. Previews reach a custom domain only when that domain has `previews_enabled: true`, which is off by default. They can be there with `workers.dev` Preview URLs on or off (see [Previews on a custom domain](#previews-on-a-custom-domain)).

## Declaring a custom domain without committing it to `wrangler.jsonc`

| Way | What it is | Mark |
| --- | --- | --- |
| `wrangler deploy --domain <host>` (alias of `--domains`) | Appended to the config's routes as `{ pattern, custom_domain: true }` | Source ([`deploy/index.ts`](https://github.com/cloudflare/workers-sdk/blob/wrangler%404.173.1/packages/wrangler/src/deploy/index.ts), `domains`); [Docs](https://developers.cloudflare.com/workers/wrangler/commands/workers/) |
| Generated or patched config with `routes: [{ "pattern": "<host>", "custom_domain": true }]` | Same code path as the flag | [Docs](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), Source |
| `PUT /accounts/{account_id}/workers/domains` | Attaches one hostname to one Worker | [Docs](https://developers.cloudflare.com/api/resources/workers/subresources/domains/methods/update/) |

The first two both end in `publishCustomDomains`, so they behave the same. Only the third can be made additive.

## What `wrangler deploy` does in CI

`publishCustomDomains` (line 257 onwards), all **Source**:

- It asks `.../domains/changeset?replace_state=true` what would change. When stdout is not a TTY, an error from that call is swallowed.
- When stdout is not a TTY it sets `override_existing_origin: true` and `override_existing_dns_record: true` (lines 345 to 347), with no prompt and no check of who holds the hostname.
- It then sends `PUT /accounts/{id}/workers/scripts/{name}/domains/records` with those flags and `override_scope: true`.
- `--strict` does not reach this function.
- With a TTY inside CI, Wrangler answers its own confirmations "yes".

| Case | Result with Wrangler in CI |
| --- | --- |
| Already attached to this Worker | Sent again; no change expected (**Inferred**) |
| Attached to another Worker | **Moved to this Worker without asking** (the flag is sent: Source; that the server then moves it is what the flag is for: Inferred) |
| Conflicting DNS record | **Override requested without asking** (Source). Which record types the server really replaces is unverified. Cloudflare's [docs](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) say a Custom Domain cannot be created on a hostname with an existing CNAME record, and a maintainer said on [workers-sdk#9878](https://github.com/cloudflare/workers-sdk/issues/9878) that the DNS override only applies when the record is registered for a Worker |

So Wrangler can change an existing configuration, which the map rules out. The prompt that protects someone running it by hand never appears in a GitHub Actions step.

## Custom domains and routes the config doesn't list

- **No custom domain in the config or flags:** `publishCustomDomains` is not called (`deploy.ts` line 370), so domains added in the dashboard, and their settings, are left alone. Routes are likewise only sent when there is at least one. **Source**.
- The [configuration docs](https://developers.cloudflare.com/workers/wrangler/configuration/#source-of-truth) warn that dashboard route changes are overridden by the config's routes, and say that to manage them in the dashboard you remove the `route` and `routes` keys. **Docs**.
- **At least one custom domain listed:** the request carries `override_scope: true`. That name, and the `removed` list in the changeset reply, suggest that the Worker's other custom domains are detached. **Inferred**: the endpoint is undocumented and nothing in Wrangler says what the server does. Some third-party repositories report the removal; none is a primary source.

## Attaching through the API, additively

Proposed step (**Inferred** design built on the facts below):

1. `GET /accounts/{account_id}/workers/domains?hostname=<host>` ([schema](https://github.com/cloudflare/api-schemas/blob/main/openapi.json), `workers.domains.list`).
2. A result whose `service` is `dnd-battle-tracker`: do nothing. Do not send the `PUT` again, because `enabled` and `previews_enabled` have defaults (`true` and `false`) that could overwrite a dashboard choice.
3. A result for another Worker: fail.
4. No result: `PUT /accounts/{account_id}/workers/domains` with `hostname`, `service`, `enabled` and `previews_enabled`, and **neither** `override_existing_origin` **nor** `override_existing_dns_record`. Fail on any error.

What the docs and schema give:

- `hostname` and `service` are required in the schema; `zone_id` or `zone_name` can name the zone. The rendered API reference may show every field as required.
- A hostname held by another Worker returns HTTP `409`, error `100116`, unless `override_existing_origin` is `true` ([note on the Custom Domains page](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)). **Docs**.
- A Custom Domain cannot be created on a hostname with an existing CNAME record ([same page](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)). **Docs**.
- That A and AAAA records also make this public `PUT` fail is **Inferred**. Error `100117`, "Hostname already has externally managed DNS records", is reported by users ([example](https://www.answeroverflow.com/m/1416669322272833546)) but is not in the API docs.
- Cloudflare creates the DNS record and an Advanced Certificate itself. Deleting a Custom Domain leaves the certificate behind. **Docs**.

Things the step has to handle, all **Inferred**:

- **Never strand production.** Before turning `workers.dev` off, require that the lookup (or the attach) shows the hostname on this Worker with `enabled: true`. A domain with `enabled: false` serves only Previews. So the step runs before the `wrangler deploy` that disables `workers.dev`.
- **First deploy of a fork.** The `PUT` names a Worker, so it probably fails until the Worker exists. Then the first run has to deploy, attach, and only afterwards disable `workers.dev`.
- **Renaming.** Change the name in Cloudflare first, then the variable, as decided. A deploy that runs between the two would attach the old name again, since by then nothing holds it.
- A new domain's certificate may not be ready when the smoke test starts.

## Setting `workers_dev` per deploy

- There is no `--workers-dev` flag on `wrangler deploy`. **Source**, and none in the [command docs](https://developers.cloudflare.com/workers/wrangler/commands/workers/).
- Every deploy `POST`s the config's value to `.../subdomain`, so a dashboard toggle is undone by the next deploy while `wrangler.jsonc` says `"workers_dev": true` ([Docs](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/); Source, `subdomainDeploy`, `deploy.ts` line 1078).
- When the key is omitted, it defaults to `true` only with no routes ([Docs](https://developers.cloudflare.com/workers/wrangler/configuration/); Source, `getSubdomainValues`, line 936). This repository sets it, so `--domain` alone would leave `workers.dev` on.
- CI can patch its checkout before deploying. `experimental_patchConfig` is exported by the `wrangler` package and keeps the comments (tried on a copy of `wrangler.jsonc`; it reformats the file, and the name says it may change):

  ```js
  import { experimental_patchConfig } from 'wrangler';
  experimental_patchConfig('wrangler.jsonc', { workers_dev: false }, false);
  ```

  A generated copy passed with `--config` also works, but it has to sit in the repository root, because `main` and `assets.directory` are relative to the config file (**Inferred**).
- `workers_dev` is production's address only. Disabling it does not disable Preview URLs ([Docs](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)), which `preview_urls` controls.

## API token permissions

- Changing Routes or Custom Domains needs Editor on the Worker plus **Zone > Workers Routes > Write** for each affected zone ([Workers roles](https://developers.cloudflare.com/workers/authorization/workers/#routes-and-custom-domains)). **Docs**.
- The [Edit Cloudflare Workers template](https://developers.cloudflare.com/fundamentals/api/reference/template/) includes **Workers Routes Write** (zone) and **Workers Scripts Write** (account). **Docs**. So nothing has to be added, provided the token's Zone Resources include the domain's zone, as `docs/self-hosting.md` already asks ("all zones from that same account").
- The narrower token that `docs/self-hosting.md` mentions lacks Workers Routes Write and would need it. **Inferred**.
- The API reference for the attach call lists only Worker permissions (Workers Scripts Write among them). No DNS or certificate permission is documented. That neither is needed is **Inferred**.

## Previews on a custom domain

The maintainer now has `battle.partialinfinity.com` for production (renamed by hand) and `preview.battle.partialinfinity.com` for Previews. Their settings were not inspected. Whether Previews on a custom domain are in scope is undecided; the map currently lists them as out of scope.

### How the hostname is formed

[Previews](https://developers.cloudflare.com/workers/previews/) and [Previews: custom domains](https://developers.cloudflare.com/workers/previews/custom-domains/), **Docs**:

| URL | Form, for this repository's `--name "pr-<n>"` |
| --- | --- |
| Preview URL (latest) | `pr-<n>.preview.battle.partialinfinity.com` |
| Deployment URL (one upload) | `<deployment-id>-pr-<n>.preview.battle.partialinfinity.com` |
| On `workers.dev` | `pr-<n>-dnd-battle-tracker.<subdomain>.workers.dev` |

The custom domain form has no Worker name in it.

### The per-domain setting

Each custom domain has two switches: `enabled` (serves production on the hostname itself, default `true`) and `previews_enabled` (serves Previews on its subdomains, default `false`). At least one is on ([schema](https://github.com/cloudflare/api-schemas/blob/main/openapi.json)). The dashboard calls this **Enable for**: *Preview* or *Production and Preview*. **Docs**.

So the two domains should be set as below (**Inferred**, from what each is for):

| Domain | `enabled` | `previews_enabled` |
| --- | --- | --- |
| `battle.partialinfinity.com` | `true` | `false` |
| `preview.battle.partialinfinity.com` | `false` | `true` |

If `preview.battle` also has Production on, it is a second address for the production app. If `battle` has Previews on, it takes a `*.battle.partialinfinity.com` wildcard, which overlaps `preview.battle`. The docs advise a dedicated hostname to avoid wildcard conflicts.

### DNS and certificates

- Cloudflare creates a wildcard DNS record and certificate itself, `*.preview.battle.partialinfinity.com`. Issuance can take time after the first Preview. **Docs**.
- Universal SSL does not cover a name this deep. The preview docs say that for deeper hostnames "you may need" Advanced Certificate Manager with Total TLS or another certificate, while the [Custom Domains page](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/#certificates) says a domain's generated certificate needs no such subscription, speaking of the exact hostname. **Unverified** for the wildcard: open one Preview on the domain and check the certificate.
- The workflow has no DNS or certificate step of its own. **Inferred**.

### Can `wrangler deploy` change the dashboard's settings?

- **The domain settings: no, as long as the config and flags name no custom domain.** No domain endpoint is then called. **Source**.
- If a domain is listed, Wrangler sends `enabled` and `previews_enabled` only when the config sets them (lines 257 to 280). What the server does with them omitted is **unverified**; assume it may reset them to the defaults, which would take Previews off the domain. `--domain` cannot set either.
- **The `workers.dev` switches: yes.** Each deploy writes `workers_dev` and `preview_urls` from the config, and both are explicitly `true` here. **Source**, [Docs](https://developers.cloudflare.com/workers/previews/custom-domains/#enable-workersdev-preview-urls).
- `wrangler preview` calls no domain endpoint. **Source**.

### With `workers.dev` on or off

All combinations are possible ([Docs](https://developers.cloudflare.com/workers/previews/custom-domains/): "Preview URLs can use a custom domain, `workers.dev`, or both"):

| `preview_urls` | Domain's `previews_enabled` | A Preview is at |
| --- | --- | --- |
| `true` | `false` | `workers.dev` only (today's behaviour) |
| `true` | `true` | both |
| `false` | `true` | the custom domain only |
| `false` | `false` | no URL |

`workers_dev`, production's address, is independent of all four. `preview_urls` takes effect on a `wrangler deploy`, not on a `wrangler preview`, so a change to a variable behind it reaches open PRs only after the next production deploy (**Inferred** from where Wrangler writes it).

### What would change if this comes into scope

- `checks.yml` builds the preview address from `workers.dev` for the environment URL, the PR comment and the smoke test. `wrangler preview --json` returns the addresses in `.preview.urls` ([Docs](https://developers.cloudflare.com/workers/previews/examples/)). With both hosts on there are several, so pick by hostname rather than taking the first (**Inferred**).
- `wrangler.jsonc` needs no route: a domain managed in the dashboard is configured there (**Docs**: "Configure Previews in the same system that manages your custom domain").
- To have the workflow create a preview domain, the attach step above would send `enabled: false, previews_enabled: true`. An existing domain with other settings is left alone, so the step can only warn or fail.
- Preview URLs are public, and custom domain ones do not get the `X-Robots-Tag: noindex` header that `workers.dev` ones do ([Docs](https://developers.cloudflare.com/workers/previews/custom-domains/#protect-preview-content)).
- Zone rules (WAF, bot protection) set for the zone may apply to the preview hostnames and affect the smoke test. **Inferred**.
- A Preview would run a PR's code on a subdomain of production's hostname. Origins stay separate, but the two are the same site, so a cookie set for `battle.partialinfinity.com` and its subdomains would be shared, unlike on `workers.dev`. **Inferred**.

## Unverified

- What the server does with `override_scope: true`, with `override_existing_dns_record: true` for each record type, and with `enabled` and `previews_enabled` omitted.
- That the public `PUT` rejects a hostname with an A or AAAA record. The "fail the deploy" rule depends on this most. Test it on a spare hostname before building on it.
- What the public `PUT` does for a hostname already on the same Worker (the proposal skips it).
- Whether the `PUT` works before the Worker exists.
- That the template token is enough in practice: no call was made.
- The settings of `battle.partialinfinity.com` and `preview.battle.partialinfinity.com`.
- That the wildcard certificate is issued on this zone's plan, and how long certificates take.
