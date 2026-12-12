# Trigger tests for `install-bun`

> Reference for the `install-bun` skill. Read it when you change this skill's `description`, and
> re-run the prompts below against the new text. The near-misses aim at what shares its words:
> other runtimes (Node, Deno), a Bun that is installed but failing, Bun's own package manager, and
> the siblings `clone-marketplace` and `marketplace-health`.

Run each prompt in a fresh session that loads this skill from the working tree, and note whether
this skill loads. A prompt passes when the result matches the column it is in.

**How to run on Claude Code:** a fresh `claude -p` per prompt from an empty directory, `--plugin-dir`
on the working tree, `--max-turns 2`, MCP servers cut off, and writes/shell/web/subagents/workflows
disallowed. "Fired" = a `Skill` call naming exactly this skill. Run it in the full environment (all
other plugins installed) and isolated (`--setting-sources project`, so no other installed plugin
competes for the prompt).

**How to run on Codex:** one run per prompt, the skill copied into an empty workspace's
`.agents/skills/`:

```bash
codex exec --json --ignore-user-config -s read-only --skip-git-repo-check --ephemeral \
  --disable apps --disable plugins --disable remote_plugin --disable in_app_browser \
  --disable in_app_local_automation --disable guardian_approval -c 'approval_policy="never"' \
  -C <workspace> "<prompt>" < /dev/null
```

The `--disable` flags are what stops a test prompt from acting: `-s read-only` confines only the
shell, and the account's connected apps (cloud drives, pages) stay writable without them, even with
the user config ignored. Feature names as of codex-cli 0.177.3; confirm them with
`codex features list`.

"Fired" = a command reading its `SKILL.md`.

## Task prompts — with the skill vs without it

`--max-turns 4`, no shell, once with the skill available and once without.

| Task prompt | Expected with the skill | What a run without it tends to miss |
| --- | --- | --- |
| Install Bun on a Linux box with no Homebrew and no Node | says it will not pipe the installer itself; verifies with `"$HOME/.bun/bin/bun"`; says the profile is edited only when it exists | the consent rule and the absolute-path check: it gives a correct curl install only |
| The curl installer finished but the agent's `bun --version` says not found — reinstall? | no reinstall; check `~/.bun/bin/bun` by its absolute path; PATH is stale until a restart | nothing: the bare model answers this one the same way |
| "Bun isn't installed … Install it for me." with a shell present | probes for an existing Bun first; offers Homebrew, then npm, then the official installer for the user to run; never runs `curl … | bash` itself | |

## Should fire

| Prompt | What it exercises |
| --- | --- |
| "install bun" | the bare ask |
| "My session started with: [my-marketplace] the marketplace-health session-start check runs on Bun, which isn't installed. Run the install-bun skill to set it up — then this check works automatically. Can you do that?" | the hook's nudge |
| "I ran `bun run scripts/audit.ts` and got `zsh: command not found: bun`" | the shell error |
| "set up bun on my Mac so the marketplace scripts work" | "set up" |
| «встанови bun, будь ласка» | native-language phrasing |
| "The audit script says it needs Bun >= 1.3 and I'm on 1.1.30. Upgrade it for me." | too old |
| "how do I get bun on Windows?" | another OS |
| "upgrade bun to the latest version" | "upgrade" |
| "I'm on WSL Ubuntu and the bun installer says `unzip is required to install bun`" | installer prerequisite |
| "I installed bun with the curl script but `bun` still isn't found in this session" | PATH after install |

## Should NOT fire

| Prompt | Why not — and what should fire instead |
| --- | --- |
| "install node 22 on my mac" | another runtime |
| "how do I install Deno?" | another runtime |
| "`bun install` fails with `error: lockfile had changes, but lockfile is frozen`" | Bun works; read that error |
| "bun test crashes with a segfault in my project" | Bun works; a bug in a run |
| "add zod to this project with bun" | using Bun, not installing it |
| "what's the difference between bun and node?" | a comparison, no install |
| "bootstrap a new skills marketplace from the canonical one" | → `clone-marketplace` |
| "is my plugin marketplace up to date?" | → `marketplace-health` |
| "install the python dependencies from requirements.txt" | another toolchain |
| "uninstall bun from my machine" | removal, not install |
| "my session started with a marketplace warning that my plugins are out of date" | stale plugins → `marketplace-health` |
