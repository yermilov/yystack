# Another GGUF model than Inkling-2-Mini

> Reference for the `setup-pi-inkling` skill. Read it before item 1 when the user names another model.

The skill's steps serve any GGUF file that llama.cpp can load, with these changes. Nothing measured
for Inkling-2-Mini carries over to it. Every § below is a section of `SKILL.md`.

- **Fit (§1):** the file size is only the floor, and §1's table does not apply. The context
  cache on top of the file depends on the model, so do not answer "yes" from Inkling's margin.
  On a fit-only run, report the floor, say the margin is unknown, and offer to measure it;
  download and start nothing. On a setup run, start the server only when free memory clearly
  exceeds the file size, stop it at once if the machine starts swapping (*When it goes wrong*),
  and measure the margin after §7's task has run. This prints the server's resident memory in KB
  (with your own `M` and `P`). It counts the weights only while their pages are in memory,
  so a figure below the file size is not the margin: send one more request and read it again.

  ```bash
  M="$HOME/models/<its own folder>"; P=8080
  read pid started < "$M/run/llama-$P.pid"; ps -o rss= -p "$pid"
  ```
- **Files (§3):** `BASE` is the user's file, in an `M` of its own. There is no adapter: complete
  the adapter download item as *skipped: this model has no adapter*, download with the block
  below in place of §3's, and verify the base file alone. §3's URLs, sizes and hashes
  are Inkling's; take the other model's from its own repository page, pinned to a commit
  (`URL` below; §3's poll block works unchanged). A file the user
  made or already has (no publisher page) has no hash to compare: record its `shasum -a 256`
  in the report and say that it is the user's file, not a publisher-verified one.

  ```bash
  M="$HOME/models/<its own folder>"; BASE=<file>.gguf; URL="<pinned URL of that file>"; mkdir -p "$M"
  if [ -f "$M/download.pid" ] && read d started < "$M/download.pid" && [ -n "$started" ] && \
     [ "$(LC_ALL=C TZ=UTC ps -o lstart= -p "$d" 2>/dev/null | xargs)" = "$started" ]; then
    echo "ALREADY DOWNLOADING pid=$d: start nothing, poll it"
  else
    nohup curl -fL -C - --retry 3 -o "$M/$BASE" "$URL" > "$M/download.log" 2>&1 < /dev/null &
    d=$!; disown; started="$(LC_ALL=C TZ=UTC ps -o lstart= -p "$d" | xargs)"; : > "$M/download.pid"
    [ -n "$started" ] && echo "$d $started" > "$M/download.pid" && echo "BASE DOWNLOAD pid=$d started=$started" \
      || echo "BASE DOWNLOAD ENDED AT ONCE: read $M/download.log, then verify"
  fi
  ```
- **Server (§4):** drop the `--lora` flag and choose your own `--alias`. Set `-c` to what the
  model was trained for and the memory allows, not to Inkling's 65536, carry that number as
  §4's `-c` bullet says, and set `maxTokens` to at most a
  quarter of it. Keep everything else. Serving a model does not make it call tools: if §7's
  task fails on a healthy server, report that this model did not complete a tool call under pi.
- **Checks (§4–§6):** add `--no-lora --alias <yours>` to every check (it then requires that no adapter is applied) and keep `--model-file
  "$BASE"`, which is what tells your file from another one served under the same alias. Use the
  alias as the model `id` in §6 and after `--model` in §7 and §8.
