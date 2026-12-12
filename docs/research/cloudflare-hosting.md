# Hosting on Cloudflare: Workers static assets vs Pages

Research for issue #4 (map #2). All sources were read on 2026-12-11. The date after each link is the page's own `dateModified`.

## Question

What is Cloudflare's current recommended way to host a static SPA with a preview deploy per PR: Workers with static assets, or Pages? The answer covers per-PR previews from GitHub Actions, `workers.dev` / `pages.dev`, adding a custom domain later, putting a Durable Object in the same project, SPA fallback routing, free-plan limits and API token permissions.

## Recommendation (for the map to decide)

**Use one Worker with static assets, and make per-PR previews with `wrangler preview` (Workers Previews) from GitHub Actions.**

Reasons:

- Cloudflare now points new static sites at Workers, not Pages.
- Previews are Cloudflare's recommended per-branch/PR workflow. Each one gets a stable URL, and it can be deleted when the PR closes.
- A Durable Object for battle sharing can live in the same Worker, and each Preview gets its own isolated DO namespace. Pages can't define a DO at all.
- Static asset requests are free and unlimited.

The main risk: Previews are new (they need Wrangler 4.135+ / wrangler-action with 4.136.3+). Pin the Wrangler version.

## 1. Cloudflare's current recommendation

