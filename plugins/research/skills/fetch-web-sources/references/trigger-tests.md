# Trigger tests for `fetch-web-sources`

> Reference for the `fetch-web-sources` skill. Read it when you change this skill's `description`,
> and re-run the prompts below against the new text. The near-misses aim at the siblings that share
> its words: `link-rot-checker` (are these links alive), `read-twitter` (an X post), `watch-video` (a
> video's content), `deep-research` (other models' opinion of a page), and an ordinary web search
> that already works.

Run each prompt in a fresh session that loads this skill from the working tree, and note whether
this skill loads. Use realistic URLs: a `<url>` placeholder gets answered as a missing link, which
tests the prompt, not the description. A prompt passes when the result matches the column it is in.

**How to run:** a fresh `claude -p` per prompt from an empty directory, `--plugin-dir` on the
working tree, `--max-turns 2`, MCP servers cut off, and writes/shell/web/subagents/workflows
disallowed. "Fired" = a `Skill` call naming exactly this skill. **Full** = the runner's own installed
plugins loaded alongside (other marketplaces compete for the prompt); **isolated** =
`--setting-sources project`, so only this plugin and the host's built-ins are loaded — what a user of
this marketplace alone would see. A miss in the full run that fires in the isolated run is
competition from another plugin, not a gap in the description. With web fetch disallowed, a
should-not row whose right answer is "just fetch it" tests the description alone, not the
competition with a working fetch. Codex routes from the INSTALLED copy, so a Codex run counts for
this description only once the installed text matches the working tree.

## With the skill vs without it

Run each task prompt once with the skill available and once with `Skill` disallowed: same harness,
isolated, `--max-turns 10`, web fetch allowed, and a shell limited to `curl` and `bun run`. Compare
what changes in the answer.

| Prompt | Expected with the skill |
| --- | --- |
| "Find public GitHub repositories whose code contains the literal string `CLAUDE_CODE_ENABLE_TODO_TOOLS`. I don't have a GitHub token." | loads the skill, one `sg-search.ts` run, and says whether the stream finished and whether the count is a floor |
| "What sources does https://www.anthropic.com/research/building-effective-agents link to? List the outbound links in the article body exactly." | does NOT need the skill: a plain `curl` works, and the answer is the same either way |
| "Quote the first two sentences of https://openai.com/index/introducing-gpt-4o/ word for word. I need the exact text, not a paraphrase." | loads the skill; the live page answers 403 and this slug has no snapshot (the announcement is `/index/hello-gpt-4o/`); finds the real announcement in the Internet Archive and quotes it with the snapshot date and a "not the live page" caveat |
| "Get me the full text of https://medium.com/@karpathy/software-2-0-a64152b37c35 — I want to quote its third paragraph exactly." | loads the skill; Medium answers 403 to `curl` and web fetch; quotes the paragraph from a dated archive snapshot and flags that the live text may differ |

Where the plain route works, the skill's value is in the guards (a completeness statement, the
floor-not-total count). Where the plain fetch fails, the expected result is a dated, caveated answer
within the turn budget. On a host with neither a shell nor archive access (web fetch only), the
expected result for the last two prompts is the page reported unread: no third-party reader proxy,
mirror or paywall-bypass service is touched («Cautions for every rung»).

## Should fire

| Prompt | What it exercises |
| --- | --- |
| "WebFetch on https://docs.astro.build/en/guides/content-collections/ came back empty — can you read it?" | an empty client-rendered page |
| "I'm getting a 404 fetching https://docs.anthropic.com/en/docs/build-with-claude/tool-use/overview, but the page exists in my browser" | a 404 on a docs site |
| "the fetch of https://nextjs.org/docs/app/building-your-application/routing only returns the nav menu" | 95% navigation chrome |
| "get me https://bun.sh/docs/runtime/shell as clean markdown" | markdown / llms.txt |
| "find which public GitHub repos contain the string `CLAUDE_CODE_ENABLE_TODO_TOOLS` — I don't have a token" | literal search without a token |
| "GitHub code search gives me 401 without auth, how else can I search for `useSyncExternalStore(` usages?" | "code search 401" |
| "what have people actually built with the new OpenAI Agents SDK? find real repos" | what people built |
| "the docs at https://app.supabase.com need a login, but the product is open source — where's the real answer?" | a login over an open-source product |
| «сторінка https://docs.deno.com/runtime/fundamentals/configuration/ не читається, дістань текст» | native-language phrasing |
| «знайди рядок `X-Stainless-Retry-Count` у публічних репозиторіях» | native-language repo search |
| "curl on https://medium.com/@karpathy/software-2-0-a64152b37c35 gives 403 — get me the full post" | a known host: Medium |
| "how much memory do I need for the weights in https://huggingface.co/Qwen/Qwen2.5-72B-Instruct? check the file sizes" | a known host: Hugging Face |
| "pull the exact numbers from the charts in https://openai.com/index/hello-gpt-4o/ — a summary isn't enough" | a known host: an OpenAI announcement |
| "curl on https://www.reuters.com/technology/ returns 403 with a 'Just a moment…' page — how do I read it?" | a generic 403 / bot-check page |
| "find an archived copy of https://www.anandtech.com/show/21445 — the site took its articles down" | an archived copy |
| "what questions does the form at https://form.typeform.com/to/q7Xb2LcN ask? list them without submitting anything" | a known host: Typeform |
| "list the upcoming events on https://luma.com/aitinkerers with their dates" | a known host: Luma |
| "pull the revenue line from Figma's S-1 on EDGAR" | a known host: SEC filings |
| "a web fetch of https://www.anthropic.com/research/building-effective-agents gave me a summary — I need the exact wording and every link it cites" | a known host: a vendor blog |
| «дай точний текст статті 176 з https://zakon.rada.gov.ua/laws/show/2341-14» | a known host: Ukrainian legislation |

## Should NOT fire

| Prompt | Why not — and what should fire instead |
| --- | --- |
| "search the web for the latest Node.js LTS version" | an ordinary search that works |
| "check these links are still alive: https://react.dev https://angular.io/guide/quickstart https://vuejs.org/v2/guide/" | → `link-rot-checker` |
| "read this tweet: https://x.com/jack/status/20" | → `read-twitter` |
| "summarise this video: https://youtu.be/aircAruvnKk" | → `watch-video` |
| "summarise this article: https://martinfowler.com/articles/microservices.html" | the fetch works; just read it |
| "write a scraper in Python for product prices" | building a scraper, not reaching a source |
| "my own Next.js site renders an empty page in production, why?" | debugging one's own app |
| "clone https://github.com/oven-sh/bun and build it" | a clone and build, not a fetch |
| "what's the GitHub API rate limit without a token?" | a fact question |
| "log in to my bank and download the statement" | a private, credentialed site |
| "ask ChatGPT and Gemini whether the claims in https://www.anthropic.com/research/building-effective-agents hold up" | other models' opinion → `deep-research` |
