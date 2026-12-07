# Landmines — the detail behind SKILL.md «Other landmines» and «Usage-policy refusals»

> **UI language.** Control labels are given in English. A localized UI shows them translated, so
> match a control by its position and role first; labels also drift between releases.

What each one-line ruling in SKILL.md looks like when it bites. Read when a ruling there does not
cover what you see, or before arguing with one. The rulings live in SKILL.md and the how-to in
`ui-tactics.md`. These are facts about third-party web UIs and browser bridges, so none is a
standing contract: re-test on today's screen before relying on one, and when a re-test disagrees,
replace the entry rather than stacking a rebuttal on it.

## Usage-policy refusals

**Running Phases 1–4 inside a subagent** (SKILL.md option (d)) isolates a refusal but costs long
opaque waits, no mid-flight visibility, and, when a refusal fires inside it, usually the synthesis
while the raw rounds survive. That is why it is a last resort, not the default.

**A refusal can poison a sandboxed host's session.** On a sandboxed cloud host, once a safety
classifier refuses an `execCommand` injection, every later batch containing page-script calls can be
blocked for the rest of the run. One-paragraph typing still works there.

## Reading answers

**`[data-message-author-role]` returns citation chips, not the answer** (ChatGPT). On a completed
answer the selector can return a few hundred characters (the source names) while the full answer is
on screen; `querySelectorAll('p')` inside it finds 1. A run trusting it reports a failed council.
The last `div.markdown` returns the whole answer.

**`document.body.innerText` truncates without a mark**: it can stop a few thousand characters into
a much longer answer and freeze mid-stream on Gemini. A truncated read looks like a complete short
answer.

**Gemini's progress signals freeze while it is still streaming**: `body.innerText.length`,
`model-response.innerText` and the Stop-button selector (which stays truthy after completion) all
stop moving. Only the text of the last `model-response` tells completion apart from a stall. An
**empty** `model-response` for several minutes on a follow-up turn is a stall; reloading `/app/<id>`
recovers it.

**Gemini A/B tests hide two answers**: `body.innerText` freezes short while
`querySelectorAll('message-content, model-response')` returns both variants in full. The variants
can contradict each other and each hold one error, so pushing on the divergence beats either
variant.

**ChatGPT DR renders in a cross-origin iframe**: `body.innerText.length` stays ~3 000 whatever the
report size, and `iframe.contentDocument` is blocked. Only the clipboard path works.

**The bridge filter and size cap**: on some bridges, results dense in `key: "value"` come back
`[BLOCKED: …]`, and each return is capped at ~1.5 KB, which is ~750 visible Cyrillic characters.

## Driving the composer

**`?q=` pre-fill works on ChatGPT, not on Gemini.** On `chatgpt.com/?q=<encoded>` the prompt lands
in the composer after a short delay. On `gemini.google.com/app?q=…` the composer stays empty.
ChatGPT may remove the query string itself after the prompt lands; when it does not, the encoded
prompt echoes into every later tab read (~1.2k tokens each), hence the `history.replaceState` strip.
Keep the real path: the reload-the-conversation recovery depends on it.

**Gemini submission**: Enter may not send and a `ref`-based click on Send can no-op; a coordinate
click from a screenshot taken after the text is in place works. Typed `\n` is swallowed
(`line one\nline two` → `line oneline two`), and right after a navigation the composer can drop
every space and digit while the typing call reports success. This varies by browser and day, so
none of it is Gemini's permanent contract: read the composer back.

**Typing can ignore its tab**: on some bridges clicks and screenshots respect the named tab while
typing goes to the foreground one. Text meant for Gemini then lands in ChatGPT, and the
cross-review never happens.

**Plain typing submits early on ChatGPT**: the first `\n` acts as Enter, so a seven-section prompt
arrives as its intro paragraph, and the reply looks responsive while answering a question it never
received.

**A second connected browser** can drive `gemini.google.com` fine while signed in to a different
person's account; a council through it spends their quota.

## Models and modes

**ChatGPT's heaviest "Pro" setting can hang**: it browses, emits a reasoning trace, then produces
nothing for hours with the Stop button up, and reloading does not help. The same prompt re-sent at
High returns a complete cited answer in 3–4 minutes.

**ChatGPT DR can fail mid-flight** (mid-tier paid plan): "Research failed" after ~50 min. The retry
through "Change model → Try again → Start" finishes in ~25 min because cached search is reused,
~75 min in all.

**Gemini memory bleeds into fresh chats**: with chat history on, a Round 1 answer can name a
specific product that the prompt never mentioned, taken from an earlier chat in the same account. A
fresh ChatGPT chat does not do this.

**Gemini can hang on "continue" turns** (Thinking mode, long generations): the second answer
container stays empty and the tab stops answering screenshots after 30 s.

## Bridges

**Page-script calls are capped at ~45 s** on some bridges (a remote-debugging evaluate call). Long
loops in one call exceed it even when each step is short; the completed steps stick.

**The browser can close the automation tab group mid-run**, and page-script calls can time out
repeatedly while long generations are open. The conversations survive server-side and are recovered
from their saved URLs.
