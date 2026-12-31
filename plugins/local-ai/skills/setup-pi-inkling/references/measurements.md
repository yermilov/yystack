# Measurements behind the `setup-pi-inkling` skill

> Reference for the `setup-pi-inkling` skill. Read it when someone asks why local pi is slow, whether a
> speed-up flag is worth enabling, or what the idle sleep frees, and when bun is absent and the
> check has to be done by hand (§3). With bun present you never need it to follow the skill's steps.

Every number here is from **one** machine class: a 36 GB Apple-silicon laptop, macOS,
llama.cpp 1.1.0 (build 12774), pi 1.7.0, `Inkling-2-Mini-IQ4_NL.gguf` plus the pi adapter,
`-c 65536`, all layers on the GPU. None of it establishes speed on other hardware, on another
quant, or on a later llama.cpp or pi.

## 1. Speed

| What | Result |
| --- | --- |
| Generation, short prompts, three kinds of text | 18–19 tokens/s |
| Generation after a 17 000-token prompt | 15 tokens/s |
| Prompt reading, 12 000–18 000-token prompts | 105–112 tokens/s |
| Prompt reading, 150–1 600-token prompts | 96–171 tokens/s |
| pi fixes a one-line bug and re-runs two tests (warm server, no skills, 4 requests) | 38 s |
| pi writes a file and reads it back (warm server, no skills, 3 requests) | 20 s |

What the prompt costs on a cold start, one run per row, the task "Reply with the
single word OK.":

| What is in pi's prompt | Prompt tokens | First answer |
| --- | --- | --- |
| pi's own system prompt only (`--no-skills`) | 1 581 | 9.4 s |
| plus the descriptions of about 30 skills | 12 254 | 128 s |
| plus the descriptions of about 55 skills | 18 036 | 182 s |

A skill description costs roughly 250–350 prompt tokens, so a large skills library can fill most
of a 65536 context before the first message.

Later turns of a session reuse the server's prompt cache, so the cost is paid once per session,
not per turn. One run per row: the direction is safe to rely on, the exact seconds are not.

## 2. Idle sleep

With `--sleep-idle-seconds` set to 15–25 s to shorten the wait:

| State | Resident memory of `llama-server` |
| --- | --- |
| Awake, after one request | 20.1–20.3 GB |
| Asleep | 0.12–0.18 GB |

- A chat request to a sleeping server returns in 2.7 s including the reload, with the adapter
  still listed at scale 1 afterwards. The file cache was warm; a reload after the machine has
  been busy with other things will take longer.
- **Which reads wake it:** `/health`, `/v1/models` and `/props` (which reports `is_sleeping`) do
  not. `/slots` and `/lora-adapters` do: memory goes back to 20 GB after either one. That is why
  the bundled check reads the adapter on a sleeping server only with `--wake`.

## 3. The check by hand (no bun)

These reads replace the bundled check wherever the skill calls it: the port probe (§4), the
server check (§5) and the config check (§6). Run the first three, and the fourth only under the
condition beside it:

```bash
P=8080; U="http://127.0.0.1:$P"
curl --noproxy '*' -sS -v -m 5 -w ' [%{http_code}]\n' "$U/health"
curl --noproxy '*' -fsS -m 5 "$U/v1/models"
curl --noproxy '*' -fsS -m 5 "$U/props"
```

Write in your `P` (§4 may have moved it). On a diagnosis, `U` is the origin
`references/existing-server.md` tells you to use. What each read must say:

- `/health`: `{"status":"ok"} [200]` means the server is up. The `-v` lines name a failed connect.
- `/v1/models`: `data[].id` includes your alias (`inkling-pi`).
- `/props`: `model_path` ends in your `BASE`, and `default_generation_settings.n_ctx` is at least
  the `-c` of this run (65536 for Inkling). `is_sleeping` decides the next read. `"role":"router"`
  means a server started without a model, which the skill does not cover.

A `401` or `403` on the last two, when `/health` answered `{"status":"ok"} [200]`, means the server
requires an API key. Without that answer from `/health` it is another service: never send it the key. Go by the last section of
`references/existing-server.md`. Where the variable is set, repeat those two reads, and later the
`/lora-adapters` one, in this form. It keeps the key out of the command line, and `-q`, which must come first, ignores a `.curlrc` that
could turn on verbose output. Never add `-v`, which prints the key, and leave `/health` as it is, because it needs no key:

