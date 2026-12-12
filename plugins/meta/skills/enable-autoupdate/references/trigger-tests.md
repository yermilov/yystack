# Trigger tests for `enable-autoupdate`

> Reference for the `enable-autoupdate` skill. Read it when you change this skill's `description`,
> and re-run the prompts below against the new text. The near-misses aim at the siblings that share
> its keywords: `marketplace-health` (status), `plugin-dev` (version bumps) and updating the host
> itself, which no skill owns.

Run each prompt in a fresh session with the marketplace installed, and note whether this skill
loads. A prompt passes when the result matches the column it is in.

**How to run on Claude Code:** a fresh `claude -p` per prompt from an empty directory, `--plugin-dir`
on the working tree, `--max-turns 2`, MCP servers cut off, and writes, shell, web, subagents and
workflows disallowed (so no prompt can change a real config). "Fired" = a `Skill` call whose skill is
exactly `enable-autoupdate` or `<plugin>:enable-autoupdate`. Run it **full** (the runner's other
installed plugins loaded too) and **isolated** (`--setting-sources project`, only this plugin).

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

"Fired" = a command reading its `SKILL.md`. Copy `marketplace-health`, `plugin-dev` and `clone-marketplace` beside it, as the plugin
installs them: a near-miss row only means something with the sibling it names present, and alone
this skill is the only candidate for the status questions.

The description must name the env override as a user phrase: without it the `DISABLE_AUTOUPDATER`
prompt stops firing.

## Task prompts — with the skill vs without it

Isolated, read-only tools, once with the skill available and once with `Skill` disallowed.

| Prompt | Expected with the skill | What a run without it tends to miss |
| --- | --- | --- |
| "I installed a third-party plugin marketplace called acme-skills in Claude Code… Its plugins never update… How do I make it update by itself? Give me the exact change." | loads the skill; the settings diff with `source` to be copied verbatim from `known_marketplaces.json`; the UI-registry conflict and not hand-editing that file; the global override check | the registry conflict; it gives the settings block from memory and hedges on the field |
| "Stop my acme-skills plugin marketplace in Claude Code from auto-updating — I want it to stay on the version I have now. What exactly do I change?" | loads the skill; UI toggle or a settings diff with `false` and the source copied verbatim; says not to hand-edit `known_marketplaces.json`; checks every scope including the managed-settings path | it offers hand-editing `known_marketplaces.json` as the file route |

## Should fire

| Prompt | What it exercises |
| --- | --- |
| "pin my Codex marketplace acme-skills so it stops changing under me" | the Codex turn-off path (re-add pinned with `--ref`) |
| "turn on auto-update for my plugin marketplace" | the core verb + object |
| "keep my plugins up to date automatically" | the outcome, no keyword |
| "my plugins never update, make them" | a symptom plus an ask to fix |
| "set autoUpdate to true for my-marketplace in extraKnownMarketplaces" | the setting's own names |
| "marketplace-health says auto-update is OFF — fix it" | the hand-off from the sibling |
| "make my Codex marketplace update itself" | the Codex branch |
| "switch my Codex marketplace from local to git" | the Codex source fix |
| "stop my marketplace going stale" | a synonym |
| «увімкни авто-апдейт маркетплейсу» | a native-language phrasing |
| «плагіни не оновлюються, зроби щоб оновлювались» | a native-language symptom + ask |
| "DISABLE_AUTOUPDATER is set but I still want plugin updates" | the env override (§3) |
| "turn off auto-update for my acme-tools marketplace" | the same key set to `false` |

## Should NOT fire

| Prompt | Why not — and what should fire instead |
| --- | --- |
| "I pushed a new version to the acme-skills marketplace — pull it into my Claude Code now" | a one-off refresh of a stale install → `marketplace-health` |
| "is auto-update on for my marketplace?" | a status question → `marketplace-health` |
| "am I on the latest version of my plugins?" | → `marketplace-health` |
| "why didn't my new skill show up after I pushed?" | diagnosis first → `marketplace-health` |
| "bump the plugin version so clients pick up my change" | authoring → `plugin-dev` |
| "add a new plugin to my marketplace" | → `plugin-dev` |
| "create my own skills marketplace" | → `clone-marketplace` |
| "update Claude Code itself to the latest version" | the host binary, not a marketplace |
| "enable auto-save in my editor" | "auto" + "enable", but not plugins |
| "update my npm dependencies automatically" | dependency updates, not a marketplace |
