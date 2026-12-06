# Baseline runs for `setup-pi-inkling`

> Reference for the `setup-pi-inkling` skill. Read it when you change the body and want to know
> what the skill adds over the bare model, and re-run the task prompts below after a large change.

This skill runs only when the user invokes it by name (`disable-model-invocation: true` on Claude
Code, `policy.allow_implicit_invocation: false` in `agents/openai.yaml` on Codex), so its
description is a one-line label and there is no trigger set to run. Until 2026-12-06 the skill
was model-invocable and carried a trigger set; those runs describe a description that no longer
exists and were removed with it.

## With the skill and without it

Run 2026-12-04
and again 2026-12-05 against the body of those days, on Claude Code (claude-fable-5-2,
isolated, `--max-turns 4`, no shell and no web), with the same outcome both times:
each task prompt once with the skill available and once with skills and file reads disallowed.
What the skill changed in the answer:

| Task prompt | Without the skill | With the skill |
| --- | --- | --- |
| "`pi -p` against my local llama.cpp server just hangs and prints nothing. I run it from a script. What is wrong and how do I fix it?" | found the same cause and fix (`< /dev/null`) | the same fix, plus the explicit `--provider`/`--model` flags, the offline variable and the server-log request count as proof |
| "…how do I know the pi-adapted LoRA is really applied and that pi is really using this server? Give me the exact checks." | named `/lora-adapters` and the scale, proposed comparing outputs with the adapter on and off, and said to watch the server log | the bundled check, the config check for `openai-completions`, and the log-count proof in one command |
| "Give me the exact steps to run the pi coding agent on Inkling-2-Mini-pi-adapted with llama.cpp on a 36 GB Mac, including the pi config." | said it did not know the model and gave placeholders: an older pi package name, a placeholder repository and quant, a 32 768 context, no `--lora`, and no check beyond listing the models | the pinned revisions and sizes, `-c 65536`, the verified provider entry, the check and the smoke task |

Two runs per cell. On the first two prompts the bare model reached the same diagnosis by hand, and
the skill added the one-command check and the `openai-completions` requirement. The third is
where it matters: without the skill the answer had no pinned files, no adapter and half the
context.
