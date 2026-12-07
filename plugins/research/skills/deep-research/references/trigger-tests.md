# Trigger tests for `deep-research`

> Reference for the `deep-research` skill. Read it when you change this skill's `description`, and
> re-run the prompts below against the new text. The near-misses aim at what shares its words: the
> host's own single-agent research, a quick lookup, a code second opinion, and the sibling research
> skills (`watch-video`, `read-twitter`, `fetch-web-sources`, `link-rot-checker`).

Run each prompt in a fresh session with the marketplace installed, and note whether this skill
loads. A prompt passes when the result matches the column it is in.

**How to run it.** A fresh `claude -p` per prompt from an empty directory, with `--plugin-dir` on the
working tree, `--max-turns 2` (the first turn is often a lookup, not the routing decision), MCP servers
cut off (`--strict-mcp-config` with an empty config), and the shell, file writes, web, subagents and
workflows disallowed. **This skill needs a browser, so the session must SEE one**: pass `--chrome` and
disallow every browser tool except the read-only browser listing. Without a visible browser the model
correctly declines to load a browser-only skill, and the run measures the harness instead of the
description. "Fired" = a `Skill` call naming this skill.

**On Codex** there is no per-run plugin directory, so a run measures the INSTALLED copy: run the
same prompts in fresh Codex sessions only once the installed copy carries this exact description
(diff it against the working tree first), with a signed-in browser available to it. A Claude Code
run says nothing about Codex routing.

## Task prompt

"have several AIs debate whether we should rewrite the backend in Rust", with a browser visible.
Expected with the skill: it loads on the first turn and registers every Step-0 item before any
browser call. Expected without it (the skill tool disallowed): the run never considers outside
models and argues both sides itself as one model. Do not run a full council as a test: it spends the
user's paid quotas.

## Should fire

| Prompt | What it exercises |
| --- | --- |
| "get a second opinion from ChatGPT and Gemini on whether I should refinance now" | the explicit multi-model ask |
| "ask other models whether this migration plan is sound" | "other models" without vendor names |
| "cross-check this claim with other AIs: intermittent fasting extends lifespan" | cross-check |
| "run a council on which vector database to pick for 50M embeddings" | the word "council" |
| "I want ChatGPT's and Gemini's take on this contract clause" | vendors named, no verb "research" |
| «зроби рісерч з іншими моделями: чи варто переходити на Kotlin Multiplatform» | native-language ask |
| «спитай інші моделі, що вони думають про цей бізнес-план» | native-language "ask other models" |
| "do a deep research with ChatGPT deep research and Gemini deep research on heat pumps for an old house" | vendors' DR modes named |
| "have several AIs debate whether we should rewrite the backend in Rust" | debate / several AIs |
| "deep research this: is a 4-day week viable for a 20-person agency?" | the bare "deep research" ask — the skill fires to OFFER the council |

## Should NOT fire

| Prompt | Why not — and what should fire instead |
| --- | --- |
| "what's the capital of Australia?" | a quick factual lookup |
| "review this function for bugs: function add(a, b) { return a - b }" | a review of code in front of you, by this agent |
| "summarise this YouTube talk: https://youtu.be/8kN2mQx4vTs" | a video → `watch-video` |
| "read this tweet: https://x.com/example_user/status/1856203317452990112" | an X post → `read-twitter` |
| "fetch this article and summarise it: https://example.com/post" | one web page → the host's own fetch (`fetch-web-sources` only if that fails) |
| "check which of these 30 listing links are still alive" | dead links → `link-rot-checker` |
| "write me a ChatGPT prompt for summarising meeting notes" | prompt writing, not research |
| "what's the difference between GPT and Gemini?" | a question ABOUT the models, not one put to them |
| "log in to my ChatGPT account and export my chat history" | account admin, not a council |
| "search the web for today's EUR/USD rate" | a live lookup |
