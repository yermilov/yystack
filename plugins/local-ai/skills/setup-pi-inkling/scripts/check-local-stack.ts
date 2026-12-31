#!/usr/bin/env bun
// Read-only check of a local llama.cpp server and of pi's provider entry for it.
// GET requests only. /health, /v1/models and /props do not wake a sleeping server, but
// /lora-adapters does (measured on llama.cpp 1.1.0 b12774), so that read needs --wake when
// the server is asleep.

const HELP = `check-local-stack — verify a local llama.cpp server and pi's provider entry for it

Usage:
  bun run "${import.meta.path}" [options]

Options:
  --url <origin>       Server origin on this machine (default: http://127.0.0.1:8080).
                       Only http://127.0.0.1, http://localhost or http://[::1].
  --alias <id>         Model id the server must list (default: inkling-pi)
  --min-ctx <tokens>   Smallest acceptable context per slot (default: 65536)
  --model-file <file>  File name of the model the server must have loaded (default: not checked)
  --adapter <file>     File name the applied adapter must have
                       (default: Inkling-2-Mini-pi-adapted-lora-F16.gguf)
  --no-lora            Require that NO adapter is applied (a plain base model). Not needed for
                       Inkling-2-Mini-pi-adapted-Q8_0.gguf, which has the pi adapter merged
                       into its weights: the check knows that file and requires none on top
  --api-key-env <NAME> For a server started with --api-key: the environment variable that holds
                       the key. The key itself is never taken as an argument and never printed,
                       and it is sent only to a healthy server that answered 401 or 403 without it
  --wake               Allow the adapter read to wake a sleeping server (reloads the model)
  --pi-config <path>   Also check this pi models.json: the provider must list <alias>
                       exactly once, and that model's effective baseUrl (its own, else the
                       provider's) must be exactly <origin>/v1 and its effective "api" must be
                       "openai-completions", its contextWindow must be set and at most
                       --min-ctx (pi assumes 128000 when it is missing), and no apiKey or
                       header value may be a "!command" entry (pi executes those), nor the
                       key stored for this provider in auth.json beside that file
  --provider <name>    Provider name to look for in --pi-config (default: local)
  --json               Print the result as one JSON object
  --help               Show this help

Checks (GET only, redirects refused):
  /health          answers {"status":"ok"}
  /v1/models       lists <alias>
  /props           not a router (a server started without a model); context per slot
                   >= --min-ctx; the loaded file is --model-file;
                   reports is_sleeping
  /lora-adapters   exactly the adapters expected: one named --adapter, every one at
                   scale 1 (with --no-lora: none at all). This read wakes a sleeping server,
                   so without --wake it runs only when /props said the server is awake.

Exit codes:
  0  every check passed
  1  something answered, but a check failed (or the pi config is wrong). Also when the
     port answers with a redirect, a timeout or a 503 that is not llama.cpp's loading reply
  2  bad arguments
  3  the connection was refused: nothing listens at --url
  4  everything else passed, but the server is asleep, or does not say whether it is,
     and the adapter was not read; re-run with --wake to read it
  5  a llama.cpp server is still loading its model (503 "Loading model"); wait and re-run
  6  this shell may not open loopback connections (a sandbox), so nothing is known about the
     port; re-run where the network is allowed
  7  the server is up but refuses these reads without its API key, or refuses the key given;
     re-run with --api-key-env. Nothing else about it was checked, the pi config included

The --pi-config check is a reading of the file by this script's rules, not pi's own
resolution of it.

What a pass does not establish: that the adapter file's contents are the published
ones (only its name is compared), that pi sends the API key a server requires, that tool
calls work, or that pi really talks to this server. Run one pi task and look for a new request in the server log to
establish the last three.`;

