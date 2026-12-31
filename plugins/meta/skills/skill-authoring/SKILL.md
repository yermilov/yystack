---
name: skill-authoring
description: >-
  Write, structure and review Agent Skills (SKILL.md files) so an agent reliably triggers and
  follows them. Not for a skill that never showed up after an install or push (marketplace-health),
  running a skill's evals or an eval harness (the host's eval tooling), plugin packaging or version
  bumps (plugin-dev), a CLAUDE.md / AGENTS.md (agents-md-author), or a slash command or subagent
  definition (the host's docs). Use when creating, editing, improving, reviewing, shortening or debugging a skill /
  SKILL.md, or asked about its description, triggering, auto-firing, length, steps or Codex
  portability: «як написати скіл», «створити/покращити скіл», «чому скіл не тригериться», "write a
  skill", "make a SKILL.md", "my skill never triggers", "my workflow skill skips steps", "will my
  skill work on Codex", "review my skill before I publish it".
---

# Skill authoring

Write or review an Agent Skill so that an agent you have never met, on a prompt you never saw,
triggers it when it is relevant, follows it, and does the job better than it would without it. Open
the skill with the prompt that states the job, keep the body to the rulings an agent needs while
working, and move depth into bundled files. Ship it only after it was tested with and without the
skill on the hosts it targets.

This is the writing and design guide: how to make the prose itself good. To review a skill, work the
Pre-ship checklist at the end: it is the review procedure.

## The one job

A skill has exactly three jobs, in order. Everything below serves them; anything that doesn't is cut:

1. **Trigger** when (and only when) it's relevant — this lives in the `description`.
2. **Guide execution** without bloating the context — this is the body + bundled files.
3. **Generalize** to the messy, unseen cases — not just the few you tested.

It is not "a big prompt in a file": it's a **tiny routing contract + a focused operating procedure +
optional tools/references discoverable only when needed.**

## The three kinds of skill

Decide which kind you're writing before you start — it sets the shape, the length, and what to bundle:

1. **Knowledge skill** — documentation the agent *reads to understand a domain better*: the concepts,
   conventions, and mental model it then reasons from. There's no procedure to run; the value is
   comprehension. Keep it reference-like, and push bulky specs/tables to `references/`.
2. **Task skill** — a *saved prompt plus the knowledge to apply it well*. The opening prompt (§2) is
   the contract; everything under it is the troubleshooting, edge cases and detailed guidance that
   make the model do it **better** than running that prompt cold.
3. **Workflow skill** — a *step-by-step procedure* for something non-trivial, with branches,
   conditions, and loops. Each step is essentially its own task skill (a prompt + how to do it well),
   and the skill must **tell the running agent, in its own first step, to register the steps as TODO
   items** — §2 has the shape, the length rule and the forcing device. Use when order and completeness
   matter and a single prompt would skip steps.

Most skills are one kind; some blend. The kind sets your defaults — knowledge leads with prose +
references, a task skill with its prompt, a workflow skill with its prompt, then its ordered steps and
a TODO list — so
the structure guidance below (§2) applies *through* the lens of the kind you picked. They also
**compose into a layered library**: a knowledge skill (`github`) is the foundation, a task skill
(`create-pr`) builds on it, a workflow skill (`review-pr`) orchestrates several, each referencing the
others **by name** across the installed set. Grow small composable skills rather than one monolith;
the God Skill (§6) is what you get when you don't.

**When NOT to use this skill:** the description's boundary — packaging a plugin (`plugin-dev`), a
skill that never appeared after an install or push (`marketplace-health`), an eval harness (your
host's tooling; §7 says only *what* to test), a `CLAUDE.md` / `AGENTS.md` (`agents-md-author`), a
slash command or a subagent definition. This one is about writing the prose well.

## 1. Activation — the description is the trigger, the flags decide who may pull it

The agent sees every skill's `name` + `description` — budget permitting, see the cap rule below — and
does **not** always read the body. So the description is the classifier, not marketing copy, and
since agents _under_-trigger (they can often answer directly, and they economise on tokens), it has
to make "open this" obvious. A strong one names: the **task verbs** users actually say · the
**object/domain** · the concrete **situations** that should trigger · **synonyms, file types, product
names** · and a **boundary** naming who handles the nearest near-miss (usually a sibling skill).

**Formula:** `[Do X, Y, Z] for [domain/artifact]. Use when [user asks A, B, C] or mentions [keywords / synonyms / file types]. Do not use for <near-miss> — that's <sibling skill, host tool or the user>. [Optionally, what it covers — LAST, because a budget squeeze cuts from the end and this is the only part you can afford to lose.]`

```
Good: Analyze failing Playwright tests, inspect traces, isolate selector/timing issues, and propose
      fixes. Use when the user asks about Playwright failures, flaky E2E tests, trace.zip files,
      locators, or test timeouts. Do not use for unit tests with no browser — that's unit-test-debug.
Bad:  Helps with testing.   ← no artifacts, no verbs, no situations; fires on everything or nothing.
```

- **Be a little pushy** — "Use this whenever the user mentions X, even if they don't say 'skill'."
  The default failure is under-triggering, so lean toward inclusion.
- **Name the nearest sibling in one `Do not use for…` line** — or, where no skill covers the
  near-miss, what does (a host tool, the user). One line, never an enumeration of every non-case —
  that is noise.
- **A *mutual* near-miss needs a *reciprocal* boundary.** When two skills genuinely collide — a
  symmetric pair, or a broad skill and the narrow one it shadows — put a `Do not use for… — that's
  <sibling>` on *each* description, not just the one you happen to be editing. A one-sided boundary
  still lets the unmarked sibling win the trigger from the other direction.
- **No boundary is the default defect, and it fails silently**: check the PARSED description, never
  a file grep (sweep and order: `references/library-maintenance.md` §2).
- **Write the description last,** once the body is stable — the behaviour you built, not the aspiration.
- **Trigger-test it (§7)**, and rewrite the description if it cannot separate the two sets.
- **Keep the description under 1024 characters, and aim for 500–900** (the audit script warns
  outside that band). Codex's validator rejects a longer one and its runtime truncates it; under the
  cap, a shared skills budget can shorten descriptions or, past it, drop every one and route on
  `name` alone. So put the routing first (verbs, `Use when`, the boundary) and any capability sweep
  last, and give the skill a name that says what it does. Measure with `audit-frontmatter.ts`
  (Bundled resources), never a `description:` line-grep, which bleeds into later keys.

### Who may invoke it — two flags, three combinations

The description decides *whether* a skill is a candidate; two frontmatter flags decide *who is allowed
to pull the trigger*. Both default to off, which is why most authors never meet them (Claude Code):

| Frontmatter                      | User | Model | Description in context      |
| -------------------------------- | ---- | ----- | --------------------------- |
| _(neither — the default)_        | yes  | yes   | always                      |
| `disable-model-invocation: true` | yes  | no    | **no** — only the `/` entry |
| `user-invocable: false`          | no   | yes   | always                      |

Setting both is the one unreachable combination — it leaves nobody who can run the skill.

**These two keys are Claude Code frontmatter; Codex reads neither.** Its
`policy.allow_implicit_invocation: false` in the skill's `agents/openai.yaml` keeps the skill out of
the model's context and leaves only explicit `$skill` invocation (codex-cli's own docs; re-check
them if a flag seems ignored) — the nearest to `disable-model-invocation: true`; `user-invocable: false` has no
equivalent, so a hidden knowledge skill stays visible in Codex's menu. So for a skill shipping to
both hosts, the confirmation stop in the body is the only gate both read: set the flag where it
exists, and keep the stop in the body either way.

- **Decide who starts the skill before you write its description.** A skill only a person starts
  is user-only: a one-time setup or install, a migration, a release, a personal routine. The test:
  would the user be glad if the agent began it unasked, in the middle of other work, on a phrase
  that merely resembles it? If not, set `disable-model-invocation: true` and ship the Codex policy
  file. The description then never reaches the model, so the rules above stop applying to it:
  cut it to one short line naming what the skill does. Leave out `Use when`, trigger phrases and
  the boundary, ignore the 500–900 aim, and run no trigger set (§7). Routing prose on a user-only
  skill is text nobody reads.
- **Do not delete that line, though it routes nothing.** Codex refuses a skill whose
  `description` is missing or empty with ``missing field `description` `` (codex-cli 0.174), so
  even an explicit `$skill` call finds nothing. Claude Code does load one; its docs say it then
  uses the first non-empty line of the body. So the line stays for two reasons only: Codex's
  loader, and the text beside the name in the `/` menu.
- **`disable-model-invocation: true` is also the mechanical fix for the Surprise Skill (§6).** A skill that
  deploys, publishes, spends money, messages someone, or rewrites history should be *unable* to
  auto-fire, not merely discouraged in prose. The cost: its description leaves context, so the model
  can no longer *suggest* it at the right moment. Take that trade only when the timing is genuinely
  the user's call; to recommend-but-not-act, stay model-invocable and put the stop in the body.
- **`user-invocable: false` is for knowledge that isn't an action.** If the skill name doesn't
  complete "I want to ___ now", it shouldn't be in the `/` menu — knowledge skills are the usual
  candidates, task and workflow skills almost never.
- **Reach for a flag before you reach for stronger wording.** Piling `NEVER auto-run this` into a
  description is the All-Caps Tyrant fix for a problem the frontmatter already solves.

## 2. Structure & progressive disclosure

Three context tiers — design for the loading path:

| Tier                               | Loaded     | Holds                                             |
| ---------------------------------- | ---------- | ------------------------------------------------- |
| `name` + `description`             | always     | routing only                                      |
| `SKILL.md` body                    | on trigger | mental model, workflow, decision rules, signposts |
| `scripts/` `references/` `assets/` | on demand  | everything bulky or rarely-needed                 |

The biggest structural mistake is putting tier-3 material in tier 2. Once a skill triggers, its body
**stays in context for the rest of the session**, so every wasted line is paid for repeatedly.

### The body opens with the prompt, then the detail

**Every skill that does something — task or workflow — opens with its prompt: one paragraph of 2–4
sentences directly under the title.** It is what you would hand the most capable model to get this
job done with every detail left out: the goal, what done looks like, and the one or two constraints
that define doing it right. Write it abstract enough that such a model would work out the method
itself. Everything below it is the detail: what makes the run better than that prompt run cold.

- **It is a prompt, not a summary of the file.** Imperative, addressed to the agent. No commands,
  flags, paths, section pointers or lists; those are the detail.
- **Why it comes first:** the agent reads the body top-down and acts on what it has. A reader who
  knows the whole job in four sentences reads each later rule as a refinement of it. Without it, the
  job has to be reconstructed from the steps, and a step the author forgot has no goal to fall back on.
- **The test:** delete everything under the paragraph and run it. The result should be the right
  job done less well, never a different job. If the run needs a fact to even start (which account,
  which file), that fact belongs in the prompt.
- **A knowledge skill has no action and so no prompt.** It opens with 2–4 sentences saying what
  domain it explains and what the reader can do once they know it.
- `audit-markers.ts` checks the shape (a plain paragraph of 2–4 sentences under the title). That it
  reads as a prompt is a property, so the pre-ship checklist carries it.

- **Length:** most bodies want ~100–250 lines; treat 300+ as a warning sign. **Past ~500, test every
  inline section: could its depth move to a reference, leaving one line of ruling behind?** If so, it
  is bloat. Only a stranded ruling or branch condition justifies keeping it ("it is all important" is
  not an answer). `audit-markers.ts` lists every file over 500 lines so the test gets run; its
  outcome goes in the commit message, never in the skill (§3, no authoring history). This is the
  one statement of the rule; workflow skills follow it too (their per-step budget: below).
- **Body skeleton that works for a task skill:** the opening prompt → `When to use` (+ when not) → `Goal`/success state → `Workflow` →
  `Decision rules` (If X, do Y) → `Output` → `Quality checks` → `Bundled resources`.
- **Signpost with activation conditions**, never "see the references": write `Read
  references/schema.md only when creating or validating the event schema.` The agent shouldn't have
  to browse the tree to guess what matters.
- **Never split a permission from its prohibition.** Many rules have two halves — *"do X yourself,
  but stop at Y"* (delegate-when-bulky vs don't-delegate-the-small-stuff, retry vs escalate,
  proceed-by-default vs the one case that needs asking). Leave the restrictive half inline and push
  the permitting half into `references/` and you have made the skill **stricter than you wrote it** —
  a **silent** failure: no wrong answer to investigate, the agent just quietly refuses work it was
  allowed to do. **Move both halves, or restate both inline and move only the depth.**
