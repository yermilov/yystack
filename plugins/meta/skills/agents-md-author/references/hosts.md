# How hosts load instruction files

> Reference for `agents-md-author`. Read it when the repo has nested instruction files, several
> agent hosts, an override file, or a file near a size cap. These are facts about other people's
> software and they change with host versions: before relying on one for a decision, re-check it at
> the source named under each host.

## Claude Code

Source: the "memory" page of the Claude Code docs (code.claude.com/docs, search "CLAUDE.md").

- **Which file:** it reads `CLAUDE.md` (also `.claude/CLAUDE.md` and `CLAUDE.local.md`). By
  default it reads `AGENTS.md` (also `.claude/AGENTS.md`) **only when no Claude file exists in the
  working directory or above**; with both present, `AGENTS.md` is ignored. A personal `CLAUDE.local.md`
  counts, so adding one hides `AGENTS.md` from that user. The user's **Project instructions** setting
  can change the rule, but a repo cannot set it for them. It never reads `AGENTS.override.md`.
- **Sessions that never read `AGENTS.md`:** reading it directly needs a recent Claude Code (the docs
  name the minimum version), and some sessions read Claude files only even then: the built-in
  plugin that reads `AGENTS.md` disabled, in some cases the first session after an upgrade, and on
  some older versions certain providers or settings. The docs list them under the `AGENTS.md`
  section. A `CLAUDE.md` importing `AGENTS.md` works in all of them, which is why it is the default
  layout, except in the monorepo case under External imports.
- **External imports:** an import whose target resolves outside the working directory is
  "external". The first interactive session asks to approve it, and a decline leaves it disabled for
  good. So in a monorepo a session started in `packages/foo` treats the root `CLAUDE.md`'s
  `@AGENTS.md` as external, and that `CLAUDE.md` still stops `AGENTS.md` loading directly, so the
  root rules can vanish there, and so can a package's rules in a session started deeper inside it
  (the remedy is the skill's monorepo rule). A symlink inside the repo is
  not treated this way: a root `CLAUDE.md` linked to the `AGENTS.md` beside it, or the reverse, loads
  from a package directory with no approval.
- **A symlink between the two names, either way:** Claude reads through it, but its file-editing
  tools refuse to write through a symlink and edit the target instead. On Windows, creating one needs
  elevated rights or Developer Mode, and Git checks a committed symlink out as a plain text file
  unless `core.symlinks` is on, leaving a one-line instructions file. Use the import if anyone clones
  there.
- **Imports:** a line `@AGENTS.md` (or `@docs/x.md`) pulls that file in. Paths resolve relative to
  the importing file; imports nest a few levels deep. An `@path` inside a code span or a fenced block
  is **not** imported, so write it bare. Imports do not save context; the imported text is loaded.
- **Nesting:** files in the directories *above* the working directory load at launch, broadest
  first. A file in a *subdirectory* loads only once the agent reads or edits a file there.
- **Path-scoped rules:** `.claude/rules/*.md` with a `paths:` glob in the frontmatter load only when
  the agent touches a matching file: the place for a rule about one part of the tree.
- **Personal, uncommitted lines:** `CLAUDE.local.md` (add it to `.gitignore`).
- **Length:** the docs advise under about 200 lines per file.
- **Conflicts:** when two loaded instructions contradict, the model may follow either one. User
  and project files do not override each other.
- The file is context, not configuration: anything that must always happen needs a hook or a
  permission rule.

## Codex

Source: the AGENTS.md guide in the Codex docs (search "Codex AGENTS.md").

- **Discovery:** a global file from the Codex home directory first, then each directory from the
  project root (usually the git root) down to the working directory, at most one file per directory.
- **Override:** in each directory `AGENTS.override.md` is used instead of `AGENTS.md` when present.
  A forgotten override silently hides the real file.
- **Empty files** add nothing, but an empty `AGENTS.override.md` in the project still hides the
  `AGENTS.md` beside it. Delete an override you no longer need; do not empty it.
- **Extra names:** a config list of fallback filenames is checked after those two.
- **Precedence:** files nearer the working directory come later in the combined prompt and so win.
- **Size cap:** the combined size of the project files (root down to the working directory) is
  capped (32 KiB by default, a config value). The file that crosses the cap is cut off at the cap,
  and the files after it are not read, so the nearest, most specific instructions are the ones lost.
  The global file is loaded separately and does not count against this cap. Keep the whole project
  chain, not just one file, well under it.

## Other agents (the agents.md convention)

Source: agents.md.

- Plain Markdown, no required fields.
- Nearest `AGENTS.md` to the edited file wins; the user's prompt overrides every file.

## Re-checking

When a host's behaviour seems to contradict this file (a rule ignored, a nested file not applied),
check the host version and re-read its page before changing the instructions: a layout that worked
may have stopped being loaded, rather than being disobeyed.

**To see what a layout loads**, start a fresh session in the directory you care about (the root and
one package) and look at the host's own list: `/context all` in Claude Code, under memory files. For an unattended check, ask a
non-interactive session to quote one distinctive line from each file, with its file tools off so that
it cannot just open them. Run the same question where you know the file loads; if that one also says
"none", the test is broken, not the layout. Do not build the test repo in a session's scratchpad:
Claude Code loads no instruction files from there.