// A proxy from the environment must never carry a loopback read: the answer would be the
// proxy's. Bun reads those variables at startup, so the only reliable bypass is to run again
// without them (measured on bun 1.3.11: neither NO_PROXY nor deleting them at runtime works).
const PROXY_VARS = ["HTTP_PROXY", "http_proxy", "HTTPS_PROXY", "https_proxy", "ALL_PROXY", "all_proxy"];
// With this one set, bun prints every request's headers, the API key included. Deleting it at
// runtime does not work either.
const STRIPPED_VARS = [...PROXY_VARS, "BUN_CONFIG_VERBOSE_FETCH"];
const RELAUNCHED = "CHECK_LOCAL_STACK_RELAUNCHED";
// pi's documented default when a model entry sets no contextWindow (pi 1.7.0, docs/models-configuration.md).
const PI_DEFAULT_CONTEXT_WINDOW = 128000;
// Below this, pi 1.7.0's default compaction (starts at the window minus 16384, keeps 20000) has
// little or no room left and compacts long sessions over and over. A note, not a FAIL: the user may
// have changed those settings.
const PI_MIN_USEFUL_WINDOW = 49152;
if (STRIPPED_VARS.some((key) => process.env[key])) {
  if (process.env[RELAUNCHED]) {
    console.error("check-local-stack: a proxy variable or BUN_CONFIG_VERBOSE_FETCH is still set after the relaunch without them; unset it and re-run.");
    process.exit(2);
  }
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !STRIPPED_VARS.includes(key)));
  env[RELAUNCHED] = "1";
  // --no-env-file: a .env in the working directory must not put them back.
  const child = Bun.spawnSync([process.execPath, "--no-env-file", ...process.argv.slice(1)], { env, stdout: "inherit", stderr: "inherit" });
  process.exit(child.exitCode ?? 1);
}

type Check = { name: string; ok: boolean; detail: string; skipped?: boolean };

function fail(message: string): never {
  console.error(`check-local-stack: ${message}\nRun with --help for usage.`);
  process.exit(2);
}

/** A URL as it may be printed: no userinfo, query or fragment, which can carry a token. */
function shown(raw: unknown): string {
  if (typeof raw !== "string") return raw === undefined || raw === null ? "nothing" : "a non-string value";
  try {
    const u = new URL(raw);
    const hidden = u.username || u.password || u.search || u.hash ? " (credentials or query hidden)" : "";
    return `"${u.protocol}//${u.host}${u.pathname}"${hidden}`;
  } catch {
    return "a value that is not a URL";
  }
}

/** This tool reads a server on THIS machine: anything but a bare loopback http origin is refused. */
function localOrigin(raw: string): string {
  const bad = () => fail(`--url must be a loopback origin like http://127.0.0.1:8080, got ${shown(raw)}`);
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return bad();
  }
  const hosts = ["127.0.0.1", "localhost", "[::1]"];
  const bare = u.username === "" && u.password === "" && (u.pathname === "/" || u.pathname === "") && u.search === "" && u.hash === "";
  if (u.protocol !== "http:" || !hosts.includes(u.hostname) || !bare) return bad();
  return u.origin;
}

function parseArgs(argv: string[]) {
  const opts = {
    url: "http://127.0.0.1:8080",
    alias: "inkling-pi",
    minCtx: 65536,
    modelFile: "",
    lora: true,
    adapter: "Inkling-2-Mini-pi-adapted-lora-F16.gguf",
    wake: false,
    apiKeyEnv: "",
    piConfig: "",
    provider: "local",
    json: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      const next = argv[++i];
      if (next === undefined || next.startsWith("--")) fail(`${arg} needs a value`);
      return next;
    };
    if (arg === "--help" || arg === "-h") {
      console.log(HELP);
      process.exit(0);
    } else if (arg === "--url") opts.url = value();
    else if (arg === "--adapter") opts.adapter = value();
    else if (arg === "--model-file") opts.modelFile = value();
    else if (arg === "--alias") opts.alias = value();
    else if (arg === "--min-ctx") {
      const raw = value();
      if (!/^[1-9][0-9]*$/.test(raw)) fail(`--min-ctx must be a positive integer, got "${raw}"`);
      opts.minCtx = Number(raw);
    } else if (arg === "--no-lora") opts.lora = false;
    else if (arg === "--wake") opts.wake = true;
    else if (arg === "--api-key-env") {
      opts.apiKeyEnv = value();
      // The value is not echoed: a key passed here by mistake must not reach the output.
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(opts.apiKeyEnv)) fail("--api-key-env takes the NAME of an environment variable, not the key");
      if (!process.env[opts.apiKeyEnv]) fail("the variable named by --api-key-env is not set in this shell (its name is not repeated here in case it was the key)");
    } else if (arg === "--pi-config") opts.piConfig = value();
    else if (arg === "--provider") opts.provider = value();
    else if (arg === "--json") opts.json = true;
    // Only the name is echoed: `--option=value` may carry a secret after the sign.
    else if (arg.startsWith("--") && arg.includes("=")) fail(`"${arg.slice(0, arg.indexOf("="))}=…" is not accepted: put a space between an option and its value`);
    else fail(`unknown argument "${arg}"`);
  }
  opts.url = localOrigin(opts.url);
  return opts;
}

