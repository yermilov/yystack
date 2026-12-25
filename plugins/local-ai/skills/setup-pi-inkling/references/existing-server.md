# Working with a server that already exists

> Reference for the `setup-pi-inkling` skill. Read it before the first check of a diagnosis, and
> before you reuse a running server for a setup. Every § below is a section of `SKILL.md`.

The skill's command blocks carry the defaults of its own setup. This server may differ in every one
of them, and in several at once. Find the values in this order, write them into every block, and
judge only the check that runs with all of them.

1. **The model entry in pi's config** (§6's file). On a setup there may be none yet: go on. On a
   diagnosis, `PROV` is the provider that holds the model they run. No entry there means that
   something else gave pi the model:
   - The `pi-llama` extension, which the adapter's card tells people to install. It registers the
     provider `llama-cpp` at start, with chat completions and the server's own context, and is used
     as `pi --model llama-cpp/<id>`. There is no file entry to check, so §6's config check does not
     apply. §7's request count is the proof that pi uses this server. Such a user must leave
     `--no-extensions` out of every pi command here, because it turns their provider off.
   - pi's own `/login llama.cpp`, which is made for a server in router mode. Go by the check, not
     by how they connected: it prints a `mode` line only when the server is a router.
2. **The origin**, host and port: from the user or their start command, else from that model's
   effective `baseUrl` (the model entry's own, else its provider's), else from `LLAMA_BASE_URL` in
   the environment they start pi with, else from the `llama-<port>.pid` names under `$M/run`, else
   port 9931, where `llama serve` and `llama-server` listen without `--port` in llama.cpp 1.1.0,
   else ask. When the host is `localhost` or `[::1]`, keep it: write that origin in place of
   `http://127.0.0.1:$P` in the check's `--url` and in §6's `baseUrl`. The pi commands of §7 and §8
   already keep all three spellings away from a proxy. When it is not on this machine, say so and
   stop.
3. **Run §4's probe there**, and read the values off its lines. `LOADING` and `ASLEEP` go by §4's
   rows for 5 and 4.
   - `alias`, on a setup: when the line lists another name, pass that name as `--alias` to every
     check. It is the model `id` in §6 and the `--model` of §7 and §8.
   - `alias`, on a diagnosis: `--alias` is always the model id the user runs in pi, because the
     check also uses it to pick the entry it reads in `models.json`. Never replace it with the name
     the server lists, or the check reads another entry than the broken one.
   - `no model list` on that line means the read itself failed: re-run it.
   - `model`: set `BASE` to the file it reports. On a setup, only the files of §1's table and
     `Inkling-2-Mini-pi-adapted-Q8_0.gguf` are this model; with another file, this is not the
     server the skill sets up. The Q8_0 one named `pi-adapted` (the first option on the adapter's
     card) has the adapter merged into its weights: report it as applied, and never add `--lora`
     to that server.
   - `context` of another size, 32768 or more: pass it as `--min-ctx` to every check, and set §6's
     `contextWindow` to it (on a diagnosis, what matters is that `contextWindow` fits it). Less
     than 32768 is a cause to report, and such a server is not reused (§4's `-c` bullet says why).
   - `lora`: a user who renamed the adapter file needs `--adapter <its name>`, and one who runs the
     plain base model on purpose needs `--no-lora`.
4. **Run the check again with all of these values**, and judge that run, not the earlier ones.

Two FAILs do not stop pi and are never the cause of a problem. On a diagnosis, name them as
mismatches and judge by the other lines:

- `alias`, when the line lists other names: a `llama-server` started with one model ignores the
  requested name.
- `pi-baseUrl`, when the URL it prints is this server's own origin without `/v1`: it answers there
  too. Another host or port is a real cause.
