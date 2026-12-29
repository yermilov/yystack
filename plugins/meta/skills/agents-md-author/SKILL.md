---
name: agents-md-author
description: >-
  Write, review, prune or restructure a repository's agent instructions file — AGENTS.md, CLAUDE.md,
  or a nested per-package one — so every line is something an agent could not learn from the code,
  and the file stays short, checkable and the same for every host. Use when creating or bootstrapping
  one, cleaning up an /init draft, recording a rule after an agent repeated a mistake, when the file
  grew long, stale or self-contradictory, or when Claude Code and Codex should read one file:
  «напиши AGENTS.md», «покращ CLAUDE.md», «що писати в AGENTS.md», «агент знову робить ту саму
  помилку», "review my CLAUDE.md", "my AGENTS.md is too long", "what belongs in AGENTS.md". Do not use
  for a SKILL.md (skill-authoring), a README for humans, or a host's settings, hooks and permissions
  (the host's docs).
---

# AGENTS.md author

Write or review this repository's agent instructions file so that it holds only what an agent
working here could not find out by itself: why the project exists, the exact commands, the
non-obvious places, and the few rules it keeps getting wrong. Keep it short and true, point to
deeper material instead of copying it, and move any rule a machine can check into a check. Before
you finish, every path in it must exist and every safe command in it must have run.

## When to use

- A repo has no `AGENTS.md` / `CLAUDE.md`, or only a generated draft.
- An agent made the same mistake twice and a rule should stop the third time.
- The file grew past a screen or two, contradicts a nested file, or names things that no longer exist.
- Several agent hosts work in the repo and each reads a different file.

**Not for:** a `SKILL.md` (`skill-authoring`), a README for people, or a host's settings, hooks and
permission rules (that host's docs). This skill decides *what goes in the file*; when the answer is
"a hook" or "a skill", build it with the tool that owns it.

## What the file is

It is text the host pastes into the context of every session in the repo, before the task. It
does not make the agent smarter: an overview of the code adds cost (more tokens on every run) and,
in published comparisons of such files, does not raise the rate of finished tasks, because the
agent reads the code anyway. What the file
buys is an agent that wanders less and works *the way this project works*: its commands, its
non-standard conventions, its process. So the test for every line is one question:

> **If this line were deleted, would an agent working here make a mistake it could not have avoided
> by reading the repo?** No → delete it.

What fails the test: anything visible from `ls`, `package.json`, the README or the code; generic
advice ("write clean code", "add tests"); descriptions of what the code does; history. The one
exception is the Commands section: `package.json` lists the scripts, but not which one to run when.

## The shape

Start from `assets/template.md` (copy it and fill it in; delete a section that would be empty). Its
sections, in this order, because the agent reads top-down and the order matches how often each is
needed:

1. **Vision**: 1–3 sentences on what this is, for whom, and **what it is not**. Only a person can
   write this; it is the one thing no amount of code reading recovers. If you are an agent drafting
   the file, ask the owner for it or leave a marked placeholder; never invent it.
2. **Commands**: dev, test, lint, typecheck, build, deploy, written exactly as they are typed, with
   *when* to run each ("before every commit: …"). A command the agent can copy and run beats any
   description of it, and agents run the tools a file names far more often than ones it does not.
3. **Where things go**: only the non-obvious part of the layout: what is generated (don't edit),
   where a new X belongs, which directory is off-limits. Skip what a listing shows.
4. **Principles**: the rules this project needs that a capable newcomer would get wrong (next
   section).
5. **Boundaries**: three tiers: *always* (do without asking), *ask first* (new dependency, schema
   change, anything outward), *never* (secrets, prod data, force-push).
6. **More**: pointers to the deeper material (skills, a docs folder, runbooks, where logs live and
   how to read them), one line each, saying when to open it.

## Principles

- **Every Principle comes from a real, repeated mistake**, not from imagination. The moment you
  correct an agent the second time for the same thing, write the rule as *what to do instead*.
- **Format: `<do X, not Y> — because <reason>`.** The reason is what lets the agent apply the rule
  to a case you did not foresee, and tells it how hard the rule is. A bare MUST/NEVER is brittle, and
  piling capitals on it does not make it hold better.
- **Keep about seven at most.** Past that, the file is turning into a manual; move the narrower ones out
  (below). A Principle covers something relevant to *nearly every* task in the repo; a rule for one
  kind of task is a skill.
- **Never state an architecture rule you do not check.** "Module A never imports B" describes the
  architecture someone wanted, and such rules are often false the day they are written. Back it with
  a dependency linter or leave it out.

## Where knowledge goes instead: the enforcement ladder

A rule climbs this ladder as it proves itself; the file is the second rung, not the last:

| Kind of knowledge | Home | Why |
| --- | --- | --- |
| Mechanical: formatting, import style, a forbidden call, a dependency boundary | linter / CI / pre-commit hook | A rule the agent has to remember is not a guard; a check that fails is. Once the check exists, delete the Principle or keep one line pointing at the check. |
| A procedure for one kind of task (release, migration, adding an endpoint) | a skill | Loads only when that task comes up, instead of every session. |
| Documentation that changes as the code changes | a docs folder in the repo, plus one pointer line | Pasted facts go stale silently; a pointer is re-read fresh. |
| Judgement the reviewer should apply | a review agent's prompt / checklist | Checked at the point of review, not hoped for at the point of writing. |
| Fundamental, always-relevant: the contract with the agent | **this file** | The only things worth paying for on every run. |

- **Pointers, not copies.** Never paste a version number, URL list, schema or code excerpt that can
  be found with a search; say where it lives. Copied facts are the part of these files that rots.
- **Offer the owner a closing-the-loop line; add it only if they want it.** A line such as "after
  each commit, note what went wrong and fix the skill, hook or check that should have caught it"
  keeps the ladder climbing, but it is a standing order to every agent in their repo.

## Length

- **Default to under ~200 lines** for a root file, and much less for a nested one. Every line is
  paid for on every run, and a long file is followed less well: its one important rule hides among
  fifty unimportant ones.
- Don't fight a drifting agent by growing the file. A rule that is already there and gets ignored
  late in a long session needs a fresh session or a check, not another paragraph.
- Codex caps the combined size of every instruction file from the repo root down to the working
  directory: it cuts the file that crosses the cap and reads none after it (see `references/hosts.md`). A big root
  file therefore pushes the nearest package file out on that host.

## Generated drafts

`/init` or "write an AGENTS.md for this repo" produces an overview of what the agent just read,
which is exactly what fails the test. A generated file shipped as-is costs tokens on every run and
buys little or nothing.
Use a draft only to harvest the **commands** and the non-obvious layout, then delete every line the
agent can rediscover. A draft's own overview is not a Vision and its advice is not a Principle: get
both from the owner, as when writing a new file (Workflow, below).

## One file, every host, every package

- **One canonical file, `AGENTS.md`, and a `CLAUDE.md` that imports it.** Claude Code skips
  `AGENTS.md` whenever a Claude file exists in the directory or above, and some Claude Code sessions
  read Claude files only (older versions, its `AGENTS.md` reader turned off). So by default write a
  `CLAUDE.md` whose first line is a bare `@AGENTS.md` import (an import inside backticks is not
  loaded), followed only by Claude-specific lines. A symlink `CLAUDE.md` → `AGENTS.md` also works
  when nobody clones the repo on Windows, where Git can check it out as a one-line text file.
  `AGENTS.md` alone is enough only when every Claude Code user is known to read it. Two independent
  copies drift, and each host then follows a different one. Do Claude Code sessions start inside a
  subdirectory? Then an import is not enough: see that case below. An existing full `CLAUDE.md` is
  moved into `AGENTS.md` before it is replaced by the bridge.
- **Monorepo: one file per package that has its own conventions**, next to the code. Put repo-wide
  rules at the root once and never restate them. Write a package file that *adds* to the root, never
  one that has to override it: Codex and the agents.md convention give the nearest file precedence,
  but Claude Code may follow either side of a conflict.
- **Every package `AGENTS.md` needs its own bridge**: a `CLAUDE.md` beside it (a bare `@AGENTS.md`
  import or a symlink). Under Claude Code's default settings the root `CLAUDE.md` stops it from
  reading any `AGENTS.md` directly, so without the bridge the package file is never loaded.
- **A session that starts below a bridge loses that file's rules when the bridge is an import.** Seen
  from `packages/foo`, the root's `@AGENTS.md` is outside the working directory, so Claude Code skips
  it until someone approves it; the same happens to the package's own bridge from `packages/foo/src`.
  So where sessions start in subdirectories, treat every bridge above them alike. Nobody clones on
  Windows → make each `CLAUDE.md` a symlink to the `AGENTS.md` beside it; it loads with no approval.
  Move what the old `CLAUDE.md` says into `AGENTS.md` first, and Claude-only lines into
  `.claude/rules/`, rewriting any relative `@` import among them: it resolves from the file that holds
  it. Somebody does → keep the imports, and have each Claude user approve them once in an interactive
  session; a decline is permanent, and an unattended run without an earlier approval does not get
  those rules. Either way, check what loaded from such a directory (`references/hosts.md`,
  Re-checking).
- **No contradictions between levels.** When two loaded files disagree, the model may pick either.
  When you edit one level, read every file above and below it.
- The exact loading rules, precedence, override files and size caps differ per host and change with
  host versions: read `references/hosts.md` when the setup has nested files, several hosts, or an
  override.

## Workflow

**Writing a new file:** read the README, the package manifests and the CI config first, so you know
what is already discoverable → collect the real commands and run the safe ones (below) → ask the owner for Vision
and for the mistakes agents already make (no owner to ask: a marked placeholder for Vision, and only
Principles you can trace to a mistake made more than once, say in review comments or reverts; none →
no Principles) → fill the template → add the `CLAUDE.md` bridge (above) beside the root file and
each package file, unless every Claude Code user reads `AGENTS.md` directly → run the audit (below)
→ read it once as a stranger: is every line something you would have got wrong without it?

**Verifying commands:** run a command yourself only after reading what it actually does (the
script body, not its name) and finding that its effects stay inside the working tree: typically
test, lint, typecheck, a local build. Anything that deploys, publishes, migrates, pushes, deletes
data, touches shared infrastructure or spends money is checked against its source instead, and named
in your report as unrun. Never run one of those to verify the file. If the owner wants it run,
state the exact command, its target and its effect, and get a yes immediately before running it.

**Reviewing an existing file:** run the audit → check its commands as above → apply the deletion
test line by line → Vision missing or generated: ask the owner, or leave the marked placeholder → for
every Principle, check it has a reason and is still true → decide where each
mechanical rule (a check), task procedure (a skill) and pasted fact (a pointer) should go → look for
contradictions with nested files → work the review checklist below, closing each item with what you
looked at. When you were asked only to *review*, stop here and report the proposed changes as a
list; edit only when the request asks you to change the file. When you do edit, re-run the audit
and report what you removed and where it went, so the owner can object.

**Adding a rule after a mistake:** first ask whether a check can catch it. If a tool the repo already
runs can (a lint rule, an existing CI job), add the check there instead of the rule and say so. If
the check needs a new dependency, hook or CI job, propose it, and add the Principle meanwhile; an
architecture rule stays out until its check exists (Principles, above). A rule for one kind of task
belongs in a skill: add it to the skill that owns the task, or propose one. Otherwise add one
Principle with its reason. If the list is now past about seven, name the narrowest Principle and
where it could move, and leave it in place until the owner agrees: they asked for a rule to be added,
not for another to go.

**Changes to the file are code changes**: review them like code and follow the repo's own process.
Commit only when the request or the repo's instructions say to; otherwise leave the edit in the
working tree and show the diff.

## Review checklist

1. Vision exists, says what the project is *not*, and was written or approved by a person.
2. Every line passes the deletion test; nothing restates the README, the layout or the code.
3. Every safe command was run and works as written; consequential ones (deploy, publish, migrate)
   were checked against their source and are named as unrun.
4. Every Principle comes from a repeated mistake, has a `because`, and there are about 7 or fewer.
5. Every rule a machine could check is checked (lint, CI, hook) and not merely written down.
6. Task procedures live in skills; changing docs live in a docs folder; the file points to both.
7. No pasted versions, URLs or code a search would find; pointers instead.
8. No contradiction with any nested or parent instructions file.
9. One canonical file and no second copy: in every directory with an `AGENTS.md`, the two names are
   bridged (a bare `@AGENTS.md` import, or a symlink in either direction where nobody clones on
   Windows), unless every Claude Code user is known to read `AGENTS.md` directly.
10. Root file under ~200 lines; every root-to-package chain well under the Codex byte cap; the
    audit passes.

## Audit script

`scripts/audit-agents-md.ts` finds every `AGENTS.md` / `CLAUDE.md` under a repo and reports: a
root-to-directory chain over the Codex byte cap (error), an instruction file that is a dangling or
non-file symlink (error), an `AGENTS.override.md` (it hides the `AGENTS.md` beside it on Codex), an
`@import` of a missing file or written inside backticks, length over a limit, backticked paths that
do not exist, `npm`/`pnpm`/`yarn`/`bun` scripts missing from the nearest `package.json`, rules in
capitals with no sign of a reason on the line (a spaced long dash or an opening bracket counts as
one, so read the rest yourself), and an `AGENTS.md` that Claude Code may never see: a Claude file
beside it, or above it, with no symlink or bare import in its own directory bridging to it (an import
from an ancestor is not inferred, so check for one before adding a bridge). Warnings are a shortlist
to read, not a verdict. Exit 0 clean or warnings only, 1 errors, 2 could not run.

```bash
bun run "SKILLDIR/scripts/audit-agents-md.ts" "REPO_ROOT"
```

Replace `SKILLDIR` with the directory you loaded this `SKILL.md` from and `REPO_ROOT` with the
repository's absolute path. Without Bun, make the checks listed above by hand, then work the review checklist.

## Bundled resources

- **`assets/template.md`**: the skeleton to copy when writing a new file.
- **`references/hosts.md`**: how Claude Code, Codex and other agents find, merge and cap these files,
  and how to re-check it. Read it for nested files, several hosts, overrides, or a file near the
  size cap.
- **`references/trigger-tests.md`**: prompts that should and should not fire this skill. Read it
  when you change the description.
- **`scripts/audit-agents-md.ts`**: the audit above; `--help` lists its flags.