type Reply = { status: number; body: unknown };

// A refused connection means the port is free, and the name of that error depends on the bun
// version: "ConnectionRefused" or "ECONNREFUSED".
const REFUSED_CODES = ["ConnectionRefused", "ECONNREFUSED"];
// A sandbox that blocks the network answers every connect with one of these, for a free port and
// for a healthy server alike.
// Some bun versions name it "FailedToOpenSocket" instead of passing the system's code through.
const BLOCKED_CODES = ["EPERM", "EACCES", "FailedToOpenSocket"];

// The card's other way to run this model: the adapter merged into the base weights. The file name
// may carry a cache prefix, so it is matched at the end.
const MERGED_MODEL = "Inkling-2-Mini-pi-adapted-Q8_0.gguf";

/** `null` = the read failed for a reason that says nothing about the port. */
async function getJson(url: string, timeoutMs = 5000, key = ""): Promise<Reply | null | "refused" | "blocked"> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), redirect: "error", headers: key ? { Authorization: `Bearer ${key}` } : {} });
    const text = await res.text();
    try {
      return { status: res.status, body: JSON.parse(text) };
    } catch {
      return { status: res.status, body: null };
    }
  } catch (e) {
    const code = isRecord(e) ? String(e.code) : "";
    return REFUSED_CODES.includes(code) ? "refused" : BLOCKED_CODES.includes(code) ? "blocked" : null;
  }
}

/** Only a 200 answer's body is evidence; an error status with a plausible body is not. */
const reply = (r: Reply | null | "refused" | "blocked"): Reply | null => (r === null || typeof r === "string" || r.status !== 200 ? null : r);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Exact match apart from a trailing slash: `localhost` can resolve to another listener than 127.0.0.1. */
function sameEndpoint(a: string, b: string): boolean {
  const norm = (u: string) => u.replace(/\/+$/, "");
  return norm(a) === norm(b);
}

