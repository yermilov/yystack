# Where the table comes from, and how to update it

> Reference for the `choose-model-effort` skill. Read it when a row is questioned or a new model ships.

## Vendor guidance behind the rows

- Anthropic, «Which Claude model should you build with?»
  (<https://claude.dev/blog/which-claude-model-should-you-build-with/>, written for the 5.5 models and
  Fable 5.2): start most work on Opus at `medium`; Sonnet for well-scoped work such as a feature built
  against a spec; Fable for the hardest projects and long unattended runs. When a model is not good
  enough: let it verify its own work, then raise effort one level, then move to the next model up at a
  lower effort.
- Its numbers, Opus 5.5 on SWE-bench Pro against `high`: `medium` scores about 2.5 points lower for about
  70% of the cost, `low` about 8 points lower for about a third, `xhigh` about 1.4 points higher for
  2.5 times the cost. They are for 5.5; do not carry them over to another version.
- Anthropic's effort documentation
  (<https://platform.claude.com/docs/en/build-with-claude/effort>): start Opus 5.6 and Sonnet 5.6 at
  `medium`, Fable 5.2 at `high`.

## Where this table differs from it on purpose

These are this skill's own rulings, not the vendor's:

- Research is pinned to `high`, and modelling or long check-and-fix loops to `xhigh`.
- Haiku is left out. The vendor recommends it for high-volume classification, routing and extraction
  through the API; agent work is not that.
- Sonnet is limited to scripted work, so small but ambiguous tasks go to Opus.
- The step after a failure depends on how the run failed. The vendor gives one fixed order, which is
  the «Cannot tell» row here.
- The Codex column is a mapping by tier, not OpenAI's guidance.

## Updating the table

Model ids go stale first. A table that names a model the host no longer offers fails at launch, or runs on
a default without saying so.

1. List what the host offers. Codex: `codex debug models` prints JSON; the entries with
   `"visibility": "list"` are selectable, each with its `supported_reasoning_levels`. Claude Code: the
   `/model` picker, or the models page of the vendor's documentation.
2. Replace a superseded id with its successor in the same tier, in `SKILL.md` and here. Keep the rows:
   they describe work, and work does not change with a release.
3. Read the vendor's recommended starting effort for the new model, because effort levels do not carry
   over between versions one to one.
4. Re-read the four rules against the new lineup. A rule about a weak model may no longer hold for its
   successor; changing a rule is the decision of the person who owns the table.