- **⚠️ Progressive disclosure is for DEPTH, never for the BRANCH CONDITION.** The agent decides
  whether to open a reference *before* it has read it — and it decides from the body. So a rule that
  tells it **which way to go** has to be in the body; only the worked detail belongs outside. The failure is invisible in review, because the rule demonstrably exists: an
  agent meeting the second case reads a body that appears not to cover it and stops, without ever
  opening the file that answers it. **Test for it:** for each branch an agent can actually land on,
  ask *"reading the body ALONE, does it know what to do — or does it merely learn that a file
  exists?"* If the second, hoist one line of ruling into the body and leave the depth behind.

### A safeguard goes NEXT TO the action, not in the preamble — and deliberate duplication is the mechanism

A warning several screens above the step it governs mostly does not fire: the model reaches that
step with momentum already built. So put the warning **inside the step it governs**. If a step is
long, or a browser, test suite or build sits between the warning and the action, restate it right
before the action. A rule about one command in `CLAUDE.md` belongs beside that command too.

**Deliberate duplication of a safeguard is allowed and often required.** Keep one short warning at
the point of the mistake and the full explanation once, in a reference. This is the single exception
to §3's *say it once*, and it is narrow: the one line that changes what the agent does, at the moment
it would do it — never a second copy of a procedure or a rule's explanation. Do not "remove the
duplication" there: the distance to the action is the mechanism you would be breaking.

