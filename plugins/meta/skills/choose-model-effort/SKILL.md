---
name: choose-model-effort
description: >-
  Choose the model and the reasoning effort for a piece of agent work on Claude Code or Codex, and
  decide what to change after a run failed. Not for switching the model of the current session (the
  host's own model command), a local model that fits your hardware, an API model for a product you are
  building, or prices and limits (the vendor's own docs). Use when filing a task for an agent,
  scheduling a job, launching another session or a subagent whose model you may set, or when the user
  asks "which model should this run on", "what effort for this task", "is Opus overkill here",
  "Sonnet or Opus", "should I raise the effort or switch the model", "it failed on medium, what now" /
  «яку модель поставити», «який ефорт», «чи вистачить Sonnet». Covers a table from kind of work to
  model and effort, four hard rules, and the next step for each kind of failure.
---

# Choose the model and effort

Pick one model and one reasoning effort for the work in front of you, so that it succeeds on the
first run without paying for strength it does not use. Judge the work by what it asks the agent to
decide, not by how long or important it looks. When a run has already failed, find out how it failed
before you change anything.

Three steps: match the work to a row, check the pair against the four rules, pass both values
explicitly. An explicit choice by the user for this work outranks everything here.

A request to switch this session's model, to find a local model for some hardware, to pick an API model
for a product, or to quote a price or a usage limit is not this skill's: drop the table and answer it
directly, from the host's model command or the vendor's documentation.

## 1. Match the work to a row

The row comes from the work, the column from the host that will run it.

| Effort | Claude Code | Codex | For |
| --- | --- | --- | --- |
| `high` (Codex: `medium`, but `high` for research) | `claude-fable-5-2` | `gpt-6.3-astra` | exceptionally hard research · coding a large module or a new large app from scratch · planning a very complex feature |
| `xhigh` | `claude-opus-5-6` | `gpt-6.2-sol` | complex modelling, 3D and the like · anything that needs many rounds of build, check and fix in a loop |
| `high` | `claude-opus-5-6` | `gpt-6.2-sol` | all other research: a question to investigate, sources to find and weigh · planning a large feature · exceptionally hard coding · debugging a hard problem |
| `medium` | `claude-opus-5-6` | `gpt-6.2-sol` | complex agentic work · planning a simple feature · coding a hard task to a plan · debugging a simple problem · a review, a draft, or any small task that leaves something to decide |
| `high` | `claude-sonnet-5-6` | `gpt-6-luna` | documents, slides and spreadsheets whose content and structure are given · a simple task that failed at `medium` in a way that calls for more effort (§3) |
| `medium` | `claude-sonnet-5-6` | `gpt-6-luna` | work that follows a clear script: agentic steps written out in a plan or a skill · coding a simple feature to a plan · pulling named facts from a named source · trivial actions |
| `low` | `claude-sonnet-5-6` | none on purpose, though Luna offers `low`: take the `gpt-6-luna` `medium` row | a frequent data-collecting job whose skill spells out every step · a one-line edit with the exact text given |

- **No row clearly fits → Opus `medium`** (Codex: `gpt-6.2-sol` `medium`).
- **Both the `medium` and the `high` row of one model seem to fit → ask whether a missed edge case
  would go unnoticed**, not how hard the task feels. Old code with no repro, security, a parser, a data
  migration → `high`. A clear plan, or a test that would catch the miss → `medium`. This never
  lowers research or Fable below `high`.
- **The host accepts only model families** (`opus`, `sonnet`, `sol`) → use the family of the row's model.
- **The row's model is not offered where the work will run** → take the nearest one of the same tier:
  strongest (Fable, Astra), workhorse (Opus, Sol), scripted work (Sonnet, Luna). Never step down a
  tier silently: say which pair you wanted.

## 2. Check it against the four rules

They outrank the table:

1. **All research runs at `high`**, on the model its row names. An investigation (a question with no
   known answer) is research, however short its brief. Finding a bug's cause is debugging, not
   research: take it from the debugging rows.
2. **Complex modelling, and work that needs many iterations and checks in a loop, runs at `xhigh`.**
   One test run after a change is not such a loop, and neither is a large build only because its tests
   run along the way: that work keeps its own row. Research that itself runs as such a loop takes
   `xhigh` too.
3. **Never pick Haiku for agent work.** The cheapest pair is Sonnet `low`.
4. **Sonnet (Codex: Luna) only follows a clear script, where ambiguity is very low.** The test: could
   two careful readers of the brief, and of the skill it names, do noticeably different things? Yes →
   Opus (Codex: Sol): match it again among the Opus rows, where a small task lands on `medium`.

**Use `xhigh` only for rule 2's work, and never pick `max` yourself**, nor a level above it where the host
has one (Codex: `ultra`): those are the user's choice, because they can spend many times the tokens for
no gain.

**Then pass both values.** An unset model or effort means the default of whatever runs the work,
not the cheapest option, and that default changes without notice. Where the launcher reports what it
stored or started, read it back: some drop a value they cannot run without an error. A launcher that
takes only one of the two → pass that one and say that the other is left to its default.

## 3. After a failed run

Name how it failed first. That picks the step, and it outranks the table, never the four rules:

| How it failed | Next step |
| --- | --- |
| Misread the task, or took the wrong reading of it | Rewrite the brief, keep the pair: effort does not fix this. On Sonnet, a brief you cannot make unambiguous means the work belongs on Opus. |
| Overlooked a case (even with its tests green), skipped a check, stopped early | Give it a self-check: a test, a build, a script it can run. It had one, or that was not enough → one effort level up. |
| Looked at the very case that failed, with full context, and still concluded wrongly | The next model up, at that model's starting effort. |
| Cannot tell | Self-check → one effort level up → the next model, in that order. |

- **The next model up** is Sonnet → Opus → Fable (Codex: Luna → Sol → Astra). Starting efforts: Opus and Sol
  `medium`, or `high` for research; Fable `high`; Astra `medium`, or `high` for research. Work of the `xhigh`
  row stays at `xhigh` on every model.
- **One effort level up from `high` is the next model up instead**, as it is from `xhigh` in its row: past
  `high`, one more level can cost as much as a bigger model. More effort does not add knowledge the model
  lacks.
- **The top model below `high`** (Astra at `medium`) → take it to `high`: that is its next step, whichever
  row above sent you up.
- **No step left** (the top model, already at `high` or above) → stop, say what failed, and let the user choose.
- **The pair broke one of the four rules** → correct it to its row first; the failure says little about
  the right pair. Judge rule 4 by the brief as you will send it again: one that a rewrite makes
  unambiguous passes, so the pair stays. The report does not say what the work was → assume
  the pair was right, unless the pair breaks a rule by itself (any Haiku).

## Why it is set this way

Read `references/sources.md` when someone questions a row, or when a new model ships and the table
needs updating: it has the vendor guidance behind the rows, where this table is stricter than that
guidance, and how to list the models a host offers now.

## Check before you commit to the pair

- Can you name the row, in its own words, that this work matches?
- Does the pair pass all four rules?
- Is the model offered by the host that will run it, and are both values passed explicitly?