- The Pages docs landing page says: "For new static sites and full-stack applications, start with Cloudflare Workers." It links a Pages-to-Workers migration guide. ([Pages overview](https://developers.cloudflare.com/pages/), 2026-11-28)
- The migration guide's compatibility matrix ([Migrate from Pages](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/), 2026-11-30):
  - Preview URLs: Workers yes, Pages yes.
  - Custom domains: yes on both. Custom domains *outside* Cloudflare zones: Workers no, Pages yes.
  - Durable Objects: Workers yes. Pages is partial, because it needs a separate Worker.
  - Branch deploy controls: Workers partial, Pages yes. Workers Builds preview builds "do not have the same level of configurability as Pages".
  - SPA routing: Pages detected it automatically. On Workers it "is explicit and must be set up manually".

## 2. Per-PR previews and getting the URL from GitHub Actions

### Workers: three mechanisms, and Previews is the recommended one

| Mechanism | Command | What it is | Fit |
|---|---|---|---|
| **Previews** | `wrangler preview --name pr-<n>` | A full per-branch/PR environment under the same Worker, with its own `previews` config block | **Recommended**: "Previews are the recommended way to test changes before production." |
| Version URLs, aliased | `wrangler versions upload --preview-alias <alias>` | One uploaded version running against **production** bindings | Cloudflare says aliased Version URLs "should move to Previews" |
| Wrangler environments | `wrangler deploy --env staging` | A separately named Worker | For persistent environments. The map rules out staging |

Sources: [Compare workflows](https://developers.cloudflare.com/workers/previews/compare-workflows/) (2026-11-19), [Version URLs](https://developers.cloudflare.com/workers/configuration/previews/) (2026-11-19).

Previews in detail ([Previews](https://developers.cloudflare.com/workers/previews/) 2026-11-30, [Get started](https://developers.cloudflare.com/workers/previews/get-started/) 2026-11-21):

- **URLs.** Each Preview has two:
  - a Preview URL `<preview-name>-<worker-name>.<subdomain>.workers.dev`, which always serves the latest deploy;
  - a Deployment URL `<deployment-id>-<worker-name>.<subdomain>.workers.dev`, pinned to one deploy.
  - With a custom domain they become `<preview-name>.app.example.com` and `<deployment-id>-<preview-name>.app.example.com`.
- **Naming.** The name defaults to the current git branch. `--name` overrides it.
- **Cleanup.** Run `wrangler preview delete --name <name>`. When a limit is reached, Cloudflare evicts the least recently deployed Preview automatically.
- **Requirements.** Wrangler 4.135.0+, installed as a project dependency. A `previews` block in the wrangler config, which may be empty.
- **Access.** Preview URLs are public by default. Cloudflare Access can put them behind a sign-in.
- **Version URLs and Durable Objects.** "Version URLs are not generated for Workers that implement a Durable Object." So `--preview-alias` can't work once a DO is in the Worker. Previews can.

Cloudflare's official GitHub Actions example ([Previews examples](https://developers.cloudflare.com/workers/previews/examples/), 2026-11-30):

- **Trigger:** `pull_request` with types `opened, synchronize, reopened, closed`.
- **Preview job** (`if: github.event.action != 'closed'`): runs `npx wrangler preview --name "pr-${{ github.event.pull_request.number }}" --json`.
- **PR comment:** posts the URL with `gh pr comment <n> --body "Preview: <url>"`. Adding `--edit-last --create-if-none` keeps a single comment updated.
- **Cleanup job** (`if: github.event.action == 'closed'`): runs `npx wrangler preview delete --name "pr-<n>" --skip-confirmation`.
- **Permissions:** `contents: read`, `pull-requests: write`.
- **Secrets:** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. `GITHUB_TOKEN` is passed as `GH_TOKEN`.
- **Forks:** repository secrets aren't available to forked PRs. Guard the job with `github.event.pull_request.head.repo.full_name == github.repository`.

[cloudflare/wrangler-action](https://github.com/cloudflare/wrangler-action) (README, read 2026-12-11):

- Use `@v4`, which defaults to Wrangler v4.
- `command: preview --name pr-${{ github.event.pull_request.number }}` with `wranglerVersion: "4.136.3"` (the minimum for Previews) and `gitHubToken`. This creates a GitHub Deployment and a job summary.
- Outputs: `preview-url`, `preview-deployment-url`, `preview-name`, `preview-id`, `preview-deployment-id`. `deployment-url` is set to the stable `preview-url`.
- A later step can read `steps.<id>.outputs.preview-url` for the PR comment.
- Needs `deployments: write`, plus `pull-requests: write` if you post a comment.
- Production on merge to `master` is the plain `command: deploy`.

The alternative is Workers Builds, Cloudflare's own git integration ([GitHub integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/), 2026-11-10):

- It posts a PR comment with build status and GitHub check runs.
- Preview URLs appear only for builds that run `wrangler preview`.
- New Workers use Previews by default.

It needs no secrets in GitHub. But the version-bump release (GitHub release plus offline zip) has to live in Actions anyway, so keeping all of CI in Actions is simpler.

### Pages, for comparison

From [Preview deployments](https://developers.cloudflare.com/pages/configuration/preview-deployments/) (2026-11-30):

- Every deploy gets `<hash>.<project>.pages.dev`.
- Each branch gets the alias `<branch>.<project>.pages.dev`. The alias is lowercased, and non-alphanumerics become `-`.
- Previews older than 30 days are deleted unless they are among the 100 most recent ([Pages limits](https://developers.cloudflare.com/pages/platform/limits/), 2026-11-28).

From GitHub Actions ([Direct Upload with CI](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/), 2026-11-30, and the wrangler-action README):

- Deploy with `wrangler pages deploy dist --project-name=<p>`. The branch comes from the current git branch, and `branch` overrides it.
- wrangler-action outputs `deployment-url` and `pages-deployment-alias-url`.

## 3. workers.dev / pages.dev

From [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) (2026-11-06):

- **Format.** `<worker-name>.<account-subdomain>.workers.dev`. The route is assigned automatically, and `workers_dev = false` turns it off.
- **Turning it off and previews.** The page says turning it off doesn't affect Version, Preview or Deployment URLs. The Version URLs page instead says Version URLs follow `workers_dev` by default unless `preview_urls` is set. Set both explicitly.
- **Production.** Cloudflare recommends running production on a route or custom domain, not `workers.dev`, which is "meant for personal or hobby projects".
- **Bots.** Browser Integrity Check can't be turned off on `workers.dev`. Bot-like default User-Agents get error 1010. This doesn't matter for browsers.

On Pages, production is `<project>.pages.dev`.

## 4. Adding a custom domain later

On Workers ([Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), 2026-11-12):

- **Requirement:** an active Cloudflare zone, meaning the domain's DNS is on Cloudflare. You can't use "a zone you do not own" or a hostname with an existing CNAME.
- **Setup:** add `routes = [{ pattern = "app.example.com", custom_domain = true }]` and deploy, or use the dashboard (Settings > Domains & Routes > Add > Custom Domain).
- **DNS and certificate:** both are created automatically.
- **Previews:** they also get `<preview-name>.app.example.com` hostnames. Production custom domains never route to Previews.

On Pages, a custom domain outside Cloudflare DNS works through a CNAME (matrix above). That is the only point where Pages is more flexible. It matters only if the future domain's DNS stays off Cloudflare.

## 5. A Durable Object in the same project

- **Workers.** The DO class is exported from the same Worker that serves the assets (matrix: Workers yes).
  - In Previews, each Preview automatically gets its own DO namespace and storage when the class is defined in the same Worker without `script_name`. Its state is deleted with the Preview.
  - Use `ctx.exports`, or declare the binding in the `previews` block. Otherwise the Preview can return error 1101.
  - Source: [Previews limitations](https://developers.cloudflare.com/workers/previews/limitations/), 2026-11-30.
- **Pages.** "You cannot create and deploy a Durable Object within a Pages project." You must deploy a separate Worker and bind it ([Pages bindings](https://developers.cloudflare.com/pages/functions/bindings/), 2026-11-30). That means two deploy targets, and Pages previews would share the one DO Worker.
- **Routing the relay.** Send its path (for example `/api/*` or `/ws/*`) to the Worker with `run_worker_first: ["/api/*"]`. See section 6.

## 6. SPA fallback routing

From [SPA routing](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/) (2026-10-12):

```jsonc
{
  "name": "dnd-battle-tracker",
  "compatibility_date": "2026-12-11",
  "main": "./worker/index.ts",            // only once there is a Durable Object / API
  "assets": {
    "directory": "./dist/",
    "not_found_handling": "single-page-application",
    "binding": "ASSETS",
    "run_worker_first": ["/api/*"]       // Wrangler 4.20.0+
  }
}
```

- **Fallback.** A request with no matching asset gets `/index.html` with status 200.
- **Navigation requests.** From compatibility date 2025-04-01 onward, navigation requests are served from assets without invoking the Worker.
- **Assets-only Worker.** The routing diagram shows that with no Worker script, requests go straight to assets. So today's SPA can start as an assets-only Worker with no `main`.
- **Pages** detects an SPA automatically when there is no `404.html`.

## 7. Free-plan limits

| | Workers Free | Pages Free |
|---|---|---|
| Static asset requests | **Free and unlimited** ([billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), 2026-11-12) | Unlimited |
| Worker invocations | 100,000/day, CPU time 10 ms/request ([limits](https://developers.cloudflare.com/workers/platform/limits/), 2026-11-25). Over the limit, `run_worker_first` routes get 429 | Functions are billed as Workers |
| Files / file size | 20,000 files per version, 25 MiB per file | 20,000 files, 25 MiB per file |
| Builds | Not applicable when building in Actions | 500/month, 1 at a time ([limits](https://developers.cloudflare.com/pages/platform/limits/)) |
| Previews | 100 Previews per Worker, 100 deployments per Preview | 100 most recent deployments kept, older than 30 days deleted |
| Custom domains | 100 per zone | 100 per project |
| Durable Objects | On Free, **SQLite-backed only**: 100,000 requests/day, 13,000 GB-s/day, 5 GB storage. A WebSocket connection counts as 1 request, and incoming messages are billed at 20:1. With hibernation there is no duration charge while idle ([DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), 2026-12-11) | Only through a separate Worker |

## 8. API token permissions

- **Workers.** Create a token from the **"Edit Cloudflare Workers"** template, scoped to the one account, and store it as `CLOUDFLARE_API_TOKEN`. Store the account ID as `CLOUDFLARE_ACCOUNT_ID` ([GitHub Actions guide](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/), 2026-10-18).
- **Previews.** The examples page says the token needs permission to edit Workers Scripts and any resources the Preview uses. A DO needs nothing extra, since it is part of the script.
- **Pages direct upload.** A custom token with Account > Cloudflare Pages > Edit.
- **GitHub side.** `pull-requests: write` for the comment, and `deployments: write` when passing `gitHubToken` to wrangler-action.

## Open points for the decision

- **Maturity of Previews.** They are recent: Wrangler 4.135+, and the docs give no GA/beta label. The fallback is `wrangler versions upload --preview-alias pr-<n>`. It works only until a DO is added to the Worker, and it uses production bindings.
- **Custom domain DNS.** On Workers, the future custom domain's DNS must be on Cloudflare.
- **Previews and the offline build.** The offline zip is unaffected, because it is a separate artifact built in the release job.
