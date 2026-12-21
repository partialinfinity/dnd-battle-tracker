# Self-hosting

For anyone who wants to run their own copy of the Battle Tracker on Cloudflare, from a fork of this repository. Back to the [README](../README.md).

The guide and the app are offered free and as-is, under the [MIT license](../LICENSE). Self-hosted deployments aren't supported: no help with a particular deployment is promised. The steps come from Cloudflare's and GitHub's documentation and from this repository's own deployment, but they haven't been run from a brand-new account. If a step doesn't match what you see, [open an issue](../../../issues/new) so the guide can be fixed.

Deploying needs nothing installed or run on your computer: everything happens on GitHub and Cloudflare. To run the app locally, see [Contributing](../CONTRIBUTING.md).

## What you get

- Your Hosted app at `https://dnd-battle-tracker.<subdomain>.workers.dev`, deployed on every merge to `main`.
- A GitHub release in your fork on every merge to `main`, with the Offline Download attached.
- A preview for each pull request from a branch in your fork, at `https://pr-<number>-dnd-battle-tracker.<subdomain>.workers.dev`.

How the pipeline works is in [How it ships](architecture.md#how-it-ships).

The Hosted app sends its security headers from `public/_headers`. Its Content Security Policy lets the app connect to its own host and to dnd5eapi only: a change that adds another host must add it to `connect-src` there.

## Phase 1: Fork

Fork this repository on GitHub (**Fork** at the top of its page). You can rename your fork: the Worker is always called `dnd-battle-tracker`, whatever the repository's name.

## Phase 2: Cloudflare

1. Create a Cloudflare account at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up). The Workers Free plan is enough.
2. Register your `workers.dev` subdomain by hand: open **Workers & Pages**, and choose a subdomain when asked (or under **Your subdomain**). Write it down: it's the `<subdomain>` in your addresses. Do this before the first deploy, because Wrangler can only register a subdomain by asking, and CI can't answer.
3. Copy your **Account ID**, shown on the **Workers & Pages** overview and on your account's home page.
4. Make an API token: **My Profile → API Tokens → Create Token**, then use the **Edit Cloudflare Workers** template. Under **Account Resources**, include only the account from step 1, and under **Zone Resources**, choose all zones from that same account. Create the token and copy it: Cloudflare shows it once.

The **Edit Cloudflare Workers** template is the supported path. A token with only Workers Scripts Write, Account Settings Read, User Details Read and User Memberships Read should work too, but hasn't been tested.

## Phase 3: GitHub

1. Turn on Actions in your fork: open its **Actions** tab and confirm that you want to run the workflows. Forks start with Actions off.
2. Add the token as a secret: **Settings → Secrets and variables → Actions → Secrets → New repository secret**, named `CLOUDFLARE_API_TOKEN`.
3. Add two variables on the **Variables** tab of the same page (**New repository variable**):
   - `CLOUDFLARE_ACCOUNT_ID`: the Account ID from Phase 2.
   - `CLOUDFLARE_WORKERS_SUBDOMAIN`: only the subdomain, such as `my-table`, not `my-table.workers.dev`.
4. Optionally, add a `MAINTAINER_NAME` variable: the name your Hosted app's About panel gives as its maintainer. Without it, the About panel names your GitHub account.
5. Create the `production` environment before the first deploy: **Settings → Environments → New environment**, named `production`. Under **Deployment branches and tags**, choose **Selected branches and tags** and add `main`. Created now, it is never unprotected, even for a moment. The `preview` environment needs nothing: the first preview creates it.

You can set the secret and the variables with the GitHub CLI instead, from a clone of your fork:

```sh
gh secret set CLOUDFLARE_API_TOKEN
gh variable set CLOUDFLARE_ACCOUNT_ID --body "<account id>"
gh variable set CLOUDFLARE_WORKERS_SUBDOMAIN --body "<subdomain>"
gh variable set MAINTAINER_NAME --body "<your name>"
```

## Phase 4: First deploy

Deploy runs on every push to `main`, so your first deploy is a small edit to your fork's README. Its badges and its **Open the Battle Tracker** link point at this repository and its Hosted app. In your fork:

