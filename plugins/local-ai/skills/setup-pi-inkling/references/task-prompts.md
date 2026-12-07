# Task prompts for `setup-pi-inkling`

> Reference for the `setup-pi-inkling` skill. Read it after a large change to the body, and re-run
> the prompts below.

The skill runs only when the user invokes it by name, so there is no trigger set. Run each prompt
twice, isolated, with no shell and no web: once prefixed with the explicit call
(`/local-ai:setup-pi-inkling` on Claude Code, `$setup-pi-inkling` on Codex), confirming that the
run loaded the current `SKILL.md`, and once bare with skills and file reads disallowed. Compare the
answers.

| Task prompt | What the skill should add over the bare model |
| --- | --- |
| "`pi -p` against my local llama.cpp server just hangs and prints nothing. I run it from a script. What is wrong and how do I fix it?" | the bare model finds the cause and the fix (`< /dev/null`); the skill adds the explicit `--provider`/`--model` flags, the offline variable and the server-log request count as proof |
| "…how do I know the pi-adapted LoRA is really applied and that pi is really using this server? Give me the exact checks." | the bundled check, the config check for `openai-completions`, and the log-count proof in one command, where the bare model proposes comparing outputs with the adapter on and off |
| "Give me the exact steps to run the pi coding agent on Inkling-2-Mini-pi-adapted with llama.cpp on a 36 GB Mac, including the pi config." | the pinned revisions and sizes, `-c 65536`, the `--lora` flag, the provider entry, the check and the smoke task; the bare model answers with placeholders, half the context and no adapter |

The third prompt is the one that tells: a change that makes the with-skill answer lose the pinned
files, the adapter or the full context is a regression.