```bash
P=8080; U="http://127.0.0.1:$P"
printf 'Authorization: Bearer %s' "$LLAMA_API_KEY" | curl -q --noproxy '*' -fsS -m 5 -H @- "$U/props"
```

The next read wakes a sleeping server (§2), so make it only when the three reads above matched
(up, your alias, your `BASE`, the context): a server that failed one of them is not yours to
wake. On a diagnosis another alias alone does not count as a failure: the server ignores it. When `/props` said `is_sleeping` is true (or said nothing), follow the skill's §4 row for
exit 4 first: on a setup run, confirm that free memory covers the model; on a diagnosis, ask
the user. Otherwise run it, with the same `U`:

```bash
P=8080; U="http://127.0.0.1:$P"
curl --noproxy '*' -fsS -m 120 "$U/lora-adapters"
```

`--noproxy '*'` keeps a proxy from the environment out of a loopback read. Its answer must be one entry whose `path` ends in
`Inkling-2-Mini-pi-adapted-lora-F16.gguf` with `"scale":1.0`; `[]` means the server runs without
a separate adapter, which is the required answer for another GGUF model served without one, and for
`Inkling-2-Mini-pi-adapted-Q8_0.gguf`, which has the adapter merged into its weights.

- **As the port probe:** read the `-v` lines of the first read, not curl's last one:
  `Couldn't connect to server` closes both of the next two cases, so the reason is a line above it. `Connection refused` means the
  port is free. `Operation not permitted` (or `Permission denied`) means this shell may not open
  the connection, so nothing is known about the port: re-run with the network allowed. A 503
  whose body says `Loading model` is a llama.cpp server still loading. Any other answer that is
  not the 200 above is something else on the port: leave it alone.
- **As the config check:** in pi's `models.json`, the provider must list the model id exactly
  once, with no second entry or provider name that differs only by case. Read the
  model entry first and the provider second: a `baseUrl` or `"api"` on the model overrides the
  provider's. The effective `baseUrl` must be this server's `/v1` (on a diagnosis, the same
  origin without `/v1` works too and is never the cause) and the effective `"api"` must be
  `"openai-completions"`. The model's `contextWindow` must be set (pi assumes 128000 without it) and at most the `-c`
  of this run, 65536 for Inkling (pi compacts by it, so a larger one overruns the server, and one below 49152 can make it compact on every turn). No `apiKey` or header value of the provider or the model may
  start with `!`: pi runs such a value as a shell command on every request. The same holds for the
  `headers` of a `modelOverrides` entry for this model id, and for a `"key"` stored under the provider's name in `auth.json` in the same directory.

## 4. What pi sends, and when it sends nothing

pi honours a `baseUrl` set on a model entry over its provider's: with the provider pointing at
a closed port and the model entry at another endpoint, the request arrives at that endpoint.
That is why the check compares the effective value.

`pi -p` started from a non-interactive shell with stdin left open sends no request at all: it
sits with an empty server log, and the same command with `< /dev/null` finishes in well under a
minute.

With the skill's provider entry, pi 1.7.0 sends this (to re-check, point pi at a recording
endpoint): each request goes to `/v1/chat/completions` with `model`, `messages`, `stream`, `stream_options`,
`store`, `max_completion_tokens` (the entry's `maxTokens`) and `tools`. It carries no
`reasoning_effort` and no `temperature`, and `--thinking off` or `--thinking high` changes
nothing. So the server's defaults decide both. The adapter's card evaluated at temperature 1.0
with up to 32 000 output tokens per turn at a 131 072 context; this skill's 16 384 at 65 536 keeps
the same proportion and was not compared against the card's setting.

pi replays the model's `reasoning_content` back to the server on later turns,
which the server's chat template supports and enables by default.

## 5. Options that are off by default, and why

- **Speculative decoding**, one run per cell, tokens/s on code / rewrite / prose:
  baseline 19.0 / 18.2 / 19.1; n-gram lookup 19.3 / 22.7 / 16.9; a small draft model 20.7 / 26.7 /
  14.2, and that one ran out of GPU memory with the default four slots. Faster on rewrites, slower
  on prose, so it is off. One run per cell does not establish the size of either effect.
- **The Q8_0 base** (27.8 GB) on a 36 GB machine: by the fit rule (file size plus about 4.5 GB)
  it leaves too little memory for the rest of the user's work. Its speed is unknown.
- **A server started without `--lora`**: `/lora-adapters` returns `[]`
  while `/health` answers ok and the alias is listed. That silent success is what §5 of the skill
  guards against.
