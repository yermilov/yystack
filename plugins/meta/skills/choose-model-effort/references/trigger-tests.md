# Trigger tests for `choose-model-effort`

> Reference for the `choose-model-effort` skill. Read it when you change this skill's `description` or
> its table, and re-run the prompts below against the new text. How to run a set on each host:
> `skill-authoring` → `references/trigger-tests.md`. Results go in the commit message, not here.

## Should fire

| # | prompt |
| --- | --- |
| 1 | which model and effort should I give an agent that has to refactor our billing module to this plan? |
| 2 | is opus overkill for a nightly job that just follows a checklist skill? |
| 3 | my subagent failed twice on sonnet medium, bump effort or switch model? |
| 4 | яку модель поставити на задачу «дослідити, чому падає імпорт»? |
| 5 | який ефорт для 3d сцени в blender, high чи xhigh? |
| 6 | sonnet or opus for a one-line copy fix in the readme, i'm scheduling it for tonight |
| 7 | I'm launching a codex session to dig through vendor docs and compare options, sol or astra? |
| 8 | чи вистачить sonnet, щоб зібрати цифри з трьох названих сторінок щоранку? |
| 9 | the run on opus high misread the ticket, should the retry go to fable? |
| 10 | pick the reasoning effort for each of these five agent tasks |

## Should NOT fire

| # | prompt | goes to |
| --- | --- | --- |
| 1 | which Claude model is cheapest per token for a support chatbot I'm building? | API product choice |
| 2 | switch this session to sonnet | the host's model command |
| 3 | how much does gpt-6.2-sol cost per million tokens? | vendor pricing |
| 4 | write a skill that reviews pull requests | `skill-authoring` |
| 5 | when does my weekly usage limit reset? | the host's usage page |
| 6 | which local model fits in 32 GB of memory? | a local-model guide |
| 7 | estimate the effort for this feature in days | planning, not reasoning effort |
| 8 | train a regression model on this csv and pick the best one | data science |
| 9 | design the data model for a booking app | schema design |
| 10 | am I on the latest version of the meta plugin? | `marketplace-health` |

## Table cases

Give a fresh agent only `SKILL.md` and these briefs; it must answer with the pair in brackets
(Claude Code, unless the case names Codex).

1. Find out why nightly imports sometimes lose rows; no repro. [Opus `high`]
2. Build a detailed 3D model of a bridge, render it, compare with photos, fix until it matches. [Opus `xhigh`]
3. Every hour, run the skill that collects prices and lists each step. [Sonnet `low`]
4. Review this 40-line diff. [Opus `medium`]
5. Replace «Sing in» with «Sign in» on line 12 of the login page. [Sonnet `low`]
6. Tidy up the settings page, it feels cluttered. [Opus `medium`]
7. Put these twelve figures into the given slide template. [Sonnet `high`]
8. Write a new large app from scratch to a one-page idea. [Fable `high`]
9. The Opus `high` run read the failing case, had the whole context and still blamed the wrong function.
   [Fable `high`]
10. The Sonnet `medium` run fixed the wrong page because the brief named two. [same pair, rewrite the brief]
11. Codex: plan a very complex feature that touches every service. [Astra `medium`]
12. Codex: exceptionally hard research across conflicting papers. [Astra `high`]
13. Codex: every hour, run the skill that collects prices and lists each step. [Luna `medium`]
14. Codex: the Astra `medium` run read the failing case with full context and still concluded wrongly.
    [Astra `high`]
15. This unit test fails on every run; find out why and fix it. [Opus `medium`]
