## Commits

Every commit lands through a pull request on the fork `partialinfinity/dnd-battle-tracker`. Never commit on, or push to, `main` directly: branch off `origin/main`, push the branch, and open a PR. The exception is throwaway `research/<name>` branches from wayfinder, which are pushed but never PR'd or merged.

## Shell

The shell is PowerShell. Inside a double-quoted PowerShell string a backtick escapes the next character (`` `n `` is a newline, `` `t `` a tab, `` `$ `` a literal `$`), so text containing JavaScript or TypeScript template literals is silently mangled. To write or replace code that has backticks or `${...}`, use the Edit or Write tool, or a single-quoted here-string (`@'...'@`, closing `'@` at column 0), never a double-quoted string.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on the fork `partialinfinity/dnd-battle-tracker` (not upstream). See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
