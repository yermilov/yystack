# yystack — repository guide

Guidance for agents (and humans) working in this marketplace repo. `AGENTS.md` is a
symlink to this file, so Claude Code, Codex, and other agents all read the same guide.

## Commands

Run from the repo root (Bun required — the `install-bun` skill sets it up):

```bash
# before every commit — all four only read, and exit non-zero on a defect
bun run plugins/meta/skills/plugin-dev/scripts/check-manifests.ts . --base origin/main
bun run plugins/meta/skills/skill-authoring/scripts/audit-frontmatter.ts .
bun run plugins/meta/skills/skill-authoring/scripts/audit-markers.ts .
bun run plugins/meta/skills/agents-md-author/scripts/audit-agents-md.ts .
```

`check-manifests --base origin/main` is the version-bump check: `git fetch` first, and run it
**before you push** — a stale `origin/main` misses a bump someone else already shipped, and once
`origin/main` holds your commit it compares the change with itself and passes. What it checks
(plugin versions in both manifests, the Claude marketplace's `metadata.version`) is spelled out in the
`plugin-dev` skill.

## This repo is the canonical source of the `meta` plugin

`clone-marketplace` fetches `plugins/meta/` **from here, from GitHub, at the latest version** — that is
what other marketplaces bootstrap and update from. So an edit under `plugins/meta/**` is an edit to
everyone's copy: bump the version in both manifests, and keep the content host-agnostic. A push to
`main` is a release: run the commands above first.

## Support both hosts (Claude Code + Codex)

**Default every skill, plugin, and hook to work on BOTH Claude Code and Codex** — because users
install this marketplace on either host, and a single-host skill silently breaks for the other half.
Single-host is the exception you must justify. Write skill bodies host-agnostic (name capabilities,
not one host's tools), ship both manifests (`.claude-plugin` + `.codex-plugin`), and prefer one
artifact both hosts accept (e.g. a SessionStart hook whose script emits the cross-host
`{"hookSpecificOutput":{…}}` JSON — Codex requires it and Claude Code accepts it). Only when a step is
genuinely impossible on a host, gate just that step and keep the rest portable. Full guidance lives in
the `skill-authoring` skill (§9 Portability) and `plugin-dev`.

## Keep skills generic — no personal data

This is a **public** marketplace: every skill must be generic and reusable by anyone. **Never bake in
the author's personal or private specifics** — real ISP / vendor / hardware model names tied to one
person's setup, home or network layout, account or address details, measurements taken at one
location, names, or any identifying data. Teach the *method* with generic, illustrative examples
instead ("a gigabit plan behind a Wi-Fi 5 router", not a named product someone owns). If a skill grew
out of a concrete personal case, **strip it down to the reusable pattern before publishing** — keep
the lesson, drop the identifying particulars. Personal context belongs in your own private notes, not
in a shipped skill.

## Scripts: Bun + TypeScript

Write **every executable this repo ships** — hook scripts, skill `scripts/`, and repo tooling — in
**Bun + TypeScript** (`.ts` run with `bun`), not shell, because one runtime and a typed language keep
the scripts consistent, testable, and safe to refactor. Take config via flags/args and read secrets from
the environment, never hard-code them: the repo is public.

The one exception is a **hook's entry script**: a thin POSIX-shell wrapper that `exec`s the real
`<name>.ts` when `command -v bun` finds Bun, so it can run before Bun exists. When Bun is missing it
must never error, exit non-zero or block the session — it either stays a clean no-op or emits **one**
non-error cross-host `{"hookSpecificOutput":{…}}` line pointing at the `install-bun` skill.

## Review every commit against the meta plugin

Before **each commit** to this repo, review the full change set against the instructions in the
`meta` plugin (`plugins/meta/skills/`):

- **plugin-dev** — repo layout, dual-manifest packaging, version-bump discipline, README maintenance
  (root Plugins table + per-plugin READMEs), and its **pre-ship checklist**; run the checklist over
  the diff before committing.
- **skill-authoring** — any added or edited `SKILL.md` must follow it. A skill's deeper material
  lives in its **own** `references/` `scripts/` `assets/`, never in a file outside the marketplace;
  naming a *sibling skill* is the encouraged way to compose them, not an external reference.
- **marketplace-health** — after publishing, use it to verify the installed marketplace actually
  picked the change up.

If a change contradicts those skills, fix the change or — when the convention itself is wrong —
update the skill in the same commit so the instructions and the repo never drift apart.