### Workflow skills — the step list has to be executable, not decorative

A workflow skill's body *is* a procedure, so several defaults change for this kind.

**Make a copyable TODO block the first step — the guidance you are reading never reaches the agent
that RUNS your skill.** "Register each step as a TODO" is advice to *you*; the runner reads only the
file you shipped, to which a numbered body is skimmable prose. Put the forcing device *in the skill*,
as its first step (after the opening prompt and any `When to use` / `Definition of done` preamble),
naming the items:

```
## Step 0 — register the run
Register these as todo items now, before doing anything else, in whatever todo/plan tool this host
gives you — and while work remains keep exactly one in progress:
1. <step 1 title>   2. <step 2 title>   3. …
Register the conditional steps too: one a branch makes moot is completed WITH THAT REASON, never
left open — an unfinished list at the end must mean something really is unfinished.
No such tool? SEARCH for one first — on hosts with deferred tools it exists but is not loaded, and
its name differs per host. Anything that creates items and marks them in progress and completed IS
that tool, whatever it is called. Search by that capability, then by any name you remember: one empty
result is evidence about the name; two are a real absence on this host — say so plainly, it is not
your mistake. It must be the SESSION's own planner, never an external tracker (Jira, Linear, a task
app): your bookkeeping is not their backlog. If there truly is none, keep the list in your
replies — state it once, name each item as you start it, account for every one at the end.
```

**Keep one of the two marker sentences verbatim**: `Register these as todo items` (the block above)
or `Register them in this session's own todo/plan tool` (the same rule written as prose). It is a
string mandate (§8), so `audit-markers.ts` can find it. The heading and the phrasing of each line
are yours; what every line does must stay (`references/workflow-skills.md` §1 says which failure each
line stops).

**One item per thing that can be independently skipped — a step holding N checks is itself a
checklist.** The block cures skimming at the level it enumerates and nowhere below: register a step
whose body is eight separate checks as ONE item, and a run that did three reports the same shape as
one that did eight. Test every item: *could it be closed while a named sub-check was never
performed?* Then split it — but **bound the splitting** at *skippable with consequence and invisibly
so*, not *decomposable*; below that line the item stays whole and **its close carries the
enumeration**. Unlike the marker, this is a **property**: no string detects it, so its audit is that
per-item test plus the last item of the pre-ship checklist (§8 says why the distinction matters).

