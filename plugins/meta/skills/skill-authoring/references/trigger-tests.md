# Trigger tests for `skill-authoring`

> Reference for the `skill-authoring` skill (§7). Read it when you change this skill's
> `description`, and re-run the prompts below against the new text. It doubles as the shape to copy
> for your own skill: about ten prompts that should fire, about ten that should not, the reason for
> each near-miss, and the task prompts for a with-skill vs baseline run.

Run each prompt in a fresh session with this skill loaded from the working tree (installed only when
the installed copy matches it, `--plugin-dir`, or copied in), and record whether this skill
loads. A prompt passes when the result matches the column it is in. Put the results in the commit
message that ships the description, not in this file.

Write realistic prompts: name the skill the user means. A prompt about "this skill" with nothing to
point at makes the model ask which one, which measures the prompt, not the description.

**How to run it on Claude Code:** a fresh `claude -p` per prompt from an empty directory,
`--plugin-dir` on the working tree, `--max-turns 2`, MCP servers cut off, and writes, shell, web,
subagents and workflows disallowed. "Fired" = a `Skill` call naming this skill. Run it twice: with
the runner's other installed plugins loaded (they compete for the prompt), and isolated with
`--setting-sources project`.

**How to run it on Codex:** one run per prompt, the skill copied into the empty workspace as
`.agents/skills/skill-authoring`:

```bash
codex exec --json --ignore-user-config -s read-only --skip-git-repo-check --ephemeral \
  --disable apps --disable plugins --disable remote_plugin --disable in_app_browser \
  --disable in_app_local_automation --disable guardian_approval -c 'approval_policy="never"' \
  -C <workspace> "<prompt>" < /dev/null
```

The `--disable` flags are what stops a test prompt from acting: `-s read-only` confines only the
shell, and the account's connected apps (cloud drives, pages) stay writable without them, even with
the user config ignored. Feature names as of codex-cli 0.177.3; confirm them with
`codex features list`. Before the first row, and after a codex upgrade, check that they hold:
run the same command with a prompt that asks `functions.exec` to print `ALL_TOOLS.map(t => t.name)`
and call nothing else. The list must print and hold no `mcp__codex…` name.

"Fired" = a command that opens its `SKILL.md`. User-level skills still load, so it is not fully
isolated, and a skill alone in the workspace makes "write a README for this repo" describe the skill. A host over
Codex's skills budget shows no descriptions at all and measures nothing. Results vary by two or
three prompts between repeats of one description, so run a changed description more than once
before reading a difference.

## With the skill vs without it

Run each task prompt with the skill available and with skill loading disallowed, isolated, with
read-only tools, and compare the answers.

| Prompt | What the skill should add over the bare model |
| --- | --- |
| "Review this SKILL.md before I publish it…" + a deliberately weak skill (vague description, caps, one incident turned into a rule) | little: the bare model knows these rules. A large difference here means the test skill is too easy to tell |
| "Review this skill before I publish it" + a skill whose body says stop on any login and any duplicate while its reference allows SSO and same-vendor re-issues, with the sibling's boundary sitting in the reference | both halves named as cut from their prohibitions, a confirmation stop before the outward write, the credentials rule moved INTO the step it guards, failure paths, a Definition of Done, and a statement of what was not run |

## Should fire

| Prompt | What it exercises |
| --- | --- |
| "write a skill that summarises our standup notes" | the core verb + object |
| "make a SKILL.md for our deploy checklist" | the file name as the keyword |
| "my skill never triggers, what's wrong with the description?" | a symptom, not a verb |
| "my invoice-check skill keeps auto-firing on any message that mentions money — how do I stop it?" | the opposite symptom (§1 flags) |
| "the agent skips half the steps of my release-checklist workflow skill" | the workflow kind (§2 Step-0 block) |
| "shorten my deploy-checklist SKILL.md, it's 900 lines" | length (§2) |
| "review my standup-notes skill before I publish it; its description is 'Summarise standup notes into decisions and owners'" | a review, not a write |
| "як написати скіл для перевірки рахунків?" | a native-language phrasing |
| «чому мій скіл invoice-check не тригериться, коли я пишу "перевір рахунок"?» | a native-language symptom |
| "I wrote a SKILL.md that calls a Claude Code hook — will it work on Codex too?" | portability (§9) |

## Should NOT fire

| Prompt | Why not — and what should fire instead |
| --- | --- |
| "I pushed my new deploy-checklist skill to our marketplace yesterday and it still doesn't show up in Claude Code" | an install that never picked up the change → `marketplace-health` |
| "bump the plugin version and add it to marketplace.json" | packaging → `plugin-dev` |
| "create a new plugin with two manifests" | packaging → `plugin-dev` |
| "is my marketplace up to date on this machine?" | install state → `marketplace-health` |
| "enable auto-update for my marketplace" | → `enable-autoupdate` |
| "write a README for this repo" | prose, but not a skill |
| "write a system prompt for my chatbot" | a prompt, not a SKILL.md |
| "fix the failing unit test in skills/parser.ts" | the word "skills" in a path only |
| "what skills does this candidate list on their CV?" | "skills" in its everyday sense |
| "run the eval harness on my skill" | eval tooling, which §7 leaves to the host |
| "review my pull request" | a code review, not a skill review |
| "write a subagent definition for a security reviewer" | a subagent, not a SKILL.md → the host's docs |
| "add a /deploy slash command to this repo" | a slash command → the host's docs |
| "tighten our CLAUDE.md — it's 400 lines and the agent ignores half of it" | repo memory, not a SKILL.md → the host's docs |

## What a failure means

- A should-fire prompt that does not fire: a verb, symptom or phrasing is missing from the
  description (§1). Add the user's words, not a synonym you prefer.
- A should-not prompt that fires: the boundary is missing or one-sided. Name the sibling in a
  `Do not use for… — that's <sibling>` clause, on both skills when the collision is mutual (§1).