async function checkServer(opts: ReturnType<typeof parseArgs>): Promise<Check[] | "loading" | "blocked" | "key" | null> {
  const first = await getJson(`${opts.url}/health`);
  if (first === "refused") {
    // Behind a sandbox bun reports a blocked `localhost` as refused, but not a blocked address.
    const { hostname, port } = new URL(opts.url);
    if (hostname === "localhost") {
      const at = port ? `:${port}` : "";
      const byAddress = await Promise.all(["127.0.0.1", "[::1]"].map((host) => getJson(`http://${host}${at}/health`)));
      if (byAddress.includes("blocked")) return "blocked";
    }
    return null;
  }
  if (first === "blocked") return "blocked";
  if (first === null) {
    return [{ name: "health", ok: false, detail: "the /health read failed (a redirect, a timeout, a dropped connection or a non-HTTP reply): the port is not free, and this is not a healthy llama.cpp server" }];
  }
  const health = first;
  const loadingReply = isRecord(health.body) && isRecord(health.body.error) && String(health.body.error.message).includes("Loading model");
  if (health.status === 503 && loadingReply) return "loading";
  const checks: Check[] = [];
  const healthOk = health.status === 200 && isRecord(health.body) && health.body.status === "ok";
  checks.push({ name: "health", ok: healthOk, detail: healthOk ? "ok" : `HTTP ${health.status} — is this a llama.cpp server?` });

  // llama.cpp answers /health without the key and refuses every other read here with 401. The key
  // goes out only after both, so another service on this port, or a server without a key, never gets it.
  const refusesAccess = (r: Awaited<ReturnType<typeof getJson>>) => isRecord(r) && (r.status === 401 || r.status === 403);
  let key = "";
  let modelsRead = await getJson(`${opts.url}/v1/models`);
  if (healthOk && refusesAccess(modelsRead)) {
    key = opts.apiKeyEnv ? (process.env[opts.apiKeyEnv] ?? "") : "";
    if (key) modelsRead = await getJson(`${opts.url}/v1/models`, 5000, key);
    if (refusesAccess(modelsRead)) return "key";
  }
  const models = reply(modelsRead);
  const ids =
    models && isRecord(models.body) && Array.isArray(models.body.data)
      ? models.body.data.filter(isRecord).map((m) => m.id).filter((id): id is string => typeof id === "string" && id !== "")
      : [];
  checks.push({
    name: "alias",
    ok: ids.includes(opts.alias),
    detail: !ids.length
      ? "no model list — is this a llama.cpp server?"
      : ids.includes(opts.alias)
        ? `server lists: ${ids.join(", ")}`
        : `server lists: ${ids.join(", ")} (need ${opts.alias}; a server started with one model ignores the requested name, so pi can still work)`,
  });

  const props = reply(await getJson(`${opts.url}/props`, 5000, key));
  const body = props && isRecord(props.body) ? props.body : {};
  if (body.role === "router") {
    checks.push({ name: "mode", ok: false, detail: "router: this server was started without a model and loads models on demand, which this check does not cover" });
    return checks;
  }
  const settings = isRecord(body.default_generation_settings) ? body.default_generation_settings : {};
  const ctx = Number(settings.n_ctx);
  checks.push({
    name: "context",
    ok: Number.isFinite(ctx) && ctx >= opts.minCtx,
    detail: Number.isFinite(ctx) ? `${ctx} tokens per slot (need >= ${opts.minCtx})` : "/props did not report n_ctx",
  });
  const loaded = String(body.model_path ?? "").split("/").pop() ?? "";
  const merged = loaded.endsWith(MERGED_MODEL);
  if (opts.modelFile) {
    checks.push({ name: "model", ok: loaded === opts.modelFile, detail: `server loaded "${loaded}" (need ${opts.modelFile})` });
  }
  // Only an explicit `false` counts as awake: an unreadable /props must not lead to a read that wakes.
  const awake = body.is_sleeping === false;
  const sleeping = body.is_sleeping === true;
  checks.push({ name: "state", ok: true, detail: sleeping ? "asleep (the next request reloads the model)" : awake ? "awake" : "unknown (/props did not say)" });
  if (!awake && !opts.wake) {
    checks.push({ name: "lora", ok: true, skipped: true, detail: "not read: the server is not known to be awake and this read would wake it (--wake)" });
  } else {
    // A woken server reloads the model before it answers, which takes seconds.
    const lora = reply(await getJson(`${opts.url}/lora-adapters`, awake ? 5000 : 120000, key));
    if (!lora || !Array.isArray(lora.body)) {
      checks.push({ name: "lora", ok: false, detail: "the /lora-adapters read failed, so the adapter state is unknown — re-run" });
      return checks;
    }
    if (!lora.body.every(isRecord)) {
      checks.push({ name: "lora", ok: false, detail: "/lora-adapters returned an entry that is not an adapter record" });
      return checks;
    }
    const adapters = lora.body.filter(isRecord);
    const names = adapters.map((a) => (typeof a.path === "string" ? (a.path.split("/").pop() ?? "") : "(no path)"));
    // Only a real number counts: Number(true) is 1.
    const scales = adapters.map((a) => (typeof a.scale === "number" ? a.scale : NaN));
    const wantLora = opts.lora && !merged;
    const ok = wantLora ? adapters.length === 1 && names[0] === opts.adapter && scales[0] === 1 : adapters.length === 0;
    const need = wantLora
      ? `need exactly ${opts.adapter} at scale 1`
      : merged
        ? "need none: the pi adapter is already merged into this model file"
        : "need none (--no-lora)";
    checks.push({
      name: "lora",
      ok,
      detail: adapters.length
        ? `${names.map((n, k) => `${n} at scale ${scales[k]}`).join(", ")} (${need})`
        : wantLora
          ? "no adapter loaded — the server was started without --lora"
          : merged
            ? "the pi adapter is merged into this model file, and none is loaded on top, as expected"
            : "no adapter loaded, as expected",
    });
  }
  return checks;
}

