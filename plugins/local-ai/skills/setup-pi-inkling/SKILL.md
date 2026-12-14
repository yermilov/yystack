---
name: setup-pi-inkling
description: Set up the pi coding agent on a local model (Inkling-2-Mini, llama.cpp).
disable-model-invocation: true
---

# Run pi on a local model (Inkling-2-Mini + pi adapter, llama.cpp)

Get the pi coding agent working against a model served from this machine, and prove it rather than assume it. Done means the server is shown to serve the intended model file with its adapter applied, pi's configuration is shown to point at that server, and one pi task has changed a file on disk through it. Never serve a file whose size or hash does not match, never stop or restart a server you did not start, and leave nothing running that the user did not ask for.

Three pieces make the stack: **llama.cpp** serves the model on localhost, the **pi-adapted LoRA**
(an adapter trained with reinforcement learning inside pi, published by harness-hub) sits on top
of the Inkling-2-Mini base weights, and **pi** talks to the server through its chat-completions
API. The macOS commands below are for llama.cpp 1.1.0 (build 12774) and pi 1.7.0 on Apple
silicon. Linux and other GPUs take the same `llama-server` and `pi` commands, but nothing here
was exercised there: say so when you report on another platform.

**Done means:** the bundled check prints `OK` for the server and for pi's config (without bun:
the by-hand reads of `references/measurements.md` §3 all match), one pi task
changed a file on disk while the server log gained a request (or, where §7 allows it, that part
is reported as not confirmed; a fit or diagnosis run is done at its own report), the user knows the commands to
start and to stop, and nothing you started is left running unless they asked for it.

## Step 0 — register the run

Register these as todo items now, before doing anything else, in whatever todo/plan tool this host
gives you — and while work remains keep exactly one in progress:

1. Fit check: memory and disk against the chosen file (§1)
2. Tools present: `llama-server`, `pi`, `bun` (§2)
3. Download the adapter (§3)
4. Download the base GGUF (§3)
5. Verify the adapter AND the base file: size and SHA-256 of each (§3)
6. Probe the port: whose server is it? (§4)
7. Start `llama-server` with the adapter (§4)
8. Verify the server with the bundled check (§5)
9. Merge pi's provider entry (§6)
10. Verify pi's config against the server (§6)
11. Run one pi task and confirm it reached this server (§7)
12. Tell the user what speed to expect and how to run it (§8)
13. Clean up what you started, and say what is left running (§9)

Register the conditional steps too: one a branch makes moot is completed WITH THAT REASON, never
left open — an unfinished list at the end must mean something really is unfinished.
No such tool? SEARCH for one first — on hosts with deferred tools it exists but is not loaded, and
its name differs per host. Anything that creates items and marks them in progress and completed IS
that tool, whatever it is called. Search by that capability, then by any name you remember: one
empty result is evidence about the name; two are a real absence on this host — say so plainly, it
is not your mistake. It must be the SESSION's own planner, never an external tracker: your
bookkeeping is not their backlog. If there truly is none, keep the list in your replies — state
it once, name each item as you start it, account for every one at the end.

**Which machine?** Every command here reads or changes the machine your shell runs on. If that
is not the machine the user means (a remote or cloud session asked about their laptop), run
nothing, on any branch below: give the user each step's commands to run there and work from the
output they paste. Do the same for any one block this shell refuses (a sandbox may block the
downloads, the writes under `$HOME`, the detached server or the reads of `127.0.0.1`): ask the
host for the permission, or give the user that block and go on from its output. A blocked
loopback read looks like a dead or foreign server, so the check reports it as `BLOCKED`, exit 6:
conclude nothing about the port from it.

**Which run is this?** Decide before item 1:

- **A fit question** ("can my laptop run it?") ends after item 1: download nothing and start
  nothing. Complete 2–13 as *skipped: only the fit was asked*. When the question is about a
  machine the user describes rather than this one, use the memory and disk they give instead of
  §1's commands.
