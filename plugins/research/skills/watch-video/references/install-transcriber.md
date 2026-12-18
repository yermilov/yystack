# Installing a local transcriber (whisper.cpp)

Read this only when `whisper-cli` is missing or does not run, or the model file is absent, and install
only after the user said yes: the model is a 1.6 GB download, and asking to look at a clip is not consent
to that.

## The binary

| Host | Install |
| --- | --- |
| macOS with Homebrew | `brew install whisper-cpp` (gives `whisper-cli`) |
| Linux / WSL | build it: `git clone https://github.com/ggml-org/whisper.cpp && cd whisper.cpp && cmake -B build && cmake --build build -j --config Release` — the binary is `build/bin/whisper-cli`: put that directory on `PATH`, or use the full path wherever `SKILL.md` says `whisper-cli` |
| Windows | use WSL: the skill's commands assume a POSIX shell |

**Installed, but it dies at once** (on macOS `dyld: Library not loaded: …libggml….dylib`, exit 134):
Homebrew upgraded `ggml` and left `whisper.cpp` built against the old one. `brew upgrade whisper.cpp`
repairs it, with no model download; `brew upgrade --dry-run whisper.cpp` lists what else it would
touch. It still changes the user's software, so ask first. Until then, transcribe anyway: when an
older `ggml` keg is still installed (`ls "$(brew --prefix)/Cellar/ggml"` lists two versions), point
this one command at it, which changes nothing on disk:

```sh
DYLD_LIBRARY_PATH="$(brew --prefix)/Cellar/ggml/<older version>/lib" whisper-cli …
```

Check it on the bundled `jfk.wav` first
(`$(brew --prefix whisper-cpp)/share/whisper-cpp/jfk.wav`, exit 0 and the JFK sentence).

A sandboxed host that cannot install anything has no route: say the clip cannot be transcribed here and
do the visual pass alone — never report as if you had heard it.

## The model

```sh
MODEL=~/.cache/whisper.cpp/ggml-large-v3-turbo.bin
mkdir -p "$(dirname "$MODEL")"
curl -fsSL --retry 3 -o "$MODEL.part" \
  https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo.bin && mv "$MODEL.part" "$MODEL"
```

The URL answers HTTP 302 to the CDN; if it 404s, the repository's README lists the
current model location. `large-v3-turbo` is the default because it is fast on a laptop and handles
smaller languages; a smaller model (`ggml-base.bin`) is the fallback on a machine without the space.

The `.part` + `mv` keeps an interrupted download from leaving a truncated file that a later
`[ -s "$MODEL" ]` check would accept.
