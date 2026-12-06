# Measurements behind the `setup-pi-inkling` skill

> Reference for the `setup-pi-inkling` skill. Read it when someone asks why local pi is slow, whether a
> speed-up flag is worth enabling, or what the idle sleep frees, and when bun is absent and the
> check has to be done by hand (§3). With bun present you never need it to follow the skill's steps.

Everything here was measured on **one** machine class: a 36 GB Apple-silicon laptop, macOS,
llama.cpp 1.1.0 (build 12774), pi 1.7.0, `Inkling-2-Mini-IQ4_NL.gguf` plus the pi adapter,
`-c 65536`, all layers on the GPU. Each table carries its date. None of it establishes speed on
other hardware, on another quant, or on a later llama.cpp or pi.

## 1. Speed

| Date | What | Result |
| --- | --- | --- |
| 2026-12-02 | Generation, short prompts, three kinds of text | 18–19 tokens/s |
| 2026-12-03 | Generation after a 17 000-token prompt | 15 tokens/s |
| 2026-12-03 | Prompt reading, 12 000–18 000-token prompts | 105–112 tokens/s |
| 2026-12-04 | Prompt reading, 150–1 600-token prompts | 96–171 tokens/s |
| 2026-12-04 | pi fixes a one-line bug and re-runs two tests (warm server, no skills, 4 requests) | 38 s |
| 2026-12-04 | pi writes a file and reads it back (warm server, no skills, 3 requests) | 20 s |

What the prompt costs on a cold start, 2026-12-03, one run per row, the task "Reply with the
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

Measured 2026-12-04 with `--sleep-idle-seconds` set to 15–25 s to shorten the wait:

| State | Resident memory of `llama-server` |
| --- | --- |
| Awake, after one request | 20.1–20.3 GB |
| Asleep | 0.12–0.18 GB |

- A chat request to a sleeping server returned in 2.7 s including the reload, with the adapter
  still listed at scale 1 afterwards. The file cache was warm; a reload after the machine has
  been busy with other things will take longer.
- **Which reads wake it:** `/health`, `/v1/models` and `/props` (which reports `is_sleeping`) do
  not. `/slots` and `/lora-adapters` do: memory went back to 20 GB after either one. That is why
  the bundled check reads the adapter on a sleeping server only with `--wake`.

## 3. The check by hand (no bun)

These reads replace the bundled check wherever the skill calls it: the port probe (§4), the
server check (§5) and the config check (§6). Run the first three, and the fourth only under the
condition beside it:

```bash
P=8080; U="http://127.0.0.1:$P"   # your P (§4 may move it); on a diagnosis, U = the origin the skill took from pi's baseUrl
curl --noproxy '*' -sS -m 5 -w ' [%{http_code}]\n' "$U/health"   # {"status":"ok"} [200] = up
curl --noproxy '*' -fsS -m 5 "$U/v1/models"                   # data[].id must include your alias (inkling-pi)
curl --noproxy '*' -fsS -m 5 "$U/props"                       # model_path ends in your BASE; default_generation_settings.n_ctx >= the -c of this run (65536 for Inkling); is_sleeping
```

The next read wakes a sleeping server (§2), so make it only when the three reads above matched
(up, your alias, your `BASE`, the context): a server that failed one of them is not yours to
wake. When `/props` said `is_sleeping` is true (or said nothing), follow the skill's §4 row for
exit 4 first: on a setup run, confirm that free memory covers the model; on a diagnosis, ask
the user. Otherwise run it:

```bash
P=8080; U="http://127.0.0.1:$P"   # the same U as in the block above
curl --noproxy '*' -fsS -m 120 "$U/lora-adapters"
```

`--noproxy '*'` keeps a proxy from the environment out of a loopback read. Its answer must be one entry whose `path` ends in
`Inkling-2-Mini-pi-adapted-lora-F16.gguf` with `"scale":1.0`; `[]` means the server runs without
the adapter, which is the required answer for another GGUF model served without one.

- **As the port probe:** "connection refused" on the first read means the port is free. A 503
  whose body says `Loading model` is a llama.cpp server still loading. Any other answer that is
  not the 200 above is something else on the port: leave it alone.
- **As the config check:** in pi's `models.json`, the provider must list the model id exactly
  once, with no second entry or provider name that differs only by case. Read the
  model entry first and the provider second: a `baseUrl` or `"api"` on the model overrides the
  provider's. The effective `baseUrl` must be this server's `/v1` and the effective `"api"`
  must be `"openai-completions"`. The model's `contextWindow` must be set (pi assumes 128000 without it) and at most the `-c`
  of this run, 65536 for Inkling (pi compacts by it, so a larger one overruns the server). No `apiKey` or header value of the provider or the model may
  start with `!`: pi runs such a value as a shell command on every request. The same holds for the
  `headers` of a `modelOverrides` entry for this model id, and for a `"key"` stored under the provider's name in `auth.json` in the same directory.

## 4. What pi sends, and when it sends nothing

pi honours a `baseUrl` set on a model entry over its provider's (seen 2026-12-05: with the
provider pointing at a closed port and the model entry at a recording endpoint, the request
arrived at the recording endpoint). That is why the check compares the effective value.

`pi -p` started from a non-interactive shell with stdin left open sent no request at all: on
2026-12-04 one such run sat for 10 minutes with an empty server log, and the same command with
`< /dev/null` finished in 38 s.

Captured 2026-12-04 by pointing pi 1.7.0 at a recording endpoint with the skill's provider entry:
each request went to `/v1/chat/completions` with `model`, `messages`, `stream`, `stream_options`,
`store`, `max_completion_tokens` (the entry's `maxTokens`) and `tools`. It carried no
`reasoning_effort` and no `temperature`, and `--thinking off` or `--thinking high` changed
nothing. So the server's defaults decide both. The adapter's card evaluated at temperature 1.0
with up to 32 000 output tokens per turn at a 131 072 context; this skill's 16 384 at 65 536 keeps
the same proportion and was not compared against the card's setting.

pi replays the model's `reasoning_content` back to the server on later turns (seen 2026-12-02),
which the server's chat template supports and enables by default.

## 5. Things tried and not adopted

- **Speculative decoding**, 2026-12-02, one run per cell, tokens/s on code / rewrite / prose:
  baseline 19.0 / 18.2 / 19.1; n-gram lookup 19.3 / 22.7 / 16.9; a small draft model 20.7 / 26.7 /
  14.2, and that one ran out of GPU memory with the default four slots. Faster on rewrites, slower
  on prose, so it is off. One run per cell does not establish the size of either effect.
- **The Q8_0 base** (27.8 GB) on the 36 GB machine: not downloaded or run. By the fit rule
  (file size plus about 4.5 GB) it would leave too little memory for the rest of the user's
  work. Not measured on any machine.
- **A server started without `--lora`**, 2026-12-04, as a control: `/lora-adapters` returned `[]`
  while `/health` answered ok and the alias was listed. That silent success is what §5 of the skill
  guards against.
