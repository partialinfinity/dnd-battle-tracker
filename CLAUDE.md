## Commits

Every commit lands through a pull request on the fork `partialinfinity/dnd-battle-tracker`. Never commit on, or push to, `main` directly: branch off `origin/main`, push the branch, and open a PR. The exception is throwaway `research/<name>` branches from wayfinder, which are pushed but never PR'd or merged.

### Stacked PRs

Split work that needs several PRs into a stack with [gh stack](https://github.com/github/gh-stack) (`gh extension install github/gh-stack`). `gh stack --help` and the `gh-stack` skill list the commands. Here, a stack works like this:

- To change a lower layer, `gh stack checkout <branch>`, commit there, then `gh stack rebase --upstack` and `gh stack push`.
- To merge, `gh stack merge <top PR number> --yes --squash`. It squash-merges every layer up to that PR, bottom first, and rebases each layer onto `main` as it goes. `gh pr merge` on a single layer leaves the layers above it carrying commits that `main` now holds squashed.
- If a layer merged some other way, `gh stack sync` moves the rest onto `main`.

PRs are squash-merged, so once a PR merges, a branch stacked on it by hand, outside gh stack, still carries the original commits and conflicts with `main`. Move the stacked branch onto `main`, leaving those commits behind, then force-push it:

```
git fetch origin
git rebase --onto origin/main <old-base> <branch>
git push --force-with-lease origin <branch>
```

`<old-base>` is the merged PR's last commit: `gh pr view <number> -R partialinfinity/dnd-battle-tracker --json headRefOid --jq .headRefOid`.

## Docs

A PR that changes what the README or one of its linked docs (`CONTRIBUTING.md`, `docs/architecture.md`, `docs/self-hosting.md`) describes updates that doc in the same PR. The PR body has one line saying which docs changed, or why none needed to. `GLOSSARY.md`, the ADRs and `SECURITY.md` keep their own practice and aren't covered.

| Change | Update |
| --- | --- |
| A feature a Dungeon Master or Player can see is added, changed or removed | Showcase copy, its scene in `test/readme-scenes.spec.ts`, or the "And also…" list |
| Sharing, Control, intents, the relay, or storage | `docs/architecture.md` diagrams and text, plus README "How it works" |
| Workflows, `wrangler.jsonc`, Cloudflare bindings, secrets or vars | `docs/self-hosting.md`, plus "How it ships" in `docs/architecture.md` |
| npm scripts, Node version, test or dev setup | `CONTRIBUTING.md`, plus README "Get started" if it's affected |

A new feature a Dungeon Master or Player can see goes somewhere in the README: one of the four showcase features, the hero, or at least the "And also…" list. A diagram keeps to the rules in [Drawing a diagram](docs/architecture.md#drawing-a-diagram).

## Done

Work is done when `npm run check` passes. For a change to the UI, also run `npm run build && npm run build:offline && npm run test:e2e`: off Linux it skips the screenshot comparisons but still runs the accessibility (axe) scans and the behaviour specs.

A UI change fails the screenshot comparison, the README's images included. Remake them without being asked, before calling the PR done, with `npm run screenshots:update` (CONTRIBUTING.md, "Screenshots"). Look at the changed states first: after a build, `SAVE_SCREENSHOTS=<folder outside the repo>` saves them as PNGs (same section).

## Shell

The shell is PowerShell, and it runs commands. Change code and docs with the Edit or Write tool. A script that edits files fails quietly: a `.Replace()` whose text isn't found changes nothing, `[IO.File]::WriteAllLines` writes CRLF line endings, and inside a double-quoted string a backtick escapes the next character (`` `n `` is a newline, `` `$ `` a literal `$`), mangling template literals. Where a shell command must carry code, put it in a single-quoted here-string (`@'...'@`, closing `'@` at column 0).

Never edit an issue or PR body by passing it through a PowerShell variable. `$x = gh issue view … --jq .body` captures an array of lines. `-replace` runs on each line on its own, so a pattern that spans lines never matches, and `Set-Content -NoNewline` joins the lines with nothing between them, squashing the body onto one line. Instead, write the whole new body to a file with the Write tool (or change it with the Edit tool) and pass it with `--body-file`. Afterwards, make sure the published body isn't squashed onto one line: `gh pr view <n> -R partialinfinity/dnd-battle-tracker --json body --jq .body | Measure-Object -Line` counts its non-blank lines, so a body of several paragraphs gives more than 1.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on the fork `partialinfinity/dnd-battle-tracker` (not upstream). See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