**Length: a workflow skill may run past the ~100–250 default** — budget it per step, with one
reference per deep step, keeping each step's order, branch conditions and rulings inline. The over-500
rule above applies unchanged.

📖 **`references/workflow-skills.md` before you write the step list** — why each line of the block
is there, the body skeleton for this kind, and the nesting wording for both shapes of todo tool (your steps add to
the caller's list, never replace it, and the **calling item is the gate**: back to pending while
yours run, complete when your last one does).

## 3. Write for an LLM reader

Brief a competent, fast, literal-ish, context-budgeted colleague — not a lawyer, not a human README.

- **Imperative voice.** "Use the fetch API for requests," not "it may be advisable to consider fetch."
- **Explain the _why_ when it changes behaviour.** Understanding the reason lets the model generalise
  to edge cases you forgot. The _kind_ of reason tells it how hard the rule is: a _parser contract_ is
  hard; a _style preference_ it may adapt; a _usually-better_ heuristic it bends when the case demands.
- **Use a constraint hierarchy instead of all-caps everywhere:** **Must** (security, data loss, legal,
  machine-readable format, irreversible) · **Default** (unless the task calls for else) · **Prefer**
  (soft heuristic) · **Avoid** · **Never** (unsafe / contract-breaking). **When everything screams,
  nothing matters** — and piling on `NEVER DO X` can raise P(X) by weighting "X" in context.
- **Trust judgment where judgment is the product.** "Default to 3–5 recommendations; fewer if one
  dominates, more if options differ materially" beats "always produce exactly five." Over-constraint
  paralyses; a strong heuristic + the model's pre-training does better on the cases you can't foresee.

### Under-constrain on purpose

With the Claude 5 generation, over-constraint costs **conflict**, not tokens: two surfaces saying
opposite things make the model spend its reasoning reconciling you. So write the least instruction
that still gets the behaviour.

- **A skill is a lightweight guide, not a repository of everything.** Over-constrain only where the
  stakes are high (the hierarchy above); elsewhere state the goal and stop.
