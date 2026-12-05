# local-ai

**Local AI** skills for the `yystack` marketplace — running AI agents on models served from your
own machine.

## Skills

- **setup-pi-inkling** — set up, verify and diagnose the pi coding agent on a local model:
  Inkling-2-Mini with its pi-adapted LoRA (or another GGUF model), served by llama.cpp. It checks
  that the model fits in memory and on disk, downloads the weights from pinned revisions and
  verifies their hashes, starts `llama-server` on localhost with the adapter and an idle sleep,
  merges pi's provider entry, runs one local task, and stops only the server it started. It ships
  a read-only Bun script, `check-local-stack.ts`, that checks the server's alias, model file,
  context and adapter and pi's config. Trigger on "run pi on a local model", "set up
  Inkling-2-Mini-pi-adapted", "can my laptop run it", "local pi is slow / hangs", «налаштуй
  локальну модель», «запусти pi локально». Not for Codex or a chat on Ollama, an agent on a
  hosted model, hosted inference, or training an adapter.

The script needs [Bun](https://bun.sh); the `install-bun` skill of the `meta` plugin installs it.
Without Bun the skill gives the same reads by hand.
