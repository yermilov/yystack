# read-twitter — native video and CDN media (depth)

The depth behind read-twitter's native-video step (SKILL.md, Step 6b) and CDN media.
«Above»/«below» refer to this file. SKILLDIR below is the folder `SKILL.md` was loaded from.

Sections: Photos off the CDN · Native video: sampled frames · Burned-in subtitles: the subtitle band
· A frame-sequence claim: measure it · Audio: present, silent or speech · Speech: transcribe it · A
claim that sound is synced to picture · Whose footage is it · Live, or
rendered afterwards · Fallback: no variants list · The poster frame as evidence.

- **Media pixels straight off the CDN**, when the Step 6 lightbox walk is not available — a
  **native X video**, which has no `/photo/<N>` link at all, or a media node you can see in the
  DOM but cannot navigate to.


## Photos off the CDN

  **Photos**: match the id and rebuild the URL —

  ```
  /pbs\.twimg\.com\/media\/([A-Za-z0-9_\-]+)/
  ```

  then `curl "https://pbs.twimg.com/media/<ID>?name=orig"` (the original upload, the same form
  `x-post.ts` prints) and read the image.


## Native video: sampled frames

  **Native X video — read it as SAMPLED FRAMES via `ffmpeg`, not just a poster.** The primary path
  is the same `tweet-result` endpoint this skill already uses for text (see «To check one tweet's
  text against the DOM» in `references/x-native.md` — the `token` parameter is required, or the body
  is an empty `{}`): its JSON carries a `video_info.variants[]` on each `mediaDetails[]`
  entry that has one — mp4s at several bitrates plus an `application/x-mpegURL` playlist. **A
  `tweet-result?id=<id>&lang=en&token=a` call covers that status's own media AND, when it is a quote-tweet, the
  QUOTED post's media too:** `quoted_tweet.mediaDetails[]` carries its own `video_info.variants[]`
  mp4 ladder, so a quoted post's video needs **no second call**. One ~8 KB
  payload carries the mp4 variants of both videos. A **reply's**
  video (or a parent post's, up a thread) still needs its own call against
  `tweet-result?id=<that post's own id>&lang=en&token=a`. And X allows a single status to carry more than one video,
  so walk **every** `mediaDetails[]` entry with a `video_info` — in the root's array **and** in
  `quoted_tweet`'s — not just index 0. For each video found, take the
  highest-bitrate mp4 variant as-is — no need to reconstruct a CDN path by hand
  (`bun run "SKILLDIR/scripts/x-video-variants.ts" "<status id>"` picks the variants and prints one
  JSON line per video — `owner`, `mp4`, `smaller[]` lowest bitrate last, `durationSeconds`,
  `poster`, `sheet{fps,columns,rows}`; by hand, as below) — and work in its own
  scratch dir (`mktemp -d`) so downloads and frames never overwrite or mix across videos:

  ```
  curl -s "https://cdn.syndication.twimg.com/tweet-result?id=<id>&lang=en&token=a"
  # → for EACH mediaDetails[] entry with a video_info (root AND quoted_tweet), pick the highest-bitrate
  #   entry in its variants[] whose content_type is "video/mp4".
  #   The SAME entry also carries `video_info.duration_millis` (size the grid below
  #   from it) and `media_url_https` / the `poster` — no DOM regex needed for either.
  workdir=$(mktemp -d)   # fresh dir per video
  curl -s -o "$workdir/vid.mp4" "<that variant's url>"

  # (a) ONE CONTACT SHEET — the default. One image, one image read, the whole arc at once.
  ffmpeg -i "$workdir/vid.mp4" -vf "fps=<rate>,scale=<w>:-1,tile=<C>x<R>" \
         -frames:v 1 -q:v 2 "$workdir/sheet.jpg"

  # (b) FULL-SIZE FRAMES — fall back to this when the sheet's cells are too small to read text.
  ffmpeg -i "$workdir/vid.mp4" -vf "fps=1/3,scale=1148:-1" -q:v 3 "$workdir/f_%02d.jpg"
  ```

  **Size the grid from `duration_millis`; do not hardcode it.** Mind the unit — the field is
  MILLIseconds and `fps` is per second, so the executable form is
  **`C×R ≥ ceil((duration_millis / 1000) × fps)`**; multiplying by the raw millisecond value asks
  for a grid a thousand times too large.
  Two reference points: a **27 s** clip → `fps=1, scale=360:-1, tile=6x5` (30 cells); a **92 s** clip
  → `fps=1/6, scale=640:-1, tile=4x4` (~96 s of coverage in one image). **Prefer (a):** one 4×4 sheet
  replaces ~15 separate image reads and shows the whole arc, including what the tweet text never
  mentions. Use (b) when the point turns on **reading text**
  in the frame rather than on the sequence of scenes. Keep the `mktemp -d`: a hand-made
  `/tmp/frames/...` path can fail with `Could not open file / Input/output error`.

  A 47 s screencast at `fps=1/3` gives 16 frames, each read as an image, and they carry the demo's
  entire content (counts, tab labels, card schemas), none of which is visible in the poster frame
  alone, which shows only the opening tab. This is a
  **sample, not every frame** — say so, and drop to a higher `fps` (or a scene-change extraction)
  if the content looks like it changes faster than the sampling interval.


## Burned-in subtitles: the subtitle band

  **Burned-in subtitles: crop the SUBTITLE BAND and tile it, rather than reading full frames.** When
  the narration is captioned into the picture — the norm for agent-POV and lore videos — the whole
  spoken track is readable without any transcription service, and a narrow vertical tile of just the
  caption strip is far cheaper and more accurate than full frames. A 1:52 video under a
  one-line post yields ~120 lines of narration this way.

  ```
  # (c) SUBTITLE BAND — one crop per ~28 s of video, each read as an image.
  # ⚠️ -y AND a per-chunk filename: without both, the second chunk hits an existing subs.png,
  #    ffmpeg declines to overwrite it, and every later Read silently re-reads chunk 1's tile.
  ffmpeg -y -ss <t> -t 28 -i "$workdir/vid.mp4" \
         -vf "fps=1,crop=1280:110:0:592,scale=760:-1,tile=1x28" \
         -frames:v 1 "$workdir/subs_<t>.png"
  ```

  The `crop=w:h:x:y` values are per-video — take one probe frame at full size, find the band, and
  reuse it (`1280:110:0:592` fits one 1280×720 video). ⚠️ **`fps=1` DROPS SHORT LINES, and it
  does NOT reliably leave a gap where one went missing.** A caption on screen for
  ~0.9 s can be absent from the 1 fps tile entirely and appear only at `fps=3`. A blank band between two lines is one tell, but a sub-second
  caption sandwiched between two longer ones leaves **no** blank at all — the tile just steps from
  one line to the next and reads as complete. So treat 1 fps as a MAP of the video's structure, and
  **when the transcript itself is the deliverable, run the whole subtitle pass at 2–3 fps** rather
  than resampling only the visibly empty stretches.
  ⚠️ **Raising `fps` means shortening `-t` (or growing the tile) — the two are one setting, and
  getting it wrong truncates silently.** `-frames:v 1` writes exactly ONE image, so the tile has to
  hold every sampled frame: **cells ≥ `-t` × fps**. `tile=1x28` with `-t 28` at `fps=1` is exactly
  28 and fits; leave both alone and switch to `fps=3` and ffmpeg fills the 28 cells after **9
  seconds**, writes the image and stops — the remaining 19 seconds of captions are simply not in the
  file, with a successful exit. So at 2 fps use `-t 14`, at 3 fps `-t 9` (keeping `tile=1x28`), and
  step `-ss` by that same chunk length.
  **Spoken narration with NO burned-in captions is not covered by the bands** — transcribe it instead
  (SKILL.md Step 6b.4, `watch-video`'s local-file mode).


## A frame-sequence claim: measure it

  **A FRAME-SEQUENCE claim needs a MEASUREMENT, not a description — and it is ten lines of array code.**
  When the post's claim is about the video's *construction* rather than its content ("stop motion",
  "consistent frames", "no flicker"), sampled frames tell you the story and say nothing about the
  claim. Decode every frame to small grayscale and take the mean absolute difference between
  consecutive frames. ⚠️ **Segmenting that curve into "stills" is valid only for HELD-FRAME footage**
  (stop motion, slideshows, animation on twos): on continuous motion nearly every pair crosses the
  threshold, the count is just the frame count, and the sweep below can still look stable. For those
  claims report the `diff` curve itself — spikes are CANDIDATE cuts and periodic jitter CANDIDATE
  flicker (fast motion produces both), so pull those frame numbers and look before naming either.

  ffmpeg alone computes that curve: `tblend=all_mode=difference` turns each consecutive pair into
  one |a−b| frame, and `signalstats` reports its mean luma as `YAVG` — the same number as a numpy
  `np.abs(v[1:]-v[:-1]).mean()` over the gray decode, on the raw 0–255 scale.

  ```bash
  S=96   # decode size
  ffmpeg -v error -i "$workdir/vid.mp4" -vf "scale=$S:$S,format=gray,tblend=all_mode=difference,\
  signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=$workdir/diff$S.txt" -f null -
  awk -F= '/YAVG/{print $2}' "$workdir/diff$S.txt" > "$workdir/diff.csv"   # line k = step INTO frame k
  awk -v th=0.5 'BEGIN{printf "0"} $1>th{printf " %d", NR} END{print ""}' "$workdir/diff.csv"  # starts
  ```

  The last line prints `starts`, the first frame of each still (`0 5 10 … 45` on a 5 s test clip
  holding 2 stills/s at 10 fps — 10 stills). For held-frame footage
  `freezedetect=n=-60dB:d=<shortest hold>` is a cross-check: it logs one `freeze_start` per still
  (10 on the same clip; the last hold runs to EOF and has no `freeze_end`).

  Then two controls, and neither is optional — without them the count is just a threshold you
  picked:
  - **Sweep the threshold.** Re-count at 0.3 / 0.5 / 0.8 / 1.0
    (`awk -v th=$th 'BEGIN{n=1} $1>th{n++} END{print th, n}' diff.csv`). If the count barely moves,
    the structure is the video's. ⚠️ A stable count of **1** is the opposite verdict — every
    transition sat below the sweep (a small or low-contrast change is diluted by a whole-frame mean).
    Then print the top values (`sort -g diff.csv | tail -20`) and re-sweep between ~3× the noise
    floor (next bullet) and 0.3. A stable result looks like **57–58
    stills across 0.3–0.8** on a «stop motion» clip. (Positive control on a synthetic clip holding 2 stills/s for 5 s:
    exactly 10 at every threshold.)
  - **Establish the noise floor** as the diff between two consecutive frames *inside* one held
    still, on the SAME background patch you compare across stills. Example:
    **0.083/255** inside a hold, against **1.3–1.5/255** for that background between distinct stills.
    The intra-hold figure understates what re-encoding a new still adds, so a ~16× gap is
    suggestive of a plate regenerated per still, not proof — a pasted plate re-encoded at each
    transition also moves. What the control does rule out is reading 1.3/255 as "identical" or as
    "different" with no reference at all.

  Feed `starts` back to `ffmpeg -vf "select='eq(n\,A)+eq(n\,B)+…',tile=CxR" -vsync vfr -frames:v 1`
  to get the **exposure sheet** — one cell per distinct still, the whole animation as one image, and
  the right thing to attach to the task. ⚠️ **Size `C×R ≥ len(starts)`** (58 stills → `tile=8x8`
  fits; 70 does not): `-frames:v 1` writes one sheet, so an undersized grid silently drops every
  still past the last cell — the same truncation as the subtitle tile above.

  Two more measurements need the frames as an array (illustrative; needs Python + numpy, on the
  raw decode `ffmpeg -y -v error -i vid.mp4 -vf "scale=$S:$S,format=gray" -f rawvideo f$S.gray`,
  `v = np.fromfile(...).reshape(n, S, S).astype(np.int16)`):
  - **Cumulative drift?** Take a background patch in every still and compute its distance from the
    FIRST still, for all k — a curve, not two points, because loss can oscillate or saturate. A flat
    curve with no trend means no visible accumulation in that patch; say which patch. Two
    points alone (first-vs-last 1.86, first-vs-middle 1.44) are weaker than the curve, but already
    argue against naive image→image chaining.
  - **Where does the variation live?** Take one frame per still, `u = v[starts]`, then
    `dev = np.abs(u - np.median(u, axis=0)).max(axis=0)` and the bounding box of `np.where(dev > 8)`.
    Coordinates are in the decode size `S`, so decode at `S=256` for this one. The box (at 256×256, for example
    x 55–168, y 70–188 around a character) is the region changing by MORE than 8 levels, not proof
    the rest is static: the 1.3–1.5/255 background variation above sits under that cut by design.

  ⚠️ `format=gray` measures LUMINANCE only — an equal-brightness hue shift reads as zero. Say
  "no luminance flicker", or swap `format=gray` for `format=yuv444p` and read `UAVG`/`VAVG` (the
  chroma differences) beside `YAVG` (drop the `key=` filter so all three print) when colour
  consistency is the claim.

  Report the numbers, not a verdict: this measures *what the file looks like*, never *how it was
  made*. A background near the noise floor fits a composited plate AND a masked edit; say what you
  measured and leave the pipeline to the author's own words.


## Audio: present, silent or speech

  **Check for audio before saying anything about it — don't assume it's unwatchable:**

  ```
  ffprobe -v error -show_entries stream=index,codec_type,codec_name -of csv=p=0 "$workdir/vid.mp4"
  ```

  If this lists no `audio` stream (common for screencasts, which are often video-only
  h264), say the video had **no audio to transcribe** rather than that "audio wasn't
  transcribed" — the latter implies a gap that doesn't exist here.

  ⚠️ **A PRESENT audio stream is not the same as AUDIBLE audio — measure the level before you
  report a gap.** A screen recording can ship a real AAC track that is digitally silent (how often is not established), and `ffprobe` cannot tell you that: it reports `aac (LC), 48000 Hz, stereo, 128 kb/s`
  exactly as it would for speech, so a stream-exists test produces a confident false caveat. One
  extra command settles it:

  ```
  ffmpeg -hide_banner -i "$workdir/vid.mp4" -af volumedetect -f null /dev/null 2>&1 \
    | grep -E "mean_volume|max_volume"
  ```

  A digitally silent track reads `mean_volume: -91.0 dB`, `max_volume: -91.0 dB`. **`max_volume` at the
  −91.0 dB floor (equal to `mean`) is what a track silent for its whole length reads — and also
  speech attenuated past the encoder floor (see below), so it is ambiguous on its own** —
  controls on synthetic AAC: `anullsrc` → −91.0/−91.0, a 440 Hz sine → mean −21.1 /
  max −16.3, and the same sine attenuated by 60 dB → mean −80.8 / max −76.3. So do NOT pick a
  loudness threshold like "> −50 dB": a genuinely quiet track sits far below it and is still not
  silent. A floor reading usually means a digitally silent track, but speech attenuated past the
  encoder floor reads the same, so treat it as uncertain, not as «nothing to transcribe».
  `watch-video`'s `frames.ts` (the transcriber you hand speech to) calls `max_volume` at or below
  −80 dB «silent» and below −30 dB «faint», and its procedure for a «silent» reading (a retry with
  the level raised when whisper is already installed) is the one to follow: hand the file over
  rather than ruling it out here. Quote both numbers either way, and flag audio as unwatched only if
  it was not transcribed.


## Speech: transcribe it

  **Signal that is SPEECH → transcribe it; «present, not transcribed» is not an ending for a talk or
  tutorial.** Transcription itself belongs to the sibling skill **`watch-video`, local-file mode** —
  it owns the whisper setup and **asks for consent before the first-run model download (~1.6 GB)**;
  do not run a transcriber inline from here.

  **Before any download or whisper, look for X's own subtitle track.** The video's HLS master
  playlist can list one (`#EXT-X-MEDIA:TYPE=SUBTITLES`), and it is the whole transcript for three
  small requests, with no model and no ffmpeg:

  ```
  # <n> = which of the post's videos, 0-based; out has to be a fresh path per video
  out="$workdir/subs-<id>-<n>.vtt"; rm -f "$out"
  m=$(curl -fsS "https://api.fxtwitter.com/i/status/<id>" | jq -r 'first(.tweet.media.videos[<n>].formats[]? | select(.container=="m3u8") | .url)')
  s=$(curl -fsS "$m" | grep 'TYPE=SUBTITLES' | grep -o 'URI="[^"]*"' | head -1 | cut -d'"' -f2)
  l=$([ -n "$s" ] && curl -fsS "https://video.twimg.com$s" | grep -v '^#')
  [ -n "$l" ] && { printf '%s\n' "$l" | ( while read -r p; do
      curl -fsS "https://video.twimg.com$p" || exit 1; done ) > "$out" || rm -f "$out"; }
  awk '{sub(/\r$/, "")} /-->/{t=1;next} !NF{t=0} t{ok=1} END{exit !ok}' "$out" 2>/dev/null && echo "captions: $out" || echo "no usable captions: transcribe"
  ```

  For a quoted post or a reply, pass that post's id. A failed segment discards the file, so a partial
  track is never read as the whole speech. Check that the last cue with text reaches the end of the clip, and
  name the source as X's captions. `no usable captions` → transcribe. What is X-specific there is getting watch-video a file:

  ```
  # 1. variants: one JSON line per video (root AND quoted); `smaller` is lowest bitrate LAST
  bun run "SKILLDIR/scripts/x-video-variants.ts" "<status id>"
  #    download the LAST entry of that video's `smaller` (or `mp4` when `smaller` is empty):
  curl -s -o "$workdir/vid.mp4" "<smaller[-1].mp4>"
  # 2. hand "$workdir/vid.mp4" to watch-video's local-file mode (name the language when you know it)
  # 3. frames at the moments the transcript names — remote seek, no full download
  ffmpeg -ss <sec> -i "<a ~720p entry of smaller>" -frames:v 1 -q:v 3 "$workdir/f_<sec>.jpg"   # one name per moment
  ```

  **For a LONG video whose point is speech, skip the «highest-bitrate mp4» download above** — it can
  be a 4K file of hundreds of MB; the lowest entry in `smaller` is enough for audio.
  **Fallback only when the script exits 2** (the syndication endpoint failed): fxtwitter lists the
  same ladder — `curl -s https://api.fxtwitter.com/i/status/<id> | jq '.tweet.media.all[] | {type,
  formats}'` (EVERY media entry, not `[0]`; a quoted post's is under `.tweet.quote`) — and take a
  ~640x360 variant from there.

  Expected sizes: a 30-minute talk at 640x360 is about 42 MB and transcribes to about 7 000 words,
  readable as plain text. Remote seek over the mp4 URL returns a 720p
  frame (~100 KB) without downloading the file; find the second with `grep -n '<phrase>'` on the
  `.srt`. A frame can show what the voice never names (a repo directory tree). **Whisper
  mangles proper names** (a project name split into two common words, a person's name turned
  into a celebrity's, model names) — take every
  name from the repo or a frame, not from the transcript. Do not quote how long transcription
  takes: it is not known.


## A claim that sound is synced to picture

  **A claim that the SOUND is synced to the picture («timed it perfectly with the animation») is
  measurable too — scene cuts against audio onsets, with a LOCAL-JITTER control.** A present,
  audible track still leaves you able to say nothing about speech, but a sync claim needs no
  listening.
  - **Cuts.** Reuse `diff.csv` from the frame-sequence recipe above (raw 0–255 scale). A hard cut
    is `diff > th`, merged with a REFRACTORY window anchored on the last KEPT cut — it prints each
    cut's frame number and time:
    `awk -v th=65 -v fps=24 '$1>th && (!last || NR-last>3) {print NR, NR/fps; last=NR}' diff.csv`
    (line `NR` is the step INTO frame `NR`). Three frames is 125 ms at 24 fps; at another rate use `round(0.125 * fps)` so the window keeps its
    duration. A transitive merge gives a different count (15 cuts instead of 17 on
    one clip), so say which rule you used.
    **Fix `th = 65` BEFORE you look at the result, and sweep other values only as a robustness
    check, never to pick the smallest p.** The cut count depends on it: 28 / 23 / 17 / 10 cuts at
    40 / 50 / 65 / 80 on one 27 s clip. Check it against the picture BEFORE touching the audio:
    look for scene changes the threshold MISSED, not only at the ones it found — on a DENSE sheet
    (`fps=6` or more), since the 1 fps contact sheet can skip a sub-second shot entirely. Dark or
    low-contrast cuts can sit well below 65. A second opinion from ffmpeg's own scene score:
    `ffmpeg -i vid.mp4 -vf "select='gt(scene,0.3)',showinfo" -f null - 2>&1 | grep pts_time` prints
    one line per frame over the score, with its `pts_time` (`n:` there counts OUTPUT frames, not the
    input frame number); a held-still test clip scored only ~0.05 per change, so tune X per clip. If
    neither recovers the cuts you can see, report the test as inconclusive.
  - **Onsets.** A log-magnitude spectral flux over 8 kHz mono, (94 onsets on
    that 27 s clip). Illustrative; needs Python + numpy — ffmpeg's `ebur128`/`astats` give
    loudness per window, a different detector whose latency and onset count would not match the latency calibrated below:

    ```python
    import os, numpy as np                # run as: workdir="$workdir" python3 - <<'EOF'
    workdir = os.environ["workdir"]       # a.raw = ffmpeg -i vid.mp4 -ac 1 -ar 8000 -f s16le a.raw
    a = np.fromfile(f"{workdir}/a.raw", np.int16) / 32768
    sr, hop, w = 8000, 80, np.hanning(256)
    L = np.log1p(np.abs(np.fft.rfft([a[i:i+256]*w for i in range(0, len(a)-256, hop)], axis=1)) * 10)
    f = np.maximum(0, np.diff(L, axis=0)).sum(1); f = (f - f.mean()) / f.std()   # half-wave, z-scored
    t = (np.arange(len(f)) + 1) * hop / sr
    on = t[[i for i in range(1, len(f)-1) if f[i] > 2 and f[i] >= f[i-1] and f[i] >= f[i+1]]]
    ```

    Autocorrelating `f` over lags of 0.3–2.0 s shows the pulse, but it is octave-ambiguous. When the two strongest lags are 0.30 s and 0.60 s, that is 200 or 100 BPM, and nothing in
    the envelope says which one is the beat. Report both lags rather than one BPM.
  - **One timeline.** Both raw dumps drop timestamps, so array index equals elapsed time only if
    both streams start at 0 and the video is constant-frame-rate. Check
    `ffprobe -v error -show_entries stream=codec_type,start_time "$workdir/vid.mp4"`: INDEX-derived times (audio samples, CFR
    video frames) need that stream's `start_time` added once. Rate fields cannot prove CFR, so
    either take the video cut times from frame PTS
    (`ffprobe -v error -select_streams v -show_entries frame=pts_time -of csv=p=0 "$workdir/vid.mp4"`,
    which already include
    the offset — do not add it again), or re-decode with `-vf fps=<rate>` so the index is time by
    construction. On the PTS path, run the `tblend` pass with `-fps_mode passthrough` too, or
    ffmpeg's default CFR sync may drop or duplicate frames and line `NR` stops matching frame `NR`;
    the `pts_time` that `diff$S.txt` prints beside each `YAVG` is already frame `NR`'s PTS. Line
    `NR` is the step INTO frame `NR`, so the cut's time is `NR/fps` on CFR and that `pts_time` on
    the PTS path — one frame (42 ms at 24 fps) is nearly the whole ±50 ms window, so get this right.
  - **Calibrate the detector's LATENCY first — on a synthetic click track, before any real
    number.** Build a few seconds of near-silence with 5 ms clicks at known times, run the same
    detector, and take the mean latency = (detected − true). It is −20 ms for the snippet above:
    an uncentred window labels each peak early. SUBTRACT the latency from every onset, which here
    moves each one 20 ms later.
  - **Count** the cuts within ±50 ms of an onset, AND print the count as a function of a global
    lag from −200 to +200 ms in 20 ms steps — match `cuts + lag` against the onsets, so a
    POSITIVE lag means the sound trails the cut — because sound can trail a cut by a frame or two. Take
    the profile's MAXIMUM as the statistic, and compute the same maximum over the same lag sweep
    in every null draw. Comparing the best lag against a null at one fixed lag is picking the
    winner after the race.
  - **Null.** Move EACH cut independently to a uniform point within ±J (J = 0.5 s) of where it
    was, truncated to the clip's own start and end on the SAME timeline as the onsets (if you
    re-zero, subtract ONE common origin from both streams, never each stream's own `start_time`,
    which would erase a real A/V offset). Take 5 000 draws. That keeps where the busy
    stretches are and breaks only the fine alignment. ⚠️ **Neither uniformly random times nor a
    whole-series circular shift is a valid null here.** Both move cuts into the quiet intro and
    outro, which lowers the baseline and makes sync look stronger than it is.

  Why both the calibration step and the max-over-lags null are there: with a ±50 ms window, one
  uncorrected constant decides the answer. On a 27 s clip with 17 cuts and 94 onsets, uncalibrated
  onsets at lag 0 match 11/17 (P(null ≥ real) = 0.02), while the calibrated maximum over the lag
  sweep is the same 11/17 at P = 0.28. So 20 ms of detector latency plus a fixed-lag test turn "no
  evidence that the cuts sit on sound events" into a «significant» reading. **Scope the verdict to cuts.** Sync within a shot (an
  impact, a wing beat, a pose change) is invisible to this test, so it can neither confirm nor
  refute sync overall. It measures cut-to-onset alignment and nothing else. Report the numbers,
  not the author's adjective.
  **Onset DENSITY sets the chance level.** 94 onsets in 27 s put a random time within 50 ms of
  one about a third of the time, so a bare «N/17 matched» means nothing without the control.
  A spectrogram is worth one image read alongside it, because it shows WHAT the sound is:
  `ffmpeg -y -v error -i "$workdir/vid.mp4" -lavfi showspectrumpic=s=1600x500:legend=1:scale=log "$workdir/spec.png"`.
  Clean harmonic stacks and flat-topped noise bursts fit a synthesised («Web Audio API») source. Say *consistent with* it: a spectrogram cannot prove how a
  sound was made.


## Whose footage is it: a re-upload check

A post may present a video as its author's own work while a reply names an earlier one. Do not settle
it from the reply, or from two contact sheets that look alike: two renders of one public script look
alike too. Download both mp4s and match every frame of the suspect clip against the other one
(Python + numpy). Run it again against an unrelated clip as the control.

```python
import subprocess, sys, numpy as np
def frames(path):   # 10 fps, 64x36 gray, each frame made zero-mean and unit-length
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", "fps=10,scale=64:36,format=gray",
                          "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
    v = np.frombuffer(raw, np.uint8).reshape(-1, 64 * 36).astype(float)
    v -= v.mean(1, keepdims=True)
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
a, b = frames(sys.argv[1]), frames(sys.argv[2])      # suspect, earlier
best, at = np.empty(len(a)), np.empty(len(a), int)
for i in range(0, len(a), 500):                      # in batches: all pairs at once is GBs on long clips
    r = a[i:i + 500] @ b.T
    best[i:i + 500], at[i:i + 500] = r.max(1), r.argmax(1)
off = (at - np.arange(len(a))) / 10                  # EVERY frame, not a sample of them
mode = np.median(off[best >= 0.9]) if (best >= 0.9).any() else 0.0
print("median", np.median(best).round(3), "p10", np.percentile(best, 10).round(3))
print("offset", round(float(mode), 1), "s; frames at >=0.9 AND within 0.2 s of it:",
      np.mean((best >= 0.9) & (abs(off - mode) <= 0.2)).round(3))
```

Read the last figure. Close to 1, with the control close to 0, means the suspect shows the same
pictures at about the same pace as one continuous stretch of the earlier clip. «About»: shuffling
within the 0.2 s tolerance (two neighbouring frames swapped) still passes, so claim no more than that.
Below that, print `off` and look: cuts and reordering show as jumps. A static or looping shot matches
several places equally well and `argmax` takes the first, and a blank frame scores 0 even against
itself, so such stretches are inconclusive, not a mismatch. Cropping, mirroring, a speed change or a
new overlay lowers the score, so a low score does not prove the footage is original.

Report the numbers, both post dates and both authors. A match shows the same pictures and timing. It
does not show that one file was made from the other (two runs of one deterministic script can render
identically), who made it, or whether it was reused with permission.

## Live, or rendered afterwards: look for the future on screen

  **A demo of something that reacts in real time (an instrument, a tracker, an AR overlay) → before you
  repeat "it works live", look for a value the frame could not have known yet.** Read one early and one
  late full-size frame for:
  - **a count of unscripted events shown with its FINAL total from the start** (`001 / 524` hits). When
    nothing set that number in advance, it is known only once the playing stops, so the picture was
    composed after the recording ended. Rule out first a total of time or frames (a fixed-length recording
    knows it), a scripted input (a set song or test sequence) and a session set to stop at N events; if
    you cannot, call it a clue;
  - **a timeline or waveform that draws events to the right of the "now" marker.** Alone it proves only
    that the picture lags the events by at least that much: a live view with a short buffer does it too;
  - a label such as `take 02` or an export watermark, which is only a hint.

  None of them shows that the system cannot run live: a live session can be logged and rendered later.
  So report three separate things: what the frames show, whether the author states a latency, and
  whether they answered the people who asked. For the last one, search
  `conversation_id:<root id> (latency OR realtime OR "real time" OR live)`, read the author's own replies,
  and open one or two of the most-liked questions, since search can miss a reply. A reply from `@grok`
  or a bystander that gives a figure is not the author's answer.


## Fallback: no variants list

  **`tweet-result` refused (403, `x-video-variants.ts` exits 2) does not mean no mp4** — try
  `curl -s https://api.fxtwitter.com/i/status/<id> | jq '.tweet.media.videos[]? | {duration, variants}'`
  first (a quoted post's video is under `.tweet.quote`).

  **Frames without saving the file** (no `ffmpeg`, or a download isn't wanted): open a 640–1280 wide
  mp4 URL itself in a browser tab and run this as a page script, then screenshot. It draws a 30-cell
  timestamped contact sheet over the page. A sample only, with no audio check. If `v.readyState`
  stays 0 or `v.error` is set, the browser did not load or decode it; black cells alone prove
  nothing (fades, dark scenes), so sample other timestamps.

  ```js
  const v=document.querySelector('video'); v.pause();
  if(v.readyState<1) throw new Error('not loaded yet: wait, then run again');
  const h=Math.round(300*v.videoHeight/v.videoWidth);
  if(!window.__sheet){const c=document.createElement('canvas'); c.width=1500; c.height=6*h;
    c.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#000;z-index:9999';
    document.body.appendChild(c); window.__sheet={c,i:0};}
  const s=window.__sheet, x=s.c.getContext('2d'); x.font='14px sans-serif'; x.fillStyle='#ff0';
  for(let n=0;n<6&&s.i<30;n++){const i=s.i, t=(i+0.5)*v.duration/30;
    await new Promise((ok,no)=>{const w=setTimeout(()=>no(new Error('seek stalled at '+t)),5000);
      v.onseeked=()=>{clearTimeout(w);ok()}; v.currentTime=t});
    x.drawImage(v,(i%5)*300,Math.floor(i/5)*h,300,h);
    x.fillText(t.toFixed(0)+'s',(i%5)*300+4,Math.floor(i/5)*h+16); s.i++;}
  s.i
  ```

  Run it again until it returns 30: six seeks a call keeps inside a driver's script time limit, and
  a stalled seek keeps the cells already drawn. Reload the tab before another video.

  **Fallback — only when the `variants` list isn't reachable** (`tweet-result` fails, or the post
  isn't publicly embeddable): the poster frame's CDN path still works, but **do NOT rebuild it
  under `/media/`.** It lives on deeper, differently-shaped paths
  (`ext_tw_video_thumb/<video-id>/pu/img/<file>.jpg`, `amplify_video_thumb/<video-id>/img/<file>.jpg`),
  so reconstructing from a captured id alone yields a URL that does not exist. **Keep the whole
  matched path** and fetch that — match against the whole page HTML, not just the article subtree:

  ```js
  document.documentElement.innerHTML.match(/pbs\.twimg\.com\/(?:ext_tw_video_thumb|amplify_video_thumb)\/[^"'\s)\\]+/g)
  ```

  then `curl "https://<matched>?format=png&name=4096x4096"` (strip any existing `?name=`/`?format=`
  query first), then read the image. The poster comes back as a valid PNG at the video's own size. A single poster frame can be the whole substance of a post (a full README diff, a
  `Cargo.toml` with version, license and repo URL),
  but it is still ONE frame — reach for the `ffmpeg` path above whenever the mp4 is reachable at
  all.

  **Dedupe the matches and take the SHORTEST — a match can carry an escaped tail.** The
  exclusion class above stops at `\`, but `&`, `q`, `u`, `o`, `t` and `;` are all ordinary
  characters, so an `innerHTML` occurrence followed by `&quot;` is captured with that tail attached
  and shows up beside the clean match as a second "unique" URL. `.replace(/&quot;.*$/, '')` on each
  match, then dedupe, before you count or fetch anything.


## The poster frame as evidence

  **Read the poster frame FIRST when the post claims a demo but links nothing — the address bar is
  in the picture.** A screencast's poster usually shows the browser chrome, and the URL in it is the
  cheapest evidence about what was recorded. Example: `entities.urls` is
  empty and no reply carries a link, and the poster shows
  **`127.0.0.1:4173`** — the default `vite preview` port. The same frame also gives the app's name,
  its whole UI and the numbers on screen.
  **Say what that actually proves, which is less than it feels like.** It establishes that **the
  instance being demonstrated was local and the post supplied no public URL** — not that no public
  deployment exists, since an author can record locally and deploy elsewhere. If availability is
  what the task turns on, keep looking (the author's other posts, a repo, a pinned reply) and report
  the local address bar as evidence rather than as the answer.

  **The count of unique video IDs among the poster-path matches is a cheap workload signal — but
  normalize first, and it is not an exact post count.** The regex captures the whole matched path
  including any query string, so the same video served with a different `?format=`/`?name=` shows
  up as two "unique" matches — strip the query string and dedupe on the id segment right after
  `ext_tw_video_thumb/`/`amplify_video_thumb/` before counting. Even normalized, one post can carry
  more than one video and the match runs over the whole page (which may include quoted/reply
  media), so **treat the id count as a rough sizing hint for the Step 5 read, not a post count** —
  it tells you native video is present and roughly how much, before you've read a word.

  If the fetch 404s, the URL shape may have changed for that post — read the real `src` off the
  `video`/`img` element and use it verbatim rather than pattern-building.

  One browser driver redacts a bare media id or a `src` carrying a query string, with two different
  messages that need two different defangs — a dot-defang works only for the bare id, not for a `src`
  with `?`, `&` or `=`. Return either one through the matching recipe in
  `references/browser-traps.md`.