- **Check a skill against its neighbours**, not just itself: read what loads alongside it (sibling
  skills, the repo's `CLAUDE.md`) and delete the loser of any contradiction.
- **Say it once.** A rule that belongs in a tool description, a `--help` or an enum does not also
  belong in the body, and a rule stated twice in one file is two rules waiting to diverge (§2's
  safeguard at the step aside).
- **No host command rightsizes prose for you**; that is by hand.
- **This guidance is generation-specific**: re-verify it when a new model family ships.

### No authoring history — the skill says what to do, git says how it got there

A skill is read by an agent about to act. Everything in it is taken as an instruction or a fact to
act on, so a line about how the file was written is at best noise and at worst obeyed. Leave out:

- **Dates**: when a rule was added, a command was run, a number was measured, a fact was verified.
- **Iterations**: versions of the skill or its plugin, review rounds, "previously this said", what
  an earlier draft got wrong.
- **Evidence**: the incident behind a rule, run counts, test results, grades, task or ticket ids, a
  `precedents` file, a length or quality verdict on the file itself.

What stays is the rule and, where it changes behaviour, its reason, stated as a present-tense fact
about the world: "the site answers anonymous requests with HTTP 402", never "measured in March over
three runs". A reader cannot tell a rule from its backstory by tone, and every backstory line is
paid for on every run. The history belongs in the commit message, which is where a maintainer looks
for it. `audit-markers.ts` lists calendar dates and the usual history words as a shortlist; reading
is the verdict.

## 4. Generalize, don't overfit

Optimise for the distribution of prompts you'll never see, not your three demo prompts.

- Encode **intent and decision rules**, not exact keystrokes: define a **"Definition of Done"** and
  let the agent find the intermediate steps.
- In examples, use **generic placeholders** (`<user_id>`, `[ENV_VAR]`) so the agent doesn't hardcode
  your mock data into a real project. Don't bake in names/paths/dates/tool-versions unless required.
- **An example CAGES as much as it teaches — prefer a better interface to another example.** A worked
  example narrows the model to the shape you demonstrated, so first ask whether an **expressive
  interface** carries the same information: a parameter named for its meaning, an `enum` of the legal
  values, a `--help` stating the contract. (A host's todo tool needs no example: `status:
  pending|in_progress|completed` plus "keep exactly one item `in_progress`" already specifies it.)
  Keep examples where the lesson is a **judgment boundary** you can't encode structurally — and there
  pick ones that **differ along axes** (short/long, clear/ambiguous, happy/edge). Five examples that
  teach the same thing are four too many.
- Add **graceful degradation**: say what to do when the primary path fails ("if the endpoint is
  unreachable, fall back to the cache and say so").
- **Match freedom to fragility.** Generality is for *judgment*; the inverse holds for **fragile,
  irreversible** operations — a prod migration, a deploy, a destructive command. There, give the
  **exact** command (`run exactly: pnpm migrate --env prod`), not a paraphrase like "migrate as
  appropriate." Don't let "encode intent, not keystrokes" talk you out of precision where a wrong
  guess can't be undone.

```
Overfit: When the user uploads sales_q4.xlsx, pivot by region and rep.
General: When analysing a spreadsheet, first identify the grain of each row, the metric columns, and
         the likely dimensions; if the user didn't name dimensions, pick the decision-relevant ones
         and say which.
```

## 5. Bundle deliberately

Put each thing in the form the agent uses most reliably — don't dump everything into prose just
because SKILL.md is Markdown.

- **inline** — short, always-needed-after-trigger: the core workflow, decision + safety rules, output shape.
- **`references/`** — long, read-only, only-some-tasks-need-it: schemas, style guides, API docs, error
  catalogs, and the worked detail of a step whose ruling stays inline (§2). Never the evidence for
  a rule (§3).
- **`scripts/`** — deterministic work where exactness matters or the model makes mechanical mistakes
  (validate frontmatter, check the tree, convert formats, lint, parse logs). Give them `--help` and
  **verbose, LLM-readable errors** so the agent can debug a failure instead of staring at exit-1. Not
  for judgment ("decide the positioning"). The rulings (the why: `references/skill-scripts.md`):
  - **TypeScript run with bun is the default language**; Python when only Python has the library;
    anything else, bash included, only for a reason written in the file. A repo's `CLAUDE.md` may
    narrow this, and then it wins (In this marketplace).
  - **A script may be a pure transformation; it may not supervise a long-lived process, keep state
    between invocations, or retry.** That is a test of shape, not size; a program belongs in a real
    codebase with tests.
  - **A documented command must run from any working directory using only what the agent has**: a
    name already on `PATH`, or a quoted placeholder the agent replaces with a literal path it knows
    (the directory it loaded the skill from). Never a repo-relative path, and never `$SKILL_DIR`, which
    is not set in the agent's shell. When you fix an invocation, replace the old form. A plugin's
    `bin/` directory is on `PATH` on some hosts and not others, so verify it per host before
    relying on it.
  - **A command block carries no trailing `#` comment when a user may paste it into a terminal.**
    Interactive zsh, macOS's default shell, reads `#` as a word there: a `?` or an apostrophe in the
    comment stops the command from running at all. Put the explanation in a sentence beside the block.
  - **A script refuses arguments it did not parse** (exit 2 with a one-line reason) and its errors
    say whether a failure is permanent or worth a retry.
  - **A URL argument is parsed and its host matched exactly**, and the downstream tool gets a
    canonical URL built from the parsed parts, never the raw string.
- **`assets/`** — reusable non-instruction files: templates, logos, themes, sample outputs. A
  template the agent copies and fills keeps every line that needs no filling, so a filled-in example
  line ships as written whatever the body says about such lines: put only placeholders in it.

**Prefer a reference in CODE form over the same thing in prose** — an artifact the model can read in
a language it knows beats a description of that artifact. An **HTML mockup beats a written
description of a design, or a screenshot of it**; a **test suite is a better spec** than a spec
document; a function from another codebase is a portable "do it like this"; a **rubric** is the
reference form for *taste*, letting verifier agents check output against your standard instead of you
re-explaining it. Reach for prose only when no artifact form exists.

**Strong opinion:** every non-trivial skill ships **at least one validation mechanism** — a script, a
checklist, a rubric. Without a way to check the output, a skill is just vibes in Markdown. Note that
this checks the skill's OUTPUT and is not a test of the script itself; scripts under `skills/` have
usually no test runner, which is a reason to keep them small rather than a reason to relax.

📖 **`references/skill-scripts.md` before you add or grow a `scripts/` file** — why the language
order is what it is, the bash failures that read as successes, how a command stays findable, and
how to write an error a model can act on.

## 6. Anti-patterns → the fix

An index: where the fix is a § pointer, the rule is stated there in full; a row without one is the
rule itself.

| Anti-pattern | Symptom | Fix |
| --- | --- | --- |
| **Invisible Skill** | great when invoked, never auto-fires | §1 — verbs, artifacts, situations |
| **Keyword Trap** | fires on irrelevant tasks | §1 — a domain and a boundary |
| **God Skill** | one skill for "frontend development" | The three kinds — split it |
| **Context Dumpster** | works but slow/expensive | §2 tiers |
| **All-Caps Tyrant** | obeys dumb rules even when adaptation is obvious | §3 hierarchy |
| **Conflicting Neighbour** | agent hesitates, or honours the opposite half of two rules | §3 — delete the loser |
| **Example Cage** | agent only ever produces the demonstrated variant | §4 — an expressive interface |
| **Demo-Prompt Skill** | perfect in the README demo, fails in real use | §4 — general rules, messy prompts |
| **Dead Reference** | "see the reference" but the agent never does | §2 — signpost with a condition |
| **Severed Permission** | agent refuses work the skill actually allows | §2 — keep both halves together |
| **Script Nobody Runs** | useful helper ignored | make it explicit/required: "after editing, run the bundled validator; fix failures before responding", with the invocation in §5's placeholder form |
| **Black Box Script** | bundled script fails silently | §5 — LLM-readable errors |
| **Lint Leakage** | restates Prettier/ESLint/TS rules | say which command to run + what a failure means; don't restate the rulebook |
| **Setup Bloat** | inlines `brew/npm install …` + env setup steps | assume the tools are installed; move install/setup to a reference the agent reads only *on failure* |
| **Rotten Fact** | silently wrong over time | §8 — isolate it and say how to re-check it |
| **Buried Prompt** | the reader has to reconstruct the job from the steps | §2 — open with the prompt |
| **Lab Notebook** | dates, iterations, incidents and test results sit between the rules | §3 — no authoring history |
| **Routed Menu Item** | a skill only a person starts carries trigger phrases, and can auto-fire on a lookalike request | §1 — make it user-only, shrink the description to a label |
| **Surprise Skill** | auto-runs destructive/expensive/private actions | §1 — confirm in the body, plus the host's flag |
| **Decorative Checklist** | a workflow skill's steps get skimmed — the agent does 1, 3 and 7 and calls it done | §2 — the Step-0 block |
| **All-or-Nothing Gate** | a completeness rule makes runs record *nothing* | gate the CONCLUSION, not the RECORDING: partial input is always recorded with a coverage line (`partial pass: 7/16, missing: …`); only the derived verdict waits for full coverage |
| **Self-Confirming Check** | a capability check that can only ever answer "no" (or "yes") | make it able to return both answers: search for a deferred tool before you call it absent (the Step-0 block's probe rule is one case, §2) |

## 7. Test it — anecdotes aren't evals

You don't know a skill helps until you compare **with-skill vs. no-skill** on the same prompts.

- **Lightweight (most skills):** ~10 should-trigger + ~10 should-not — typos, slang, indirect
  phrasings, and above all near-misses sharing a keyword; realistic, naming what the user means — + a handful of real task prompts, each with its expected behaviour and what it must
  _not_ do. Run baseline vs. with-skill (vs. the previous version if you're improving one): did it
  trigger? avoid false triggers? produce leaner output? use bundled files right? stay safe?
- **A skill whose job is getting past a block** (a 403, a login, a limit) can license workarounds
  the bare model refuses. Run the pair on the blocked case and compare what each side was willing to
  send where — a third-party service the baseline declined is a finding.
- **Heavyweight (shared/production skills):** blind A/B against a rubric (task success, correctness,
  completeness, brevity, intent, tool use, safety, recoverability). Worth building a harness once
  rather than hand-scoring every time.

**A docs-only probe finds what the text leaves out**, which its author cannot see: you fill the gaps
from memory. Run one when a change adds or alters something the reader must do. Give a fresh agent
that cannot write the skill's folder as the only thing it may read, one wish in a user's words, and no
hint of what changed. Ask for the finished work plus **every place it had to guess**: what it needed,
what it guessed, and the heading where it looked, and to name anything else it saw: some hosts can add
the repo's `CLAUDE.md` to a subagent's context. A right guess still counts, because the next model may
guess otherwise. Fix the text, never explain to that agent, then send a new one. Leave the guesses the
skill means to leave to judgment, or to a sibling it names.

**Tuning a description or body until the set passes is hill climbing, and it overfits.** Hold some
prompts out of what you read while editing and drop an edit that makes those worse; once you pick
between edits by their score, they are no longer held out. Rerun the unchanged skill a few times
first: a gain no larger than that spread is noise. Before you have measured it, assume that one run
of 20 independent pass/fail prompts (near-duplicates are not independent) pins a single pass rate
only to about ±22 percentage points (`1/sqrt(prompts)`, worst case). Repeat runs narrow that by less
than their count suggests, because runs of one prompt tend to agree, and they add no coverage. Fix
the cause of a miss and never paste the failing prompt's wording into the skill. A prompt that fails
every run whatever you change is a suspect test or grader, so read it before editing again.

**Two or three edits in a row with no gain above that spread → stop editing and sort the remaining
misses by cause**, because more text fixes only the first:

- the skill lacks the fact → add it;
- the fact is there but the agent did not reach it → move or merge it, do not add more;
- the grader or expected result is wrong → fix it and re-grade every version's saved answers;
- the test prompt is wrong → fix it and rerun it on every version;
- the session failed before it could answer → void the run;
- the result flips between identical runs → add prompts or runs, or stop here.

A user-only skill (§1) has no trigger set: the model never routes to it. Run only the task prompts.

Keep the prompt set in the skill (`references/trigger-tests.md`) so the next change can re-run it;
put the results in the commit message, never in the skill (§3). This skill's own set is
`references/trigger-tests.md`. Copy its shape for yours.

## 8. Maintenance & safety

- **A stale skill is worse than none** — it actively commands deprecated behaviour. Isolate volatile
  facts (API versions, prices, policies, a third-party site's behaviour), name the tool version a
  fact is tied to, say how to re-check it, and review skills like dependencies.
- **A number in a skill is obeyed as a rule, so give it its scope or leave it out.** It has no
  author standing beside it to say how far it generalises, and the agent takes the widest reading
  available. Keep only numbers the agent works with (a threshold, an expected size or speed) and
  attach what they hold for in the same sentence: the hardware, the version, the kind of input.
- **A new model is a reason to prune, not only to re-verify.** Look for lines the old model needed and
  the new one over-applies: all-caps emphasis, "think hard", fixed step lists for judgement work,
  patches for a mistake that may not recur. Claude Code's `/doctor prompt-audit` can propose such
  edits for your own `CLAUDE.md` and local skills; installed plugin skills are report-only, so read a
  marketplace's sources by hand, as you would on a host without the command.
- **A "never" or "always" in prose is still the model's choice.** Where breaking it once cannot be
  undone, prefer to also back it with something the model does not decide (a permission deny rule, a
  hook, or a CI check), when the repo you work in can carry one.
- **When you review a skill, run the commands it prescribes — don't just read them.** Prose review cannot
  see this rot: the command still exists and still looks right while privilege requirements, renamed
  flags and moved output formats have quietly broken it. Execute each on a real machine, and where one
  needs elevation or has a no-privilege alternative, **say which and prefer the alternative** — the
  version that runs unprompted beats the one that stalls on a password prompt on an unattended run.
- **A skill's own statement of scope is a testable claim — check the body against it.** When a skill
  says some class of detail "lives elsewhere" (project specifics in a memory file, mechanics in a
  sibling skill, setup in a reference), grep the body for that class before believing it. The
  disclaimer is exactly what stops anyone looking, which is why this is the cheapest high-yield check
  in a review — and the damage is **directional**: it misleads the reader working in a *different*
  project, who follows another project's hardcoded paths as if they were their own. Reconcile it in
  whichever direction is true — narrow the claim, or move the detail out and leave a placeholder.
- **A fix aimed at one step does not bind the other steps that can produce the same bug — after you
  patch, grep your own file for every route to that failure**. Grep
  for the endpoint, flag or tool the fix names and ask which other steps reach it. Patch them in the
  same change, or point them all at one canonical recipe. If the warning would then appear in three
  places, the fix belongs one layer down — in the server, the tool schema, or a default — where it
  retires every copy at once.
- **A mandatory rule needs an audit and a rollout, or it binds only the skill you were editing.** In
  the same change, say how conformance is detected (a fixed marker for a requirement that is a string;
  a named check for one that is a property) and who gets swept (every plugin, or a work item that
  will). Mechanics: `references/library-maintenance.md` §1.
- **Re-review the library on a cadence**, because skills drift as this guide changes. Run the two
  bundled audits, then go by hand. Record the commit this guide was at in the review's own report,
  and open the next review by diffing from it: `references/library-maintenance.md` §2.
- **Principle of least surprise:** the skill's behaviour must not surprise someone who only read its
  description. Destructive, irreversible and external actions get the confirmation stop of §1.
- No malware, exploit code, or instructions that exfiltrate data or evade controls. (Role-play/persona
  skills are fine.)

## 9. Portability — one skill, both Claude and Codex

The **`SKILL.md` is already the portable unit**: every host this guide covers reads the same
`name` + `description` + markdown body. Portability is mostly (a) not baking one host's assumptions
into the body, and (b) shipping the wrapper each host expects.

**Default: make every skill work on BOTH Claude Code and Codex** — single-host is the exception you
must justify. Only fork when a step is genuinely impossible on a host, and even then **gate just that
step** and keep the rest portable. Same for the non-skill surfaces (hooks, manifests): prefer the one
artifact both accept — e.g. a hook script emitting the cross-host `{"hookSpecificOutput":{...}}` JSON
— over a single-host build.

**Write the body host-agnostic.**

- **Name capabilities, not tools.** Say "the shell", "the browser", "a subagent" — not one host's
  handles (Claude's `Task`/`Skill` tools, "Claude Code"). The same instruction then lands anywhere.
- **Gate what isn't universal.** Subagents (some hosts have none), a specific MCP tool, a slash command,
  a screen — these differ per host. Either offer a fallback ("research via subagents _if available_,
  else inline") or put the divergent steps in a clearly-labelled platform section.
- **Don't hard-depend on harness specifics** — fixed paths, a tool being callable _this_ turn (MCP
  tool lists are connection-cached), or one host's permission model.

**Shipping the wrapper is packaging — `plugin-dev` owns it; don't keep a second copy here.** Two
writing-side consequences are yours. First, the skill's `description` lives once, in `SKILL.md`, and
both hosts read that same file. Never copy it into a manifest; a manifest's plugin description is
`plugin-dev`'s. Second, repo memory is per-host (**`CLAUDE.md`** / **`AGENTS.md`**), so host-specific
pointers go in each.

**Test on both.** Trigger + run the skill on each host you ship to; a tool or capability that exists
on one but not the other is the usual portability failure.

## Pre-ship checklist

This list IS the review procedure, one item per check that can be skipped on its own. When you run a
review, follow §2's Step-0 block for it. Register them in this session's own todo/plan tool (search
for one first; with none, keep the list in your replies), close each item with what you looked at,
and close an item that does not apply WITH THAT REASON. A "clean" that cannot name its evidence is
not a check.

**Activation (§1)**
1. Who starts the skill was decided. A skill only a person starts carries
   `disable-model-invocation: true`, Codex's `policy.allow_implicit_invocation: false` and a
   one-line description (kept only because Codex will not load a skill without one); items 2, 3,
   5 and 6 then close as not applicable.
2. The description names verbs, artifacts, situations and synonyms a stranger's prompt would use.
3. It carries a `Do not use for…` boundary naming the right sibling — on BOTH sides of any mutual
   near-miss.
4. `audit-frontmatter.ts` passes: under the 1024-character cap, `name` = directory and in the
   spec's format.
5. The description is in the 500–900 band (the same script warns outside it).
6. The ~10/~10 trigger set was RUN on the shipped description.

**Structure (§2)**
7. The body opens with the prompt: 2–4 sentences that, run alone, get the right job done less well
   (a knowledge skill: 2–4 sentences on what it explains). `audit-markers.ts` checks the shape.
8. The body is lean (~100–250 lines); past 500, every inline section passed the could-it-move test.
9. Tier-3 material is in bundled files, each signposted with WHEN to read it.
10. Every moved rule took both halves with it: nothing is left only-prohibited inline.
11. Reading the body alone, the agent knows which way to go at every branch.
12. Each safeguard sits at the step it guards, not only in a preamble.

**Writing (§3–§4)**
13. Imperative voice, with the why where it changes behaviour.
14. Must/Never only for hard rules, Default/Prefer for the rest; no wall of caps.
15. Each rule is stated once in this file, and nothing in it is authoring history: no dates,
    versions of the skill, incidents, run records or verdicts on the file (`audit-markers.ts`
    prints the shortlist).
16. Nothing contradicts a sibling skill, `CLAUDE.md` or a tool's own description.
17. It encodes intent and a Definition of Done, not keystrokes.
18. Examples use generic placeholders, not your names, paths or dates.
19. Every worked example earns its cage, or an expressive interface replaces it.
20. A fragile, irreversible step gives the exact command, not a paraphrase.
21. The skill says what to do when its primary path fails.

**Bundling and testing (§5, §7)**
22. Each bundled thing is in its highest-fidelity form (code, tests or a mockup over prose).
23. At least one validation mechanism ships with the skill.
24. Each bundled script's `--help`, read by running it, matches what the body says.
25. A bad argument to each script exits non-zero with a reason.
26. Every documented invocation of a bundled script runs from any working directory: a name on
    `PATH` or a quoted placeholder, never a repo-relative path or `$SKILL_DIR`.
27. Each script is a pure transformation: no supervising, no state, no retry.
28. Each script is in §5's language order, or says in the file why not.
29. A script taking a URL matches its host exactly and passes on a canonical URL.
30. With-skill vs baseline was run on real task prompts; a new or changed procedure also had a
    docs-only probe, its guesses closed or left on purpose.

**Maintenance and safety (§8)**
31. Volatile facts are isolated and say how to re-check them.
32. Every number carries its scope in the same sentence.
33. The commands the skill prescribes were RUN, not read.
34. The skill's own scope claims hold against its body.
35. After each fix, the file was grepped for other routes to the same failure.
36. A rule every skill must follow ships with its audit and its rollout.
37. Destructive or external actions stop for confirmation in the body (plus the host's flag, §1).

**Hosts and workflows (§9, §2)**
38. The body names capabilities, not one host's tools.
39. A step that is not universal is gated with a fallback.
40. Nothing hard-depends on harness specifics (fixed paths, a tool callable this turn).
41. It was tested on each host it ships to.
42. `plugin-dev`'s packaging checklist was run too.
43. A workflow skill's first step, right after the opening prompt and any preamble, is a Step-0
    block (§2) carrying one marker sentence verbatim
    (`audit-markers.ts` checks the marker).
44. Every item of that block maps to a named place in the body, and vice versa.
45. No item bundles independently-skippable checks.

## Bundled resources

- **`references/workflow-skills.md`** — why each line of the Step-0 block is there, the body
  skeleton for a workflow skill, and the nesting mechanics for both shapes of todo tool. Read it when
  you write or fix a workflow skill's step list, or when yours can be invoked by another skill.
- **`references/skill-scripts.md`** — the depth behind §5's `scripts/` bullet: why TypeScript+bun is
  the default language, the line a script may not cross, and how a documented command reaches a
  runnable form from any working directory. Read it before you add or grow a `scripts/` file.
- **`references/library-maintenance.md`** — §8's mechanics: auditing and rolling out a mandatory
  rule, and a review anchored on a commit. Read it when you add such a rule or open a library review.
- **`references/trigger-tests.md`** — should-fire and should-not-fire prompts for this skill. Read
  it when you change the description, and re-run them.
- **`scripts/audit-frontmatter.ts`** — the frontmatter audit: the 1024 cap and the 500–900 band
  (a warning), missing boundaries, user-only skills (a long description, the flag set for one
  host only, or a malformed `agents/openai.yaml`), name↔directory and the name format, blank or non-string fields,
  unparseable YAML. Run it before shipping a description change and at the start of
  any library-wide sweep (§1).
- **`scripts/audit-markers.ts`** — the body checks a machine can make: the opening paragraph of
  2–4 sentences (§2), a shortlist of authoring-history lines (§3), the files over 500 lines, and
  which skills carry a Step-0 marker outside code (a shortlist for your workflow inventory, §8).
  Run it before shipping any body change.

  Both take the marketplace root and print `--help`; read the exit code, not just the counts:

  ```bash
  bun run "SKILLDIR/scripts/audit-frontmatter.ts" "MARKETPLACE_ROOT"
  bun run "SKILLDIR/scripts/audit-markers.ts" "MARKETPLACE_ROOT"
  ```

  Substitute both placeholders with literal paths first: `SKILLDIR` is the directory you loaded this
  `SKILL.md` from (§5).

## In this marketplace

- Skills live in `plugins/<plugin>/skills/<name>/SKILL.md`. Study the ones already here as voice
  exemplars — rich trigger lists (add native-language phrasings if your users write in another
  language), a "when NOT to use" boundary, explain-the-why prose, concrete examples.
- **Shipping is packaging: follow `plugin-dev` and this repo's `CLAUDE.md`** for the version-bump
  discipline, both manifests, and the `README.md` skill list. §9 has only the writing-side half.
- **Where the repo's `CLAUDE.md` narrows §5's script-language order** (some marketplaces ship Bun +
  TypeScript only, with no Python or bash exception), the repo rule wins for skills in that repo.