- **A diagnosis of a setup that exists** ("why is it slow", "it hangs", "is the adapter on?")
  starts at the table in *When it goes wrong* and uses §5's check, plus §6's read-only config
  check when the question is whether pi uses this server. Report the cause. Download nothing,
  start nothing and stop nothing unless the user then asks for the fix; complete the setup items
  as *skipped: diagnosis only*. First read the user's own values, never the defaults below:
  - `PROV`: the provider in pi's config (§6's file) holding the model they run. No such entry,
    because they connected with pi's own `/login llama.cpp` or `LLAMA_BASE_URL`? That is
    llama.cpp's router mode, which this skill does not cover: say so and stop.
  - The alias: that model's `id`, passed to every check as `--alias`. Two FAILs do not stop pi
    and are never the cause, so name them as mismatches and judge by the other lines: `alias` when
    the line lists other names (a `llama-server` started with one model ignores the requested
    name; with `no model list` the read itself failed, so re-run it), and `pi-baseUrl` when the
    URL it prints is this server's own origin without `/v1` (it answers there too). A
    `pi-baseUrl` with another host or port is a real cause.
  - `P`: from that model's effective `baseUrl` (the model entry's own, else its provider's), else
    from the `llama-<port>.pid` names under `$M/run`, else ask. When the host there is
    `localhost` or `[::1]`, pass that origin to the check's `--url` in place of `127.0.0.1`. When
    it is not on this machine, say so and stop.
  - `BASE`: the file the check's `model` line reports. A `model` FAIL alone means `BASE` was
    wrong: set it and re-run before reading any other line.
  - The context: the check requires 65536 unless told otherwise. When its `context` line reports
    another number, 32768 or more, re-run with `--min-ctx <that number>`: the user may have
    chosen it, and what matters then is that `contextWindow` fits it. Less than 32768 is a cause
    to report (§4's `-c` bullet says why).
  - The adapter: a user who renamed the adapter file needs `--adapter <its name>`, and one who
    runs the plain base model on purpose needs `--no-lora`. When the `model` line names
    `Inkling-2-Mini-pi-adapted-Q8_0.gguf` (the first option on the adapter's card), the adapter is
    merged into the weights: report it as applied, and never add `--lora` to that server.

  A check that ends `UNREACHABLE` (exit 3) is itself the cause: no server is running there. If
  something answers but is not llama.cpp, say that this skill does not cover that engine, and stop.
- **Another GGUF model than Inkling-2-Mini**: read `references/another-model.md` before item 1.
  Inkling's memory margin, URLs and hashes do not apply to it, its server starts without
  `--lora`, and every check takes `--no-lora --alias <yours>`. A fit question gets the file size
  as the floor and the margin named as unknown, never a "yes" from §1's table.
- **A server you did not start already answers** (§4's probe exits 0 or 4 on the first try):
  whatever started it owns it. Use it and verify with §5–§7; never restart or stop it.
  - When the user says a server is already running, or one may be, run that probe before item 1,
    and settle a 5 (still loading) there too, with the table's three probes, before anything is
    downloaded.
  - When the check's `model` line names the other file of §1's table, or
    `Inkling-2-Mini-pi-adapted-Q8_0.gguf` (the adapter is merged into that one), set `BASE` to
    the name it prints and probe again before you read the result as 1. Keep that `BASE` only
    for a final 0.
  - A final 0 (at once, or after `--wake` turned a 4 into 0) completes items 1, 3–5 and 7 as
    *skipped: the server already runs*. Item 6 is this probe, and item 2 still applies to `pi`
    and `bun`. With no log of yours, §7 confirms the request from the owner's log if the user
    names it, or reports that part as not confirmed.
  - Any other result leaves every item open: you will start your own server, with `BASE` set
    back to the file §1 picks, and the other one's memory counts in §1.
- **A setup** runs every item.

**Four values head every command block below. Choose them once and use the same ones in every
block**, because shell variables do not survive from one command to the next:

```bash
M="$HOME/models/inkling-pi"; P=8080; BASE=Inkling-2-Mini-IQ4_NL.gguf; PROV=local
```

`M` is where the weights live, `P` is your server's port (§4 may change it), `BASE` is the base
file §1 picks, `PROV` is the provider name in pi's config (§6 may change it). `SKILLDIR` in a
command is this skill's own directory (the folder holding this `SKILL.md`): substitute its
absolute path.

## 1. Fit check

Read total memory, what is free now, and free disk on the volume that will hold `M`. On macOS:

```bash
sysctl -n hw.memsize | awk '{printf "%.0f GB RAM\n", $1/1073741824}'
memory_pressure | tail -1
df -h "$HOME" | tail -1
```

`memory_pressure` prints a free percentage: free GB = total GB × that percentage. Point `df` at
another directory when the weights will live outside the home volume. On Linux read the same
three numbers with `free -g` (the `available` column) and `df -h`. If the shell refuses these
reads (a sandbox may), ask the user to run them and paste the output.

Inkling-2-Mini needs its file size plus about 4.5 GB of free memory at a 65536 context
(the 17.6 GB file holds 20.2 GB resident). **That margin is this model's**: the context cache
depends on the architecture, so do not apply it to another model.

| `BASE` | Size | Free memory needed | Machine | Why pick it |
| --- | --- | --- | --- | --- |
| `Inkling-2-Mini-IQ4_NL.gguf` | 17.6 GB | about 22 GB | 32 GB RAM or more (run on 36 GB; 32 GB not run) | the only one that fits a 32–36 GB machine |
| `Inkling-2-Mini-Q8_0.gguf` | 27.8 GB | about 32 GB | 48 GB RAM or more | closer to the weights the adapter was trained on (its card's default) |

The free-memory column is the rule; the machine column is where that much is usually free.
That holds for unified memory (Apple silicon) and for CPU-only runs. With a discrete GPU the
limit for `-ngl 999` is free VRAM (`nvidia-smi`): if the file does not fit there, lower `-ngl`
or drop it, and say that this skill has no measurements for that machine.
When the free memory cannot reach the IQ4_NL row's figure even after the user closes what they
can, stop: no file in the base repository is smaller, so report that it does not fit.
Disk needs the bytes still to download (a verified file already in `M` needs none) plus 5 GB. If too little memory is free,
say what is using it and let the user decide what to close. Do not start the server into swap,
because a swapping run measures the swap. The IQ4_NL figure is measured; the Q8_0 one is an
estimate, its size plus the same margin.

## 2. Tools

```bash
command -v llama-server pi bun; llama-server --version 2>&1 | head -1; pi --version
```

**Installing software is the user's decision, and on many hosts an agent's install is refused.**
For anything missing, show the user the command and ask them to run it:

- llama.cpp: `brew install llama.cpp` on macOS; other platforms, the llama.cpp install page.
- pi (needs Node.js 22.19 or newer): `npm install -g --ignore-scripts @earendil-works/pi-coding-agent@1.7.0`.
  The adapter was trained and evaluated under pi 1.7.0. Leave a pi of another version alone and
  name the difference in your report.
- bun, for the bundled check: the `install-bun` skill where it is installed, else bun's own site.
  Without bun, `references/measurements.md` §3 has the same reads by hand; they replace the check
  in §4, §5 and §6.

## 3. Download and verify

Both files come from a pinned revision, so a later upload cannot change what you verified. Tell
the user the size before the base download starts.

```bash
M="$HOME/models/inkling-pi"; P=8080; BASE=Inkling-2-Mini-IQ4_NL.gguf; PROV=local; mkdir -p "$M"
if [ -f "$M/download.pid" ] && read d started < "$M/download.pid" && [ -n "$started" ] && \
   [ "$(ps -o lstart= -p "$d" 2>/dev/null | xargs)" = "$started" ]; then
  echo "ALREADY DOWNLOADING pid=$d: start nothing, poll it below"
elif curl -fL -C - --retry 3 -o "$M/Inkling-2-Mini-pi-adapted-lora-F16.gguf" \
    "https://huggingface.co/harness-hub/Inkling-2-Mini-pi-adapted-GGUF/resolve/610e917bb610be98cbfd0873ad1f28c56775cea5/Inkling-2-Mini-pi-adapted-lora-F16.gguf"; then
  nohup curl -fL -C - --retry 3 -o "$M/$BASE" \
    "https://huggingface.co/ggml-org/Inkling-2-Mini-GGUF/resolve/0bdc580634ceac4c4d921f452777bf44228de9af/$BASE" \
    > "$M/download.log" 2>&1 < /dev/null &
  d=$!; disown; started="$(ps -o lstart= -p "$d" | xargs)"; : > "$M/download.pid"
  [ -n "$started" ] && echo "$d $started" > "$M/download.pid" && echo "BASE DOWNLOAD pid=$d started=$started" \
    || echo "BASE DOWNLOAD ENDED AT ONCE: read $M/download.log, then verify below"
else
  echo "ADAPTER DOWNLOAD FAILED: the base download was not started"
fi
```

The base download outlasts most command timeouts, which is why it runs detached.
`ALREADY DOWNLOADING` means a download started earlier into this `M` is still alive (another
setup, or your own first run of this block): two writers would corrupt the file, so wait for
that one. `ADAPTER DOWNLOAD FAILED`: fix that first (the network, or a pin that no longer
resolves), then re-run the block. `ENDED AT ONCE` is normal for a file that is already complete
and an error otherwise; the log and the verification below tell which. Poll in bounded waits,
and stop polling when this no longer prints `running`:

```bash
M="$HOME/models/inkling-pi"; P=8080; BASE=Inkling-2-Mini-IQ4_NL.gguf; PROV=local
[ -f "$M/download.pid" ] && read d started < "$M/download.pid" && [ -n "$started" ] && \
  [ "$(ps -o lstart= -p "$d" 2>/dev/null | xargs)" = "$started" ] && echo running; wc -c "$M/$BASE" 2>/dev/null
```

Then verify (the hash of the base file takes about a minute):

```bash
M="$HOME/models/inkling-pi"; P=8080; BASE=Inkling-2-Mini-IQ4_NL.gguf; PROV=local
wc -c "$M/$BASE" "$M/Inkling-2-Mini-pi-adapted-lora-F16.gguf"
shasum -a 256 "$M/$BASE" "$M/Inkling-2-Mini-pi-adapted-lora-F16.gguf"   # no shasum on this Linux? sha256sum, without -a 256
```

| File | Bytes | SHA-256 |
| --- | --- | --- |
| `Inkling-2-Mini-pi-adapted-lora-F16.gguf` | `26752000` | `cb4e8974357f1014b161a57533e6aca626fcc55a0f4300ef61c08d671bbb78dc` |
| `Inkling-2-Mini-IQ4_NL.gguf` | `17627940768` | `cbdf3fa9dc50a4124977980f37da4f1fa764b0cfe800d275cd43d26ce2a81af4` |
| `Inkling-2-Mini-Q8_0.gguf` | `27820099264` | `d57542f8aea5d7639beba5fc4ae7f584754916f63ac5d5a69328c27f652f45da` |

- The download ended and the file is **smaller**: read the last line of `download.log`, then
  re-run the same command. `-C -` resumes it, and on a complete file it exits 0.
- A file is **larger**, its hash differs, or a re-run fails at once with an error about the
  range or the file (not a network or server error, which only needs a later re-run; read the
  log): it is not this revision, and resuming cannot repair it. Move THAT file aside under a name that cannot collide
  (`F="$M/<the failing file>"; mv "$F" "$F.bad-$(date +%s)"`), tell the user, and download it
  afresh. Leave the other file alone.
- **Files that were already there get the same verification.** Never serve a file whose size or
  hash does not match, and close item 5 only with both files' verdicts written down.

Pins, sizes and hashes are the ones Hugging Face lists for these revisions. To take a newer
upload, read the repository's current commit, the file's size and its SHA-256 from Hugging Face
and replace all three together.

## 4. Whose server, then start it

**Probe the port first. A server you did not start is never yours to stop.**

```bash
M="$HOME/models/inkling-pi"; P=8080; BASE=Inkling-2-Mini-IQ4_NL.gguf; PROV=local
bun run "SKILLDIR/scripts/check-local-stack.ts" --url "http://127.0.0.1:$P" --model-file "$BASE"; echo "exit=$?"
```

| Exit | Meaning | Do |
| --- | --- | --- |
| 3 | the connection was refused: the port is free | start the server below |
| 0 | a server with this alias, this model file, the adapter and the context is already up | use it, skip the start, and leave it running in §9 |
| 5 | a llama.cpp server there is still loading its model | probe again after a minute, at most three times; still 5 means treat it as 1 |
| 4 | the right alias, file and context, but it is asleep (or does not say), so the adapter was not read | on a setup run you are about to use it, so first confirm with §1's command that the free memory covers the model (about 22 GB for IQ4_NL), then re-run with `--wake` (the read reloads it) and treat the result as 0 or 1. On a diagnosis, ask before waking |
| 6 | this shell may not open loopback connections | nothing is known about the port: do not move to another one. Re-run with the network allowed, or have the user run the check and paste its output |
| 1 | something else is there | if the `lora` line says the read failed, re-run once first. If its `model` line names a file from *Which run is this?* that you can reuse, set `BASE` and probe again. Otherwise leave it alone; set `P` to another port (8081, …) in every block, probe that one too, and start yours there on a 3 |

Before the start, read free memory once more (§1's command): hours of download may have passed,
and a server started into swap is the failure §1 exists to prevent.

```bash
M="$HOME/models/inkling-pi"; P=8080; BASE=Inkling-2-Mini-IQ4_NL.gguf; PROV=local; mkdir -p "$M/run"
nohup llama-server -m "$M/$BASE" --lora "$M/Inkling-2-Mini-pi-adapted-lora-F16.gguf" \
  -c 65536 --alias inkling-pi --host 127.0.0.1 --port "$P" -ngl 999 --sleep-idle-seconds 900 \
  >> "$M/run/llama-$P.log" 2>&1 < /dev/null &
pid=$!; disown; started="$(ps -o lstart= -p "$pid" | xargs)"
echo "$pid $started" > "$M/run/llama-$P.pid"; echo "LAUNCH pid=$pid started=$started"
```

Then wait for it. This block is complete on its own, so it is also the one to run again:

```bash
M="$HOME/models/inkling-pi"; P=8080; BASE=Inkling-2-Mini-IQ4_NL.gguf; PROV=local
read pid started < "$M/run/llama-$P.pid"
ready=1; i=0; while [ $i -lt 15 ] && kill -0 "$pid" 2>/dev/null; do
  if curl --noproxy '*' -fsS -m 3 "http://127.0.0.1:$P/health" 2>/dev/null | grep -q '"ok"'; then ready=0; break; fi
  sleep 3; i=$((i+1)); done
[ $ready -eq 0 ] && echo READY || { echo "NOT READY"; false; }
```

- **Keep the `LAUNCH` line: its pid and start time identify your launch**, and §9 stops the
  server by those two values. The pid file holds the same pair for the user's later use; it and
  the log carry the port in their names, so a second server on another port never overwrites
  them.
- **Keep `--host 127.0.0.1`.** The server has no API key and allows every CORS origin (it warns
  about both at startup), so on another interface anyone on the network can use it.
- `-c 65536` is the smallest context an agent session is comfortable in and what the measurements
  here used. The adapter's card evaluated at 131072; raise it only with memory to spare. Whenever
  `-c` is not 65536 (raised, or lowered by the user's choice), set §6's `contextWindow` to it and
  pass `--min-ctx <that -c>` to every check. pi starts compacting at `contextWindow` minus its
  `compaction.reserveTokens` (16384 by default in pi 1.7.0), so keep `-c` at 32768 or more. A
  smaller window also needs pi's compaction settings retuned, which this skill does not cover:
  say so rather than set it.
- `--sleep-idle-seconds 900` unloads the model after 15 idle minutes and reloads it on the next
  request, so a forgotten server gives its memory back.
- The wait makes at most 15 probes, about 90 s, and ends at once if your process has exited (so
  another server on the port is never taken for yours). `NOT READY`: read the last lines of the log.
  When the log shows no error, run the check above and go by its exit code: 5 is still loading,
  6 is this shell's own block.
  Still loading means run the wait block again; an error means run §9's stop command and report
  the error.

## 5. Verify the server

```bash
M="$HOME/models/inkling-pi"; P=8080; BASE=Inkling-2-Mini-IQ4_NL.gguf; PROV=local
bun run "SKILLDIR/scripts/check-local-stack.ts" --url "http://127.0.0.1:$P" --model-file "$BASE"; echo "exit=$?"
```

Without bun, `references/measurements.md` §3 has the same reads by hand, with the same rule
about waking. It reads `/health`, `/v1/models`, `/props` and `/lora-adapters` and must end in `OK`: the alias is
listed, the loaded file is `BASE`, the context is at least 65536, and exactly one adapter, the pi
adapter by file name, is applied at scale 1 (none, when the loaded file is
`Inkling-2-Mini-pi-adapted-Q8_0.gguf`, which contains it). **The `lora` line is the one that
matters:** a base file served without `--lora` answers every request just as readily, as the plain
base model, and nothing else will tell you.

The check only reads, but reading the adapter wakes a sleeping server. So it skips that read
unless the server says it is awake or you pass `--wake`, and ends `ASLEEP` or `STATE UNKNOWN`
with exit 4 instead. **On a diagnosis, ask the user before you pass `--wake`**: it reloads about
20 GB into memory. A pass does not establish that the
adapter file's contents are the published ones (§3's hash does that, for a file you can read),
that tool calls work, or that pi reaches this server; §7 covers the last two.

## 6. pi's provider entry

pi reads `~/.pi/agent/models.json` (or `models.json` under `$PI_CODING_AGENT_DIR`, when the user
runs pi with that set, or the directory they pass as `--agent-dir`: then use that path
everywhere below, and add the same `--agent-dir <dir>` to the pi commands of §7 and §8, so the
config you checked is the one pi runs with; a pi whose `--help` does not list `--agent-dir`
takes `PI_CODING_AGENT_DIR=<dir>` in front of the command instead). Before you change the file, copy it beside itself
(`f="${PI_CODING_AGENT_DIR:-$HOME/.pi/agent}/models.json"; cp "$f" "$f.bak-$(date +%s)"`, with
the user's own directory in place of the default when they named one; with no file yet there
is nothing to copy: create the directory and the file with the entry below). Read the file first and **merge**:
keep every other provider. If a `local` provider already points somewhere else, add this one
under another name and set `PROV` to it in every block.

```json
{
  "providers": {
    "local": {
      "baseUrl": "http://127.0.0.1:8080/v1",
      "api": "openai-completions",
      "apiKey": "dummy",
      "models": [
        { "id": "inkling-pi", "api": "openai-completions", "contextWindow": 65536, "maxTokens": 16384 }
      ]
    }
  }
}
```

Put your `P` in `baseUrl`, and write the host as `127.0.0.1`, not `localhost`, which can resolve
to another listener. List the model id once: pi uses the last of two entries with one id.
`"api": "openai-completions"` is the line that matters. Without any `api`, pi 1.7.0 rejects the
provider: it warns `no "api" specified`, then says `Unknown provider`. With `openai-responses` it
would use an API the adapter was not trained with (its card says so). `apiKey` is a
placeholder the server ignores. Do not put a `baseUrl` on the model entry: pi lets a model
override its provider's, and that is how a "local" model ends up calling another host. Then
verify the file against the server:

```bash
M="$HOME/models/inkling-pi"; P=8080; BASE=Inkling-2-Mini-IQ4_NL.gguf; PROV=local
bun run "SKILLDIR/scripts/check-local-stack.ts" --url "http://127.0.0.1:$P" --model-file "$BASE" \
  --pi-config "${PI_CODING_AGENT_DIR:-$HOME/.pi/agent}/models.json" --provider "$PROV"; echo "exit=$?"
```

It passes only when no `apiKey` or header value of the entry, and no key stored for the
provider in `auth.json` beside the file, is a `!command` (pi would run it), the model id is listed once (case ignored), its effective `baseUrl` (its own, else the
provider's) is exactly this server, its effective `api` is `openai-completions`, and its
`contextWindow` is set and at most the server's context (pi assumes 128000 when it is missing,
which overruns a 65536 server). **Run it before any pi session on code
the user wants kept on the machine**, not only at setup: it is the check that the entry still
points here.

## 7. Run one task

Give pi a task that needs a tool call, in a fresh scratch directory, then check the disk and the
server log yourself:

```bash
M="$HOME/models/inkling-pi"; P=8080; BASE=Inkling-2-Mini-IQ4_NL.gguf; PROV=local
L="$M/run/llama-$P.log"; before=; [ -r "$L" ] && before=$(grep -c 'prompt eval time' "$L"); w=$(mktemp -d) && ( cd "$w" && \
NO_PROXY=127.0.0.1 no_proxy=127.0.0.1 PI_OFFLINE=1 pi --provider "$PROV" --model inkling-pi --no-skills --no-extensions --no-mcp --no-session --no-context-files --tools read,write \
  -p "Create a file named smoke.txt containing exactly the word OK, then read it back." < /dev/null && \
cat smoke.txt ) && { [ -n "$before" ] && [ -r "$L" ] && echo " new requests: $(( $(grep -c 'prompt eval time' "$L") - before ))" \
  || echo " no server log to read: the request is not confirmed"; } || echo "SMOKE FAILED"
```

- **`< /dev/null` is required in any non-interactive shell.** Without it `pi -p` waits on stdin
  and sends nothing.
- **Always pass `--provider` and `--model`.** pi's default model may be a hosted one, and
  `PI_OFFLINE=1` only turns off pi's startup network calls.
- `smoke.txt` holding `OK` proves the tool calls. **New requests in the log show the answer came
  from this server when you are its only client.** A good answer with zero new requests came from
  elsewhere. On a server other clients use, the count cannot be attributed: report §6's config
  check as the evidence and say the log check was not conclusive.
- `L` is the log of a server YOU started. For a server someone else started, set `L` to its log
  (ask them where it is); with no log to read, report the request as not confirmed.
- Reasoning effort needs no flag. With §6's entry pi sends no reasoning setting, with or without
  `--thinking`, so the server's chat template decides; the adapter's card says that default is
  `high`, the effort the adapter was trained with.

## 8. What to tell the user

To work interactively they run this in their own terminal, in the project directory (an agent
cannot drive pi's full-screen UI). Give it with their provider name and model id filled in:

```bash
NO_PROXY=127.0.0.1 no_proxy=127.0.0.1 PI_OFFLINE=1 pi --provider <PROV> --model <model id> --no-extensions --no-mcp
```

The three variables and the flags belong to one launch. Tell the user to put them on every pi
command, `pi --continue` and `pi --resume` included: a session resumed with a bare `pi` runs
without the proxy bypass and with pi's startup network calls on.

Give the user §4's start block too, with their values written in: after a reboot, or once the
server has been stopped, that is how they bring it back.

**Say what "local" covers.** The model's answers come from this machine. `NO_PROXY` and `no_proxy`
keep a proxy from the environment from carrying the prompt off the machine. `--no-extensions
--no-mcp` keeps pi's installed extensions and MCP servers out of the session; a user who wants
them drops those two flags and accepts that they may use the network. pi's own tools still do
what they are asked: a shell command can reach the network. Nothing here was run with the network
cut, so do not report "works offline" as verified unless the user ran it that way.

**Prompt size is what the user will feel.** Every skill description and context file in the
prompt is re-read on a cold start, far slower than a hosted model reads it.
So load few: `--no-skills --skill <folder>` for the ones needed, and `--no-context-files` when
the project's agent file is large. Give the user their own numbers instead of quoting someone
else's. After §7 this prints the machine's own speeds:

```bash
M="$HOME/models/inkling-pi"; P=8080; BASE=Inkling-2-Mini-IQ4_NL.gguf; PROV=local
grep 'eval time' "$M/run/llama-$P.log"
```

The `prompt eval time` line with the most tokens is the cold prompt read; the plain `eval time`
lines are generation.

📖 `references/measurements.md` has the measurements from one 36 GB Apple-silicon laptop and
what they do not establish. Read it when someone asks why it is slow, whether a speed-up flag
helps, or what the idle sleep frees.

## 9. Clean up

Stop only the server you launched, and only while that pid is still the same `llama-server`
process, by its start time. Write in the two values from §4's `LAUNCH` line:

```bash
pid=<pid>; started="<started>"
[ "$(basename "$(ps -o comm= -p "$pid")")" = "llama-server" ] && [ "$(ps -o lstart= -p "$pid" | xargs)" = "$started" ] \
  && kill "$pid" && echo STOPPED || echo "NOT STOPPED: not the process that was launched, or kill failed"
```

`NOT STOPPED` means the process is not the one you started (it exited, or the pid was reused),
or `kill` printed its own error above the line: kill nothing more and say which. The values come from the `LAUNCH` line and not from the pid file,
because a later setup on the same directory and port rewrites that file. If the line is lost,
the file is the fallback (`cat "$M/run/llama-$P.pid"` prints the pair), but only when nothing
else can have started a server there since. Leave the server
running when the user wants to keep working (the idle sleep frees its memory) and give them
this stop command with the two values written in. **Never delete the weights or the user's `models.json` entry unasked**: the
download is hours on a slow link. In your report, say whether a server is still running and on
which port.

If the user stops the setup while the base download still runs, stop that too, but only a
download this run started: write in the two values from §3's `BASE DOWNLOAD pid=… started=…`
line. One you found as `ALREADY DOWNLOADING` belongs to whatever started it: leave it running
and say so. The partial file stays, and §3's command resumes it:

```bash
d=<pid>; started="<started>"
[ "$(basename "$(ps -o comm= -p "$d")")" = "curl" ] && [ "$(ps -o lstart= -p "$d" | xargs)" = "$started" ] \
  && kill "$d" && echo STOPPED || echo "NOT STOPPED: not the download that was started, or kill failed"
```

## When it goes wrong

The first two columns are the diagnosis. The fix is for a setup run, or after the user asks for it.

| Symptom | Cause | Fix |
| --- | --- | --- |
| Check ends `UNREACHABLE`, exit 3, or pi says the connection was refused (on §4's first probe of a setup this is the normal answer: the port is free) | no server is running on that port | start it: the user's own command, or §4's start block |
| pi says `Unknown provider` | pi rejected the entry in `models.json` (the warning above that line says why), or `PROV` is misspelled | fix the entry (§6), then run §6's check |
| `pi -p` prints nothing for minutes, the server is healthy, the log has no new request, and the command has no `< /dev/null` | stdin is open | add `< /dev/null` (§7) |
| The first answer takes minutes, later ones are fast | a large prompt, re-read on every cold start | fewer skills and context files (§8) |
| Check ends `BLOCKED`, exit 6 | this shell's sandbox blocks loopback reads; the server may be healthy | re-run with the network allowed, or have the user run the check |
| Check: `lora` FAIL | the read failed (re-run once), or no adapter, or another one (the same adapter under another file name: pass `--adapter <name>`), or an adapter on top of the merged file, which already contains it | your server: restart it with §4's `--lora`, or without it for the merged file. Someone else's: leave it and start yours on another port (§4) |
| Check: `context` FAIL | `-c` was missing or smaller than chosen | restart YOUR server with `-c 65536`, or with the smaller `-c` the user chose |
| Check ends `LOADING`, exit 5 | the model is still loading | wait and re-run, at most three times (§4) |
| Check ends `ASLEEP`, exit 4 | the idle sleep unloaded the model | `--wake` reads the adapter and reloads the model (§4) |
| Check: `pi-context` FAIL, or long sessions fail once they pass the server's `-c` | `contextWindow` is missing (pi assumes 128000) or above the context the check requires of the server | pick one number N, at most the size the check's `context` line reports and at least §4's 32768 floor: set `contextWindow` to N (§6) and pass `--min-ctx N` to every check. A server below the floor needs a larger `-c` (yours) or its owner's decision |
| Check: `alias` FAIL, the line lists other names, and everything else passes | the server was started without `--alias`, or with another one; pi still works | none needed. To make the names match: pi's model `id`, or `--alias` at the next start |
| Check: `pi-api`, `pi-baseUrl` (another host or port), `pi-model`, `pi-commands` or `pi-auth` FAIL | pi's entry does not point at this server through chat completions | fix that key in `models.json` (§6) |
| pi answers, zero new requests in the log | pi used another provider | check the two flags and `PROV`, then §6's check |
| The machine starts swapping | too little free memory for this file and context | stop your server and report the memory numbers; a smaller `-c` is the user's call, and §4's `-c` bullet says what must follow it |

## Bundled resources

- **`scripts/check-local-stack.ts`** — the read-only check of §4–§6. `--help` lists every option
  and exit code.
- **`references/measurements.md`** — the speed, prompt-cost, idle-sleep and
  speculative-decoding measurements with their limits, what pi sends, and the by-hand version of
  the check. Read it for a "why is it slow" or "is X worth enabling" question, or when bun is
  absent.
- **`references/another-model.md`** — what changes in §1 and §3–§7 for a GGUF model other than
  Inkling-2-Mini. Read it before item 1 of such a run.
- **`references/task-prompts.md`** — task prompts with what the skill should add over the bare
  model, and the check script's exit-code cases. Re-run them after a large change to the body or
  any change to the script.