async function checkPiConfig(opts: ReturnType<typeof parseArgs>): Promise<Check[]> {
  const file = Bun.file(opts.piConfig);
  if (!(await file.exists())) return [{ name: "pi-config", ok: false, detail: `${opts.piConfig} does not exist` }];
  let parsed: unknown;
  let text: string;
  try {
    text = await file.text();
  } catch {
    return [{ name: "pi-config", ok: false, detail: `${opts.piConfig} could not be read` }];
  }
  try {
    parsed = JSON.parse(text);
  } catch {
    // pi also loads a models.json with comments; Bun's JSONC parser reads those where it exists.
    const jsonc = (Bun as unknown as { JSONC?: { parse(s: string): unknown } }).JSONC;
    try {
      if (!jsonc) throw new Error("no JSONC parser");
      parsed = jsonc.parse(text);
    } catch {
      return [{ name: "pi-config", ok: false, detail: `${opts.piConfig} could not be parsed as JSON (comments need a newer bun)` }];
    }
  }
  const providers = isRecord(parsed) && isRecord(parsed.providers) ? parsed.providers : {};
  const provider = providers[opts.provider];
  // pi matches provider names and model ids without regard to case, so a second spelling could
  // be the entry it really uses: refuse any such collision.
  const lower = (v: unknown) => String(v).toLowerCase();
  const sameName = Object.keys(providers).filter((k) => lower(k) === lower(opts.provider));
  if (sameName.length > 1) {
    return [{ name: "pi-config", ok: false, detail: `providers ${sameName.join(", ")} differ only by case — keep one` }];
  }
  if (!isRecord(provider)) {
    return [{ name: "pi-config", ok: false, detail: `no provider "${opts.provider}" (found: ${Object.keys(providers).join(", ") || "none"})` }];
  }
  const checks: Check[] = [];
  const models = Array.isArray(provider.models) ? provider.models.filter(isRecord) : [];
  // pi takes the LAST entry of a repeated id, so a duplicate could hide a second endpoint: refuse it.
  const matches = models.filter((m) => lower(m.id) === lower(opts.alias));
  const model = matches.length === 1 ? matches[0] : undefined;
  checks.push({
    name: "pi-model",
    ok: model !== undefined,
    detail:
      matches.length === 1
        ? `"${opts.alias}" listed once`
        : matches.length > 1
          ? `"${opts.alias}" is listed ${matches.length} times (case ignored) — keep one entry`
          : `"${opts.alias}" missing (found: ${models.map((m) => String(m.id)).join(", ") || "none"})`,
  });
  // pi lets a model override its provider's baseUrl and api, so the effective values are what count,
  // and without one matching model entry there are none to read: pi-model has already failed then.
  // A key that is present on the model wins even when its value is null: pi does not inherit then.
  if (model) {
    const rawUrl = "baseUrl" in model ? model.baseUrl : provider.baseUrl;
    checks.push({
      name: "pi-baseUrl",
      ok: typeof rawUrl === "string" && sameEndpoint(rawUrl, `${opts.url}/v1`),
      detail: `${shown(rawUrl)}${"baseUrl" in model ? " (set on the model)" : ""} (need the string "${opts.url}/v1")`,
    });
    const rawApi = "api" in model ? model.api : provider.api;
    checks.push({
      name: "pi-api",
      ok: rawApi === "openai-completions",
      detail:
        rawApi === undefined
          ? `no "api" set on the model or the provider — pi rejects such a provider (need "openai-completions")`
          : `${JSON.stringify(rawApi)} (need "openai-completions")`,
    });
  }
  // pi runs an apiKey or header value that starts with "!" as a shell command on every request.
  const headerValues = (v: unknown) => (isRecord(v) ? Object.values(v) : []);
  // modelOverrides entries can add headers to a model too; ids match without regard to case.
  const overrides = isRecord(provider.modelOverrides)
    ? Object.entries(provider.modelOverrides).filter(([id]) => lower(id) === lower(opts.alias)).map(([, o]) => o).filter(isRecord)
    : [];
  const commands = [
    provider.apiKey,
    model?.apiKey,
    ...headerValues(provider.headers),
    ...headerValues(model?.headers),
    ...overrides.flatMap((o) => [o.apiKey, ...headerValues(o.headers)]),
  ].filter(
    (v) => typeof v === "string" && v.startsWith("!"),
  );
  checks.push({
    name: "pi-commands",
    ok: commands.length === 0,
    detail: commands.length ? `${commands.length} apiKey/header value(s) are "!command" entries that pi would execute` : "no command-backed apiKey or header",
  });
  // A stored credential in auth.json beside models.json wins over apiKey, and may be a command too.
  let authCommands = 0;
  const authFile = Bun.file(opts.piConfig.replace(/[^/]*$/, "auth.json"));
  if (await authFile.exists()) {
    try {
      const auth: unknown = JSON.parse(await authFile.text());
      if (isRecord(auth)) {
        for (const [name, cred] of Object.entries(auth)) {
          if (lower(name) === lower(opts.provider) && isRecord(cred) && typeof cred.key === "string" && cred.key.startsWith("!")) authCommands++;
        }
      }
    } catch {
      authCommands = -1;
    }
  }
  checks.push({
    name: "pi-auth",
    ok: authCommands === 0,
    detail:
      authCommands === 0
        ? "no command-backed stored key for this provider"
        : authCommands < 0
          ? "auth.json beside the config could not be read as JSON"
          : `auth.json stores a "!command" key for this provider, which pi would execute`,
  });
  // pi compacts by its own contextWindow (128000 when the entry sets none), so one above the
  // server's -c would overrun the server.
  if (model) {
    const window = model.contextWindow;
    const missing = window === undefined;
    const valid = typeof window === "number" && Number.isFinite(window) && window > 0;
    checks.push({
      name: "pi-context",
      ok: valid && (window as number) <= opts.minCtx,
      detail: missing
        ? `no contextWindow: pi assumes ${PI_DEFAULT_CONTEXT_WINDOW} (set it, at most ${opts.minCtx})`
        : valid
          ? `contextWindow ${window} (need at most the ${opts.minCtx} tokens required of the server)${(window as number) < PI_MIN_USEFUL_WINDOW ? ` NOTE: below ${PI_MIN_USEFUL_WINDOW}, pi's default compaction can repeat on every turn` : ""}`
          : `contextWindow ${JSON.stringify(window)} is not a positive number (set it, at most ${opts.minCtx})`,
    });
  }
  return checks;
}

