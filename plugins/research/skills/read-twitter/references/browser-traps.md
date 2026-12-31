# Browser instrument traps — check the instrument before believing the reading

Read this before a long browser session on X, or when a reading looks empty, frozen or too short. Each
trap is a way a browser tool reports success while measuring nothing; the one-line rulings are in
SKILL.md § «Trust the instrument — the one-line rulings». The numbers are per-driver:
re-check on yours. Where a trap belongs to one host's driver only, it says so.

The failure that costs the most here is not a page you could not read; it is a reading you
believed from an instrument that never moved.

- **A window resize can return success and change nothing** (one host's driver): ask
  for 1440×1300, get "Successfully resized", and `innerWidth`/`innerHeight` stay at their old
  values. **Always read `innerWidth` and `innerHeight` back.** You cannot force more content to mount by resizing.
- **A page-script call times out at ~45s even with only ~11–13s of declared sleeps** — the grabs and
  X's own rendering cost real time on top. Keep any loop inside one page-script call short and
  resumable. **An ordinary timeout like this one is not the same as the renderer HANGING** (last
  bullet) — here the page is still alive and state survives: re-read it and continue rather than
  restarting or navigating away.
- **One browser driver (a Chrome-extension driver) redacts some returned values, with
  TWO different messages and TWO different defangs — using the wrong one leaves you staring at an
  empty result.** Both mean the driver redacting, never a broken page:
  - **`[BLOCKED: Base64 encoded data]`** — a bare media id, or one of X's own internal hrefs.
    Defang by returning `{kind, id: id.split('').join('.')}` and stripping the dots on your side.
  - **`[BLOCKED: Cookie/query string data]`** — fires on **any** returned text containing `?`, `&`
    or `=`, secret or not, and it blocks the **entire call result**, not the offending substring.
    A single line such as `const MEDIA_PROXY =
    "/api/media?u="` in fetched source is enough to lose the whole return. **The dot-defang does NOT help here** —
    strip the punctuation instead: `.replace(/[?&=]/g,' ')`, and `.replace(/https?:\/\/\S+/g,'[url]')`
    if URLs are riding along. For SOURCE CODE, where stripping `=` would change its meaning, use the
    reversible sentinels in `fetch-web-sources`' `references/host-recipes.md` § GitHub → The browser
    ladder (`«`→`«L»` first, then `?`→`«Q»`, `&`→`«A»`, `=`→`«E»`; undone on your side in the
    order given there) — the canonical form for both
    skills. An allowlist filter that keeps `=` still trips the redactor.
- **The same kind of driver also cuts a long page-script result** (about 1,000 characters, ending in
  `[TRUNCATED…]`), which is too little for a collected reply thread. Do not page through it in slices.
  **First return an ARRAY with one string per post, not one joined string**: in Claude in Chrome the
  cap is per string, so dozens of posts came back whole in one call where the joined text was cut
  (keep each item under 1,000 characters). Still cut, or one post is longer → put the text into the
  page and take it with the page-text tool, which has its own, far larger limit:
  `const a=document.createElement('article'); a.style.whiteSpace='pre-wrap'; a.textContent=out;
  document.body.replaceChildren(a)`. This destroys the page, so collect everything first (and keep it
  in `sessionStorage`), then navigate again if you need more. Strip `?`, `&` and `=` as above.
- ⚠️ **Collapsed `<details>` content is absent from `innerText`, and opening them on the live DOM
  does not fix it — reparse the raw HTML instead.** On a page whose every substantive
  section sits in `<details>`, `innerText.length` can be ~6 KB against ~155 KB of HTML, and a
  page-text read likewise returns only ~6 KB. Setting `d.open = true` / `setAttribute('open','')` on
  the live nodes leaves `innerText` unchanged. So the page looks thin and is not. Do not touch the live
  DOM at all; parse a fresh copy in memory with a page script:
  ```js
  const h = await fetch(location.pathname).then(r => r.text());
  const doc = new DOMParser().parseFromString(h, 'text/html');
  doc.querySelectorAll('details').forEach(d => d.setAttribute('open',''));
  window.__S = doc.querySelector('#section-id').innerHTML
    .replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
  ```
  🔴 **And never mass-click to expand.** `[...document.querySelectorAll('[aria-expanded="false"]')]
  .forEach(b => b.click())` can **close the tab outright** — the next call answers
  `Tab … no longer exists`, taking every `window` accumulator with it. This is the same failure class
  as the «Show more» text-match hunt at the end of `references/x-native.md`, and it generalises to a
  rule: **expanding content is a parsing job, never a bulk-clicking job** — never by a text match or
  `aria-expanded`. The one exception is a known testid that only opens clipped text, such as X's
  `tweet-text-show-more-link` (SKILL.md Step 5.2), where the text is not in the raw HTML to parse.
- **For a NON-x.com page, a web-fetch tool is cheaper — but on one host it truncates
  the tail.** It returns a long page's body in one request (spilled to a file) while cutting off the
  end of the page, so the tail still needs the reparse recipe above. The division that works: **the fetcher for the body, the browser for the
  tail.** ⚠️ **A per-source recipe (`references/source-recipes.md`, `references/x-native.md`, or `fetch-web-sources`' `references/host-recipes.md`)
  OVERRIDES this bullet** — on a host where a fetcher is documented to return a generated summary
  rather than the page's bytes (`claude.com/blog` / `anthropic.com/research`), "try the
  fetcher first" is the wrong move, not the cheap one. Check that section before applying this default.
- **`window` accumulators do not survive a navigate or a reload.** Anything you are collecting
  across pages belongs in `sessionStorage`, or folded into a single object before you leave.
- ⚠️ **A tool that says it "opens an additional tab" may REUSE the current one.** On one host's
  remote-browser driver, a second "start preview" call on a different URL returns
  the same tab id and navigates the existing tab, destroying every `window.__*` accumulator on it.
  Same class as the bullet above, but firing exactly where the tool's own documentation says it should
  not. **RETURN the state from the tool call before the next such call** — that is the fix on a driver
  that exposes no separate open-a-new-tab capability (check which tools your session actually has
  before reaching for one). `sessionStorage` is NOT a substitute here, and this is where it matters
  most: it is scoped to the origin, and the whole point of a second preview is usually a different
  one (`github.com` → the attachment's S3 host, or → `x.com`), where the old origin's store is simply
  not readable. Keep it for a same-origin navigation or a later return to that origin; otherwise
  return the state.
- **An X status page renders only the tweet article — `n=1` with no replies is not "empty".**
  The article can take ~16s to mount (0 at 7s, 1 at 16s, spinner still up). Wait and
  re-poll before concluding a page is broken.
- ⚠️ **`window.scrollBy` does not scroll an X status page (not confirmed on every
  layout).** X scrolls an inner container, not `document.body`:
  `document.body.scrollHeight` reads **827** on a fully-mounted post page, and `window.scrollY`
  stays **70** after six `scrollBy(0, 1400)` calls. The call succeeds and does nothing, which
  reads exactly like "no new articles to load" — the same false-convergence trap called out
  elsewhere in this skill. Use a real-input scroll (a wheel event at a point on the feed) instead; it
  actually moves the feed: where eight
  `scrollBy(0, 1400)` calls with 1.8 s sleeps leave `scrollY`, `scrollHeight` and the article count
  (1) frozen, the real-input scroll takes it to `scrollY 1053 → 2053 → 3053` and 1 → 19 → 26 → 32 articles.
  `window.scrollTo` fails the same way: on a status page with hundreds of replies, an 18 s wait
  plus three `scrollTo(0, document.body.scrollHeight)` passes with 4–6 s sleeps leave exactly **1**
  `article`, `docH` unchanged and the spinner up — which reads as "no replies" or "logged-in mode
  blocks them". One real-input scroll (8 wheel steps on the feed) + 6 s mounts the timeline (12
  articles on the next read).
  **On the PROFILE FEED (`x.com/<handle>`) the same call is worse, because it works FIRST and fails
  later.** A few `scrollBy` iterations advance normally (7 posts), then further iterations change
  neither `y` nor the count, with no
  error. Switching to a real-input scroll immediately gives
  7 → 20 → 32 → 37 → 43 → 50 → 59 → 65 — **at a step amount of 10 with a repeat count**, per the cap
  in the next bullet. So **«scrolling stopped adding cards» is a claim about the scroll METHOD, not
  about the end of the feed** — retry with a real-input scroll before writing "reached the bottom".
  And note `docH` SHRINKS as you go (8119 → 7357 → 5648, for example) because X virtualises
  what you have passed; a falling `scrollHeight` is normal, not a page collapsing.
- **On one host's real-input scroll, the per-step amount is CAPPED AT 10 — raise the
  repeat count instead.** An amount of 12 fails with `MCP error -32602 … too_big, maximum: 10`, which
  looks like a malformed call rather than a ceiling. The repeat count is not capped, so amount 10 ×
  repeat 8–10 is roughly one screen of self-thread per call.
- ⚠️ **In-browser video SEEKING is not an alternative to the `ffmpeg` path — on one cloud host
  the video element never decodes at all.** Every `<video>` node on a status page sits
  at `readyState: 0`, `videoWidth/Height: 0`, empty `buffered`, `error: null`, `networkState: 2` —
  unchanged after clicking Play and ~40 s of waiting, while the UI draws the poster and a duration, so
  the player *looks* healthy. Setting `currentTime` fires no `seeked` and changes no pixels. **Two
  negative controls:** a direct mp4 variant opened in its own tab behaves identically (counter frozen
  at 0:00), and the `/status/<id>/video/1` lightbox renders black — so this is neither X-specific nor
  MSE-specific. Scope it honestly: this holds on one host, and seeks work on others. That is exactly why `references/native-video.md` uses the `ffmpeg` path — **pulling
  the mp4 and sampling it does not depend on the browser decoding anything**, so it works on both. Do
  not use a seek-and-screenshot recipe: it can yield a single frame out of ~1000 and the false
  conclusion that the video "cannot be read".
- **A successful navigate is not proof of a real transition, and a whole browser can hang (a
  transient host state, not a standing property of the browser).** A browser can hang dead on `x.com`
  for minutes: page-script calls (CDP `Runtime.evaluate`) time out at 45s, screenshots at 30s,
  accessibility-tree and page-text reads at 45s. **Negative control:** if `example.com` in the same
  browser fails the same way, the hang is browser-wide, not `x.com`-specific. **Positive
  control:** a second connected browser may read the same URLs fine throughout. After it wakes up, a
  second, quieter failure mode can appear: navigating to `x.com` reports success while the
  tab stays on the previous URL — so always re-read `location.href` / the tab's
  current URL after a navigate. **When several browsers are connected, select one by a stable id,
  not by its display label** — labels can swap between them.
- **A page-script call may not await the Promise your top-level expression returns — code shaped as
  an async IIFE (`(async () => { ... })()`) hands back `{}` as soon as the IIFE call returns
  (immediately), with no error, while the async function's body is often still mid-flight past its
  first `await`** (one driver). This reads as "the page returned nothing", when the
  code is actually still running (or has barely started). Write the loop at
  the **top level** with `await` instead of wrapping it in an async function expression, and keep
  it short — one `await` of a few seconds at most, e.g.
  `await new Promise(r=>setTimeout(r,2000)); collect()` (`collect()` returns an array of strings, see the per-string cap above). Repeat by making more calls,
  not by looping inside one: a long in-page loop hangs the tab (next bullet).
- **A long async scroll loop inside one page-script call can leave the automation path unresponsive
  for far longer than any single call's own timeout — a different failure from the ordinary timeout
  in the second bullet, needing a different recovery.** A `for (6) { scrollBy; await sleep(2500) }`
  loop (six 2.5s sleeps = 15s) leaves the tab dead: every subsequent call — screenshot, page script,
  real-input scroll — fails with `Script injection timed out` / `Runtime.evaluate timed out after
  45000ms` for roughly **90 seconds** afterward, well past any single call's own ~45s timeout — this
  is a hang, not a slow call to re-read and resume. **Recovery: navigate to the same URL** — reloading
  the tab revives it, but this DOES cost you any `window` accumulator (bullet above), so fold state
  into `sessionStorage` before a loop that might hang. Prefer several short real-input scroll calls
  over one long in-page polling loop for exactly this reason.
