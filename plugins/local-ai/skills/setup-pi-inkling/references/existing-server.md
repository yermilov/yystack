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
   - `KEY NEEDED` instead of these lines (exit 7): go by the last section here, then come back.
   - `model`: set `BASE` to the file it reports. On a setup, only the files of §1's table and
     `Inkling-2-Mini-pi-adapted-Q8_0.gguf` are Inkling-2-Mini; with another file, this is not the
     server the skill sets up, unless it is the model the user asked for: then reuse it with
     `--no-lora`, by the Server and Checks bullets of `references/another-model.md`. The Q8_0 one named `pi-adapted` (the first option on the adapter's
     card) has the adapter merged into its weights: report it as applied, and never add `--lora`
     to that server.
   - `context` of another size, 49152 or more: pass it as `--min-ctx` to every check, and set §6's
     `contextWindow` to it. On a diagnosis, `contextWindow` must be at most this size and at least
     49152: a smaller one, or a smaller server, is a likely cause of long sessions that keep
     compacting. A server below 49152 is not reused on a setup (§4 says why).
   - `lora`: a user who renamed the adapter file needs `--adapter <its name>`, and one who runs the
     plain base model on purpose needs `--no-lora`.
4. **Run the check again with all of these values**, and judge that run, not the earlier ones.

Two FAILs do not stop pi and are never the cause of a problem. On a diagnosis, name them as
mismatches and judge by the other lines:

- `alias`, when the line lists other names: a `llama-server` started with one model ignores the
  requested name.
- `pi-baseUrl`, when the URL it prints is this server's own origin without `/v1`: it answers there
  too. Another host or port is a real cause.

## A server that requires an API key

A `llama-server` started with `--api-key` (or with `LLAMA_API_KEY` or a key file) answers `/health`
to anyone and refuses every other read with `401`. It is healthy: do not start a second server
because of it.

The key is the user's secret. Do not ask them to paste it into the conversation, do not look for it
in the server's command line or files, and never write it into a command, a file or your report.
When you need the user's start command, ask for it with the key left out. For the report, the same
command works without its `--api-key` part where `LLAMA_API_KEY` is set: `llama-server` reads it.
Work with the name of an environment variable instead:

1. Ask the user to have the key in a variable, `LLAMA_API_KEY` unless they already use another
   name. In their own terminal `read -rs LLAMA_API_KEY; export LLAMA_API_KEY` takes it without
   showing it or saving it in the shell history. Your shell does not see a variable set there, and
   the check then stops with exit 2 and says so: from here on, give them every check and pi command
   to run in that terminal, and work from the output they paste.
2. Add `--api-key-env LLAMA_API_KEY` (the name, never the value) to every check, and go back to
   step 3 of the list above, which goes on as for any other server. `KEY REFUSED` means the variable
   holds another key than the server's: tell the user, and guess nothing.
3. On a setup, give this server a provider of its own in §6, with a new name in `PROV` and
   `"apiKey": "$LLAMA_API_KEY"`. Every model under a provider inherits its key, so in a shared one a
   model that points at another host would send it there. pi reads the variable when it starts, so it
   has to be set in every shell that runs pi: say so with §8's command. A key stored for this
   provider in `auth.json` wins over the entry.
4. **Send no prompt through pi, in §7, in §8 or in a session, before §6's config check ends in
   `OK`**: an entry that points at another host would send the key there (`pi --version` and `--help`
   send nothing). With the `pi-llama` extension there is no entry to check. It sends
   `LLAMA_API_KEY` to the address in `LLAMA_BASE_URL`, or to `http://localhost:9931/v1` when that is
   not set, so confirm first that this address is this server.
5. The check does not compare the key pi sends with the server's; §7's task does. `401` with
   `Invalid API Key` means that pi sent another key, and `No API key found` that the variable is not
   set in that shell.

On a diagnosis, change nothing: report which of these is the cause. If the user will not use the key
here, report the server as up and everything else about it as not checked. On a setup they may
prefer a server of their own on another port (§4), which costs the memory and the download again.
