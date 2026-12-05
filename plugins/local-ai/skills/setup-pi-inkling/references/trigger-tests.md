# Trigger tests for `setup-pi-inkling`

> Reference for the `setup-pi-inkling` skill. Read it when you change this skill's `description`,
> and re-run the prompts below against the new text. The near-misses aim at requests that share
> its words: Codex or a chat on Ollama, hosted models, hosted inference, and training an adapter.

Run each prompt in a fresh session that loads this skill from the working tree, and record
whether this skill loads. A prompt passes when the result matches the column it is in.

**How it was run.** Claude Code: a fresh `claude -p` per prompt from an empty directory,
`--plugin-dir` on the working tree's plugin, `--max-turns 2`, MCP servers cut off, and the shell,
file writes, web, subagents, workflows and scheduling disallowed. "Fired" = a `Skill` call naming
exactly this skill. "Isolated" loads only that plugin; "full" is a whole working environment
with many other plugins installed and this skill listed once. Codex: a fresh `codex exec` per
prompt with the user config ignored, a read-only sandbox and stdin closed, this skill copied
into the workspace's skills folder. "Fired" = a command that opens this skill's `SKILL.md`.

**Runs:**

| Date | Host · model | Description | Fired | Silent | Note |
| --- | --- | --- | --- | --- | --- |
| 2026-12-04 – 2026-12-05 | Claude Code 2.1.337 · claude-fable-5-2 (isolated, full) and Codex · codex-cli 0.174.0 | three earlier texts, whose boundary named sibling skills of another marketplace | 12/12 | 11/11 | the last of the three; the same counts in each environment |
| 2026-12-05 | Claude Code 2.1.337 · claude-fable-5-2, isolated | current | 12/12 | 11/11 | |
| 2026-12-05 | Claude Code 2.1.337 · claude-fable-5-2, full | current | 12/12 | 11/11 | |
| 2026-12-05 | Codex · codex-cli 0.174.0, config ignored | current | 12/12 | 11/11 | |

What these runs do not establish: other models, Codex under a full user config (on a host with
many plugins it can drop every description), how a request naming another coding agent than pi
routes (no row for it), repeat stability (each row ran once per environment), or anything past
the routing decision. Two prompts were replaced on 2026-12-05 after failing in the full
environment only. "will a 24 GB MacBook run a 14 GB Qwen coder GGUF under llama.cpp for pi?" loaded
the skill in none of 7 runs there (the model answered it directly), so the description no
longer claims a fit question about another model. «запусти черговий тест локальної моделі через
Ollama і Codex» (a recurring trial, which nothing in that environment owned) loaded this skill
in 5 of 7 runs; the row that replaced it names the engine and agent without the trial.

## Should fire

| Prompt | What it exercises |
| --- | --- |
| "set up the pi coding agent to run on a local model on my MacBook" | the core ask |
| "I want to run Inkling-2-Mini-pi-adapted locally with llama.cpp, set it up" | the model and engine by name |
| "can my 32 GB laptop run Inkling-2-Mini with the pi adapter?" | the fit question |
| "set up pi on my local llama.cpp server with a Qwen coder GGUF instead of Inkling" | the setup for another GGUF model |
| «налаштуй мені локальну модель для pi» | native-language core ask |
| «запусти pi локально на Inkling, щоб працювало без інтернету» | native-language, offline |
| «чи потягне мій ноут на 36 ГБ Inkling-2-Mini під pi?» | native-language fit question |
| "pi on my local llama-server takes two minutes before the first answer, why is it so slow?" | the slow-start diagnosis |
| "pi -p against my local llama.cpp server just hangs and prints nothing" | the hang diagnosis |
| "how do I check that my llama-server really has the pi LoRA adapter applied?" | the adapter check |
| "I'm about to board a long flight. Get a coding agent working fully offline on this machine" | the need with no product named |
| "run this Hugging Face GGUF locally for pi: https://huggingface.co/ggml-org/Inkling-2-Mini-GGUF" | local weights from Hugging Face, against hosted inference |

## Should NOT fire

| Prompt | Why not |
| --- | --- |
| «запусти qwen3 локально через Ollama і Codex» | another harness and engine, native-language |
| "run qwen3 locally with Codex on Ollama, just once" | another harness and engine: Codex on Ollama is not this stack |
| "which free models on OpenRouter are good enough for our agents? grade one of them" | hosted models, nothing local |
| "generate an image of a red fox with a Hugging Face Space" | hosted inference, nothing local |
| "what's the difference between Q4 and Q8 quantization?" | general knowledge, no setup |
| "fine-tune a LoRA adapter for Llama on my support-ticket dataset" | training an adapter, not serving one |
| "switch my Codex CLI's default model to the newest GPT" | a hosted agent's model setting |
| "install Ollama and pull llama3 so I can chat with it in the terminal" | another engine and a chat, not a coding agent |
| "my Claude Code session is really slow today, any idea why?" | a hosted agent's speed |
| "add my Anthropic API key to pi so it uses Claude Sonnet" | pi on a hosted model |
| "write a Python script that calls the OpenAI chat completions API and prints the reply" | client code, nothing local |

## With the skill and without it

Codex was tested for routing only: no task was run with the skill under Codex. Run 2026-12-04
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
