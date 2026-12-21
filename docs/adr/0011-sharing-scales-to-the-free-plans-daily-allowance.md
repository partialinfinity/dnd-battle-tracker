# Sharing scales to the Free plan's daily allowance

The Hosted app runs on Cloudflare's Workers Free plan, on `workers.dev`, and stays there. Every connect to the relay counts toward the account's 100,000 Worker requests a day, and so does a connect the relay turns away. PR previews run on the same account, so they share the allowance. Once the day's allowance is used, Sharing pauses for every Battle until 00:00 UTC. The app still loads, since static assets don't count, and each Battle keeps running on the Dungeon Master's device. Players see the Battle as it last was until Sharing comes back.

The relay keeps its limit on how often each address connects (`ratelimits` in `wrangler.jsonc`). It slows how fast the allowance is used, but doesn't raise it.

ADR 0001 is left as it is: it says nothing about the allowance.

## Considered Options

- **A custom domain with a WAF rate limiting rule:** not taken. The rule turns a busy address away before its requests reach the Worker, so they don't count. But the Free plan has one such rule, counted per address, so it raises how many addresses it takes to use up the allowance without removing the ceiling. The workflows would need a custom domain, which every self-hoster would then need too.
- **Workers Paid:** not taken. It has no daily ceiling, and bills each request past what's included, with no spending cap.
- **Turnstile in front of the connect:** not taken. Each request still reaches the Worker, so it still counts.
- **A separate Cloudflare account for previews:** not taken. Production can still be reached directly, so it would only keep previews from using the allowance, and every self-hoster would need a second account.

## Consequences

- On a busy day, Sharing can pause for everyone until 00:00 UTC. Nothing is lost: each Battle carries on, on its Dungeon Master's device.
- `docs/self-hosting.md` says how far Sharing scales, and what a self-hoster can do to go further.
- This is looked at again if Workers Paid gets a spending cap, if WAF rules come to `workers.dev`, or if real use comes close to the allowance.
