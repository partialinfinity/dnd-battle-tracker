## Commits

Every commit lands through a pull request on the fork `partialinfinity/dnd-battle-tracker`. Never commit on, or push to, `main` directly: branch off `origin/main`, push the branch, and open a PR. The exception is throwaway `research/<name>` branches from wayfinder, which are pushed but never PR'd or merged.

PRs are squash-merged, so once a PR merges, a branch stacked on it still carries the original commits and conflicts with `main`. Move the stacked branch onto `main`, leaving those commits behind, then force-push it:

```
git fetch origin
git rebase --onto origin/main <old-base> <branch>
git push --force-with-lease origin <branch>
```

`<old-base>` is the merged PR's last commit: `gh pr view <number> -R partialinfinity/dnd-battle-tracker --json headRefOid --jq .headRefOid`.

## Shell

The shell is PowerShell. Inside a double-quoted PowerShell string a backtick escapes the next character (`` `n `` is a newline, `` `t `` a tab, `` `$ `` a literal `$`), so text containing JavaScript or TypeScript template literals is silently mangled. To write or replace code that has backticks or `${...}`, use the Edit or Write tool, or a single-quoted here-string (`@'...'@`, closing `'@` at column 0), never a double-quoted string.

Never edit an issue or PR body by passing it through a PowerShell variable. `$x = gh issue view … --jq .body` captures an array of lines. `-replace` runs on each line on its own, so a pattern that spans lines never matches, and `Set-Content -NoNewline` joins the lines with nothing between them, squashing the body onto one line. Instead, write the whole new body to a file with the Write tool (or change it with the Edit tool) and pass it with `--body-file`. Afterwards, check the line count of the published body.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on the fork `partialinfinity/dnd-battle-tracker` (not upstream). See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
