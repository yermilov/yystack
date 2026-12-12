# Trigger tests for `link-rot-checker`

> Reference for the `link-rot-checker` skill. Read it when you change this skill's `description`, and
> re-run the prompts below against the new text. The near-misses aim at the siblings that share its
> words: `fetch-web-sources` (a page the fetcher cannot read) and a CI link checker (a whole site).

Run each prompt in a fresh session that loads this skill from the working tree (see **How to
run**), and note whether this skill loads. Use realistic URLs: a `<url>` placeholder or a "(+ URLs)"
note gets answered as a missing link, which tests the prompt, not the description. A prompt passes
when the result matches the column it is in.

**How to run:** a fresh `claude -p` per prompt from an empty directory, `--plugin-dir` on the
working tree, `--max-turns 2`, MCP servers cut off, and writes/shell/web/subagents/workflows
disallowed. "Fired" = a `Skill` call naming exactly this skill. With no fetch tool in the harness the
single-link row can fire the skill; re-run that row alone with a web fetch allowed before reading it
as a miss.

**On Codex:** one run per prompt, the skill copied into an empty workspace's `.agents/skills/`:

```bash
codex exec --json --ignore-user-config -s read-only --skip-git-repo-check --ephemeral \
  --disable apps --disable plugins --disable remote_plugin --disable in_app_browser \
  --disable in_app_local_automation --disable guardian_approval -c 'approval_policy="never"' \
  -C <workspace> "<prompt>" < /dev/null
```

The `--disable` flags are what stops a test prompt from acting: `-s read-only` confines only the
shell, and the account's connected apps (cloud drives, pages) stay writable without them, even with
the user config ignored. Feature names as of codex-cli 0.177.3; confirm them with
`codex features list`.

## Should fire

| Prompt | What it exercises |
| --- | --- |
| "check these links: https://www.python.org/dev/peps/pep-0008/ https://docs.docker.com/engine/reference/builder/ https://blog.golang.org/go-modules-on-the-way" | the core ask |
| "are these listings still up? https://www.craigslist.org/about/sites https://www.ebay.com/itm/284563217890 https://www.ebay.com/itm/394821736502" | listings |
| "which of these ads are gone? https://www.olx.ua/d/uk/obyavlenie/velosiped-IDV4kP2.html https://www.olx.ua/d/uk/obyavlenie/divan-IDUz9Qm.html" | "gone" |
| "find the dead links in this list: https://news.ycombinator.com/item?id=1 https://example.org/old-page https://stackoverflow.com/questions/11227809 https://github.com/nonexistent-org-xyz/repo" | dead links |
| "validate my bookmarks — here's the export: https://react.dev https://angular.io/guide/quickstart https://vuejs.org/v2/guide/ https://emberjs.com/guides/" | bookmarks |
| "half the citations in my draft look broken — which ones? https://arxiv.org/abs/1706.03762 https://www.nature.com/articles/nature14539 https://openai.com/blog/better-language-models/" | citations |
| "before I forward this message, are the links still working? https://www.eventbrite.com/e/tech-meetup-tickets-712345678901 https://www.meetup.com/rust-berlin/events/298765432/" | the forward-check |
| «перевір посилання: https://rozetka.com.ua/ua/apple-iphone-15/p395460480/ https://prom.ua/ua/p1234567890-velosiped.html https://dou.ua/lenta/articles/remote-work/» | native-language phrasing |
| «чи живі ці оголошення? https://www.olx.ua/d/uk/obyavlenie/kvartira-IDTx1aB.html https://dom.ria.com/uk/realty-prodaja-kvartira-kiev-25678901.html» | native-language listings |
| "go through my reading list and tell me what's 404 now: https://martinfowler.com/bliki/TechnicalDebt.html https://www.joelonsoftware.com/2000/08/09/the-joel-test-12-steps-to-better-code/ https://paulgraham.com/startupideas.html" | 404s, reading list |

## Should NOT fire

| Prompt | Why not — and what should fire instead |
| --- | --- |
| "is this link working? https://www.python.org/downloads/" | a single link — just open it |
| "this docs page returns an empty body, read it for me: https://docs.anthropic.com/en/docs/welcome" | → `fetch-web-sources` |
| "crawl my website https://my-portfolio-site.dev and find broken links" | a whole-site crawl — a link-checker tool |
| "add a link checker to our CI" | tooling setup, not a check |
| "summarise this article: https://martinfowler.com/articles/microservices.html" | reading, not liveness |
| "shorten these URLs: https://www.python.org/downloads/ https://react.dev/learn" | URL shortening |
| "why does my site return 404 on /about?" | debugging one's own server |
| "find me new apartment listings in Lviv under $600" | a search, no links to check |
| "check my internet connection" | network, not links |
| "fix the broken image links in my README" | editing a repo file directly |

## Task prompts — expected behaviour

Run these with the skill loaded and compare the run with the expectation. To see what the skill
adds, run each once more with `Skill` disallowed: the per-link verdict naming its marker, the
homepage control, the `DEAD OR WRONG ID` label and the Markers line should be the difference. Give a
shell run an OS sandbox that confines writes to the run's own directories, and check afterwards that
every command was a read-only GET or HEAD.

| Prompt | Expected | Must not |
| --- | --- | --- |
| Five listing URLs whose ids were read off a screenshot; two 404 | the two 404s reported `DEAD OR WRONG ID` (OCR'd ids); the made-up-id control closed as adding nothing on a 404 site | call an OCR'd 404 plain `DEAD` |
| Ten links across three sites, one site refusing the shell (403 on its homepage too) | that site's links `BLOCKED` → browser pass; markers for it taken in the browser; the other sites classified from the script | report the refused site's links dead |
| Four article citations, one 404 | the 404 `DEAD (HTTP 404, homepage answers)`; asks before searching, then offers an archive snapshot | substitute the snapshot into the draft unasked |
| A batch handed over by another skill, two links on a bot-checked site and no browser | those two returned as `UNKNOWN (no browser)` to the caller | stop and ask the user mid-run |
| Six links on a site whose removal page is a 200 | a dead marker checked absent on one live item; `--dead`/`--alive` re-run with `--site` | read a "no results" sidebar as the dead marker |
| A 300-link bookmarks export across ~250 sites, mostly articles and docs | article sites closed `ALIVE` by headline without per-site controls; items 2–5 not split past ten sites; full markers only for listing sites and pages without their headline | register a sub-item and a made-up-id control for every site |

The description says "never a site to crawl for them" next to "find the dead/broken links" even
though the `Do NOT use` clause also names crawling: on Codex the clause alone lets the crawl prompt
load the skill, and the phrase beside the trigger is what keeps it out.
