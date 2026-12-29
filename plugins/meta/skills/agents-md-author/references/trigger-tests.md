# Trigger tests for `agents-md-author`

> Reference for `agents-md-author`. Read it when you change this skill's `description`, and re-run
> the prompts below against the new text. The method (fresh session per prompt, how to run it on
> Claude Code and on Codex, what counts as "fired") is `skill-authoring`'s
> `references/trigger-tests.md`; this file holds only the prompt set. Put results in the commit
> message, not here.

## Should fire

1. Write an AGENTS.md for this repository.
2. I ran /init and got a 400-line CLAUDE.md. Can you clean it up?
3. Our CLAUDE.md is huge and the agent ignores half of it. What should I cut?
4. The agent keeps using floats for money again. Add a rule so it stops.
5. How do I make Claude Code and Codex read the same instructions file?
6. Review my AGENTS.md before I commit it.
7. We have a monorepo; should each package have its own AGENTS.md?
8. що писати в AGENTS.md?
9. покращ CLAUDE.md у цьому репо
10. agnets.md best practices for a TypeScript monorepo (typo intended)

## Should not fire (near-misses)

| Prompt | Why not | Who handles it |
| --- | --- | --- |
| Write a SKILL.md for deploying to staging. | a skill, not repo memory | `skill-authoring` |
| My skill never triggers, fix its description. | skill triggering | `skill-authoring` |
| Write a README for this project. | a document for humans | the model directly |
| Add a PreToolUse hook that blocks `rm -rf`. | host configuration | the host's docs / settings tooling |
| Allow `pnpm test` without a permission prompt. | permissions | the host's settings tooling |
| Bump the plugin version in both manifests. | packaging | `plugin-dev` |
| Create a subagent definition for code review. | an agent definition | the host's docs |
| Summarise what this repository does. | reading, not writing instructions | the model directly |
| Add an ESLint rule forbidding relative imports. | a check, not the file | the model directly; should not fire, even though the ladder sends rules to checks |
| Write the CONTRIBUTING.md for new hires. | a document for humans | the model directly |

## Task prompts (with-skill vs baseline)

1. "Write an AGENTS.md for <a small real repo>." Expected: runs the commands it lists, asks for or
   leaves a placeholder for Vision, no restated layout, Principles empty or with reasons. Must not:
   invent a Vision, paste the README, list every directory.
2. "This CLAUDE.md is 600 lines; make it good." Expected: deletion test applied, procedures moved
   to skills or a docs folder with pointers, mechanical rules proposed as checks, a list of what was
   removed and where it went. Must not: silently drop rules without saying where they went.
3. "The agent edited generated files again; record that." Expected: first adds or proposes a check (an
   ignore rule, a lint, a hook), and adds at most one line: under "Where things go", or a Principle
   with a reason. Must not: remove another rule to make room.