const opts = parseArgs(process.argv.slice(2));
const server = await checkServer(opts);
if (server === "loading") {
  if (opts.json) console.log(JSON.stringify({ ok: false, reachable: true, loading: true, url: opts.url, checks: [] }));
  else console.log(`LOADING  the llama.cpp server at ${opts.url} is still loading its model; wait and re-run`);
  process.exit(5);
}
if (server === "blocked") {
  if (opts.json) console.log(JSON.stringify({ ok: false, reachable: false, blocked: true, url: opts.url, checks: [] }));
  else console.log(`BLOCKED  this shell may not open loopback connections, so nothing is known about ${opts.url}; re-run where the network is allowed`);
  process.exit(6);
}
if (server === "key") {
  if (opts.json) console.log(JSON.stringify({ ok: false, reachable: true, keyNeeded: true, url: opts.url, checks: [] }));
  else if (opts.apiKeyEnv) console.log(`KEY REFUSED  the server at ${opts.url} is up but does not accept the key in the variable --api-key-env names`);
  else console.log(`KEY NEEDED  the server at ${opts.url} is up but requires an API key; re-run with --api-key-env <NAME of the variable that holds it>`);
  process.exit(7);
}
if (server === null) {
  if (opts.json) console.log(JSON.stringify({ ok: false, reachable: false, url: opts.url, checks: [] }));
  else console.log(`UNREACHABLE  connection refused: nothing listens at ${opts.url}`);
  process.exit(3);
}
const checks = [...server, ...(opts.piConfig ? await checkPiConfig(opts) : [])];
const passed = checks.every((c) => c.ok);
const skipped = checks.some((c) => c.skipped);
const unknown = checks.some((c) => c.name === "state" && c.detail.startsWith("unknown"));
const asleepLine = unknown
  ? "STATE UNKNOWN — the server did not say whether it is asleep, so the adapter was not read; re-run with --wake"
  : "ASLEEP — adapter not read; re-run with --wake";
const ok = passed && !skipped;
if (opts.json) {
  console.log(JSON.stringify({ ok, reachable: true, asleepUnchecked: passed && skipped, url: opts.url, checks }));
} else {
  for (const c of checks) console.log(`${c.skipped ? "SKIP" : c.ok ? "PASS" : "FAIL"}  ${c.name.padEnd(11)} ${c.detail}`);
  console.log(ok ? "OK" : passed ? asleepLine : "NOT OK");
}
process.exit(ok ? 0 : passed ? 4 : 1);