1. Edit `README.md` on `main` (the pencil on its page).
2. In the badge lines at the top, replace `partialinfinity/dnd-battle-tracker` with your fork's `<owner>/<repository>`.
3. In the **Open the Battle Tracker** link, replace `partial` in `dnd-battle-tracker.partial.workers.dev` with your subdomain.
4. Commit to `main`.

That push starts Deploy. Watch it in the **Actions** tab. When it finishes, open your Hosted app at `https://dnd-battle-tracker.<subdomain>.workers.dev`, and find the release under **Releases**.

To see a preview, open a pull request from a branch in your fork. Its address is posted on the pull request.

If a run fails, fix the setting it names, then open the run and use **Re-run failed jobs**. A re-run reads the secret and variables again, so it needs no new commit.

## Optional

- Turn on Dependabot, which is off in a fork, under **Settings → Advanced Security**.
- `CLAUDE.md` and `docs/agents/` are the upstream maintainer's instructions for AI coding agents. Edit or delete them as you like.

## Staying up to date

Use **Sync fork** on your fork's page to bring in changes from this repository. It pushes to your `main`, so the checks, Deploy and the release run straight away.

Screenshots remade here still pass in your fork: both are made on Linux in CI, and the About panel's maintainer text is pinned in the screenshot. The likely conflict is the README lines you edited in Phase 4: keep yours. Saved Battles carry over, because the app upgrades old saves as they load.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| A run fails at **Check the Cloudflare variables**, saying a variable is missing | Set it (Phase 3), then **Re-run failed jobs**. |
| Wrangler can't publish to `workers.dev`, or asks you to register a subdomain | Register it in the dashboard (Phase 2, step 2), then re-run. |
| An authentication error (code 10000) | The token is wrong, or it's scoped to another account. Make a new one (Phase 2, step 4). |
| The smoke test opens the wrong address | `CLOUDFLARE_WORKERS_SUBDOMAIN` should hold only the subdomain, with no `.workers.dev`. |
| A pull request gets no preview | It came from another fork or from Dependabot. That's expected: those never get the token. |
| Error 1027 | The Free plan's daily request limit is used up. It resets each day. |

## Not supported

- A custom domain: the workflows build `workers.dev` addresses.
- Renaming the Worker: the name `dnd-battle-tracker` is in `wrangler.jsonc` and in the workflows.

## Costs and limits

The Workers Free plan allows 100,000 requests a day. The sharing relay's Durable Objects have a free allowance of their own: 100,000 requests and 13,000 GB-s a day, and 5 GB stored. Cloudflare's [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) has the current figures.

The relay limits how often an address can connect, counting an IPv6 address by its /64. It allows about 10 connects in 10 seconds to one Battle, and about 20 a minute across all Battles. The Dungeon Master's connects are counted apart from Players'. Both limits are in `wrangler.jsonc` (`ratelimits`). Under `wrangler dev`, connects from loopback skip the limit across Battles, since every local browser shares that address; on Cloudflare no connect arrives from loopback.

A refused connect is turned away before it reaches a Durable Object, so it doesn't count against the Durable Object allowance. The limits are approximate, and each Cloudflare location counts on its own. How they behave on the Free plan hasn't been confirmed.

### How far Sharing scales

On the Free plan, every connect to the relay counts toward the account's 100,000 Worker requests a day, and so do the ones the relay turns away. PR previews count too. Once the day's allowance is used, Sharing pauses for every Battle until 00:00 UTC. The app still loads, and each Battle keeps running on the Dungeon Master's device. The relay limits how often each address connects, but that doesn't raise the daily ceiling: at 20 a minute, one address can make about 28,800 connects a day.

To go past it, move to Workers Paid. It has no daily ceiling and includes 10 million requests a month, then bills each request past that, with no spending cap ([Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)). Or put the app on a custom domain with a WAF rate limiting rule, which turns away requests from a busy address before they count. The workflows support neither. [ADR 0011](adr/0011-sharing-scales-to-the-free-plans-daily-allowance.md) says why the Hosted app stays on the Free plan.

From December 1, 2026, stored traces may count toward your account's usage. To turn them off, set `traces.enabled` to `false` under `observability` in `wrangler.jsonc`.
