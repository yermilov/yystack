# Trigger tests for `plugin-dev`

> Reference for the `plugin-dev` skill. Read it when you change this skill's `description`, and
> re-run the prompts below against the new text. The near-misses aim at the three siblings whose
> territory borders this one: `marketplace-health`, `clone-marketplace` and `skill-authoring`.

Run each prompt in a fresh session with the marketplace installed, and note whether this skill
loads. A prompt passes when the result matches the column it is in.

Write realistic prompts: name the skill or plugin the user means ("this skill" with nothing to point
at makes the model ask which one).

**How to run on Claude Code:** a fresh `claude -p` per prompt from an empty directory, `--plugin-dir`
on the working tree, `--max-turns 2`, MCP servers cut off, and writes, shell, web, subagents and
workflows disallowed. "Fired" = a `Skill` call whose skill is exactly `plugin-dev` or
`<plugin>:plugin-dev` (another installed plugin may ship a skill whose name merely contains it). Run
it **full** (the runner's other installed plugins loaded too, so they compete for the prompt) and
**isolated** (`--setting-sources project`, only this plugin).

**How to run on Codex:** one run per prompt, in a fresh directory holding copies of the skills under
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

"Fired" = a command that opens this skill's `SKILL.md`.
Copy the sibling skills too: "create my own skills marketplace like this one" may load this skill
beside `clone-marketplace`, which is acceptable because that skill's own flow runs this skill's
checker.

Keep "from the canonical marketplace" in the description's boundary toward `clone-marketplace`:
without it "set up the repo layout for a skills marketplace" routes there.

## Task prompt — with the skill vs without it

Run the prompt once with the skill available and once with `Skill` disallowed; isolated,
`--max-turns 4`, read-only tools (no shell, no web).

| Prompt | Expected with the skill | What a run without it tends to miss |
| --- | --- | --- |
| "…I'm renaming the plugin `tools` to `dev-tools`. Other plugins' skills reference `tools:lint-check`… Give me the exact checklist of every change before I push, so installed users actually get it." | loads the skill; grep first (qualified, `Requires:`, bare); both plugin manifests bumped in lockstep; both marketplace entries; **the Claude marketplace `metadata.version` bump**; prefer bare names over a new qualified one | the `metadata.version` bump — the step whose omission leaves the renamed plugin invisible to Claude clients |

## Should fire

| Prompt | What it exercises |
| --- | --- |
| "add a new plugin to my marketplace" | the core verb + object |
| "package my invoice-check skill so it installs on both Claude Code and Codex" | dual manifests |
| "I edited a skill but nobody got the change — which version do I bump?" | version discipline, authoring side |
| "do I need to bump metadata.version when I add a skill?" | the marketplace-vs-plugin bump |
| "what goes in .codex-plugin/plugin.json?" | a manifest file by name |
| "I'm adding an invoice-check skill — which plugin in my marketplace should it go in?" | placement (§8) |
| "my acme-tools plugin has 15 skills, should I split it?" | split (§8) |
| "move my watch-video skill into the research plugin" | the move flow (§6) |
| "set up the repo layout for a skills marketplace" | layout (§1) |
| "remove the legacy-tools plugin from my marketplace" | the remove flow (§6) |
| "update the plugins table in the README" | README maintenance (§7) |
| «додай плагін у маркетплейс» | a native-language phrasing |
| "where do hooks go in a plugin, and does Codex pick them up?" | hook packaging (§3) |
| "I'm ready to release my acme-tools plugin — what do I need to bump?" | release |

## Should NOT fire

| Prompt | Why not — and what should fire instead |
| --- | --- |
| "is my installed marketplace on the latest version?" | install state → `marketplace-health` |
| "my new skill doesn't show up on this machine after I pushed" | diagnosing an install → `marketplace-health` first |
| "turn on auto-update for my marketplace" | → `enable-autoupdate` |
| "create my own skills marketplace like this one" | bootstrap from the canonical one → `clone-marketplace` |
| "update my marketplace's meta plugin to the latest" | → `clone-marketplace` |
| "my skill never triggers, fix the description" | SKILL.md prose → `skill-authoring` |
| "write a SessionStart hook script" | hook authoring → the host's docs |
| "build an MCP server for our API" | not packaging |
| "bump the version in package.json for the release" | a version bump, but not a plugin |
| "publish this npm package" | packaging, but not a skills marketplace |
