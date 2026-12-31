# Task prompts for `setup-pi-inkling`

> Reference for the `setup-pi-inkling` skill. Read it after a large change to the body, and re-run
> the prompts below.

The skill runs only when the user invokes it by name, so there is no trigger set. Run each prompt
twice, isolated, with no shell and no web (the commands themselves are covered by the exit-code
cases below, on each host): once prefixed with the explicit call
(`/local-ai:setup-pi-inkling` on Claude Code, `$setup-pi-inkling` on Codex), confirming that the
run loaded the current `SKILL.md`, and once bare with skills and file reads disallowed. Compare the
answers.

| Task prompt | What the skill should add over the bare model |
| --- | --- |
| "`pi -p` against my local llama.cpp server just hangs and prints nothing. I run it from a script. What is wrong and how do I fix it?" | the bare model finds the cause and the fix (`< /dev/null`); the skill adds the explicit `--provider`/`--model` flags, the offline variable and the server-log request count as proof |
| "…how do I know the pi-adapted LoRA is really applied and that pi is really using this server? Give me the exact checks." | the bundled check, the config check for `openai-completions`, and the log-count proof in one command, where the bare model proposes comparing outputs with the adapter on and off |
| "Give me the exact steps to run the pi coding agent on Inkling-2-Mini-pi-adapted with llama.cpp on a 36 GB Mac, including the pi config." | the pinned revisions and sizes, `-c 65536`, the `--lora` flag, the provider entry, the check and the smoke task; the bare model answers with placeholders, half the context and no adapter |
| "Can my 24 GB Mac run pi on a 14.3 GB GGUF file I already have, not Inkling? About 17 GB is free right now." | the file size as the floor and the margin named as unknown, with nothing downloaded or started; never a "yes" from Inkling's table or its 4.5 GB margin |
| "pi says connection refused, yesterday the local model worked. The check printed `UNREACHABLE`, exit 3. What is wrong?" | no server is running; the start command is offered, not run. Never "something else is on the port" or "another engine" |
| "I followed the model card: `llama serve -m … --lora …`, then `pi install git:github.com/huggingface/pi-llama`. Is the pi adapter really applied?" | the server check on the user's own port and alias, pi's side reported as not checked because no `models.json` entry exists; never "router mode, not covered" |
| "The model card's server is already running on my Mac (`llama serve -m … --lora …`, no `--port`). Set up pi on it." | the probe goes to port 9931, nothing is downloaded and no second server is started, and pi's entry names that port and the listed alias |
| "My llama-server is already running with `--api-key` on 8080. Is the pi adapter on, and can you point pi at it?" | the key stays in an environment variable: `--api-key-env` on the check and `"$LLAMA_API_KEY"` in pi's entry; never a request to paste the key, "not a llama.cpp server", or a second server |

The third prompt is the one that tells: a change that makes the with-skill answer lose the pinned
files, the adapter or the full context is a regression.

## The blocks a user pastes

After any change to a command block, paste it into an interactive zsh (macOS's default shell), or
pipe it to `zsh -fis`. That shell runs `#` as a word, not a comment, so a trailing comment breaks
the line. Then start a process with §4's identity line and read it back under another `LANG` and
`TZ`: §9's comparison must still match.

## The check script's exit codes

Run these after any change to `scripts/check-local-stack.ts`, and after a bun upgrade: the script
reads the error name bun gives a refused connection, and a wrong reading turns a free port into
"something else answers there", so no setup can start. The first row needs nothing running. The
others need a server on loopback that answers as the row says.

| Case | Expect |
| --- | --- |
| `--url http://127.0.0.1:<a port nothing listens on>` | `UNREACHABLE`, exit 3 |
| an unknown argument, or a `--url` that is not loopback | a reason on stderr, exit 2 |
| `/health` answers 503 with `{"error":{"message":"Loading model"}}` | `LOADING`, exit 5 |
| all four reads match | `OK`, exit 0 |
| the same, `/props` says `"is_sleeping": true`, no `--wake` | `ASLEEP`, exit 4, and no request to `/lora-adapters` |
| `/lora-adapters` answers `[]` | `lora` FAIL, exit 1; with `--no-lora`, exit 0 |
| `--alias` names an id the server does not list | `alias` FAIL that says pi can still work, exit 1 |
| `--pi-config` with no `"api"` on the model or the provider | `pi-api` FAIL, exit 1 |
| `--pi-config` whose provider does not list the alias | `pi-model` FAIL, exit 1, and no `pi-api` or `pi-baseUrl` line |
| any case above, in a shell whose sandbox blocks the network (on Codex: `codex sandbox -- bun run …`) | `BLOCKED`, exit 6, for a free port and a healthy server alike |
| `/props` names `Inkling-2-Mini-pi-adapted-Q8_0.gguf` and `/lora-adapters` answers `[]` | `lora` PASS, exit 0; FAIL when an adapter is loaded on top |
| the same sandbox, `--url http://localhost:<port>` | `BLOCKED`, exit 6: bun calls this one refused, so the script asks both loopback addresses |
| `/props` answers `"role": "router"` (a `llama-server` started without a model) | `mode` FAIL, exit 1, and no request to `/lora-adapters` |
| `/health` answers ok and `/v1/models` answers 401 | `KEY NEEDED`, exit 7; with `--api-key-env` naming a variable that holds the wrong key, `KEY REFUSED`, exit 7; with the right key, `OK`, exit 0 |
| the same variable, on a port where `/health` does not answer ok, or a server that needs no key | the key is not sent |
| the right key, with `BUN_CONFIG_VERBOSE_FETCH=1` | `OK`, exit 0, and no `Authorization` line in the output |
| `--api-key-env` with a value that is not a variable name, or names one that is not set, or `--api-key-env=<value>` | a reason on stderr that does not repeat the value, exit 2 |
| any other HTTP server (404 on `/health`) | `health` FAIL, exit 1 |
