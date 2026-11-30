#!/usr/bin/env bun
// upnp-uptime.ts — read a home router's uptime and WAN counters over UPnP, without the admin password.
//
// Read-only: SSDP discovery plus the GET-style SOAP actions GetStatusInfo, GetTotalBytesReceived and
// GetTotalBytesSent. It never calls an action that changes state (no port mappings, no
// ForceTermination, no RequestConnection).
//
//   bun run upnp-uptime.ts [--timeout 3000] [--json]
//
// Exit codes: 0 an uptime was read · 1 no UPnP gateway answered, or it answered without a readable uptime
// (UPnP off, a non-miniupnpd stack, or a firewall on this host) · 2 usage error.

import dgram from "node:dgram";

const USAGE = `usage: bun run upnp-uptime.ts [--timeout MS] [--json]

Discovers the LAN's UPnP Internet Gateway Device and prints, in one shot:
  uptime (NewUptime) and the boot time it implies, connection status and WAN type
  (IP = IPoE/DHCP/static, PPP = PPPoE), total WAN bytes received/sent, model name/number.

Read-only: it sends only discovery and Get* queries. Run it every ~20 s from a loop or scheduler
on a host that stays awake to build a boot log.

NewUptime is the UPnP DAEMON's uptime, which on some firmware resets on a WAN reconnect without a
reboot — confirm each "reboot" from the client side (a gap in a gateway ping) before calling it one.

  --timeout MS   per-request limit: the SSDP wait, the description fetch and each SOAP call
                 (default 3000; too low makes a slow router read as "no uptime")
  --json         machine-readable output, one line (append it to a log: one reading per line)

Exit: 0 uptime read · 1 no gateway / no uptime · 2 usage error.`;

const SERVICES = [
  "urn:schemas-upnp-org:service:WANIPConnection:1",
  "urn:schemas-upnp-org:service:WANIPConnection:2",
  "urn:schemas-upnp-org:service:WANPPPConnection:1",
];
const COMMON = "urn:schemas-upnp-org:service:WANCommonInterfaceConfig:1";

function parseArgs(argv: string[]) {
  const o = { timeout: 3000, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") { console.log(USAGE); process.exit(0); }
    else if (a === "--json") o.json = true;
    else if (a === "--timeout") {
      const n = Number(argv[++i]);
      if (!Number.isInteger(n) || n <= 0) throw new Error("--timeout needs a positive integer");
      o.timeout = n;
    } else throw new Error(`unknown argument ${a}`);
  }
  return o;
}

// Any device on the LAN can answer SSDP, so a LOCATION is trusted only when it is plain http on the
// very host that sent the reply. That keeps the script from fetching an arbitrary URL on a
// responder's say-so.
// Returns the normalised URL (control characters percent-encoded, length bounded) or null.
function sameHostHttp(loc: string, host: string): string | null {
  try {
    const u = new URL(loc);
    return u.protocol === "http:" && u.hostname === host && u.href.length <= 512 ? u.href : null;
  } catch {
    return null;
  }
}

// SSDP M-SEARCH for each WAN connection service type; collect the LOCATION headers that answer.
function discover(timeout: number): Promise<string[]> {
  return new Promise((resolve) => {
    const sock = dgram.createSocket("udp4");
    const locations = new Set<string>();
    sock.on("message", (msg, rinfo) => {
      const m = /^location:\s*(\S+)/im.exec(msg.toString());
      const href = m ? sameHostHttp(m[1], rinfo.address) : null;
      if (href) locations.add(href);
    });
    sock.on("error", () => { try { sock.close(); } catch {} resolve([...locations]); });
    sock.bind(() => {
      for (const st of SERVICES) {
        const req = [
          "M-SEARCH * HTTP/1.1", "HOST: 239.255.255.250:1900", 'MAN: "ssdp:discover"', "MX: 2", `ST: ${st}`, "", "",
        ].join("\r\n");
        sock.send(req, 1900, "239.255.255.250");
      }
    });
    setTimeout(() => { try { sock.close(); } catch {} resolve([...locations]); }, timeout);
  });
}

const tag = (xml: string, name: string) => new RegExp(`<(?:\\w+:)?${name}>([^<]*)</(?:\\w+:)?${name}>`, "i").exec(xml)?.[1]?.trim();

// Every <service> block in the device description, with its type and absolute control URL.
function services(xml: string, base: string, origin: string) {
  const out: { type: string; control: string }[] = [];
  for (const m of xml.matchAll(/<service>([\s\S]*?)<\/service>/gi)) {
    const type = tag(m[1], "serviceType");
    const ctl = tag(m[1], "controlURL");
    if (!type || !ctl) continue;
    // A malformed controlURL or URLBase skips this service; so does one pointing off the device that
    // served the description: the SOAP request goes only to the responder itself.
    try {
      const control = new URL(ctl, base);
      if (control.origin === new URL(origin).origin) out.push({ type, control: control.toString() });
    } catch {}
  }
  return out;
}

const MAX_BYTES = 256 * 1024;

// Device-supplied text reaches an agent's context: cap the body, and strip control characters and
// overlong values from any string this script prints.
async function readCapped(res: Response): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    // Keep only the allowance; slice() copies, so an oversized chunk is not retained whole.
    const keep = value.byteLength > MAX_BYTES - total ? value.slice(0, MAX_BYTES - total) : value;
    chunks.push(keep);
    total += keep.byteLength;
  }
  if (total >= MAX_BYTES) await reader.cancel();
  const buf = new Uint8Array(Math.min(total, MAX_BYTES));
  let off = 0;
  for (const c of chunks) {
    const part = c.subarray(0, Math.min(c.byteLength, buf.byteLength - off));
    buf.set(part, off);
    off += part.byteLength;
    if (off >= buf.byteLength) break;
  }
  return new TextDecoder().decode(buf);
}
// The UPnP WANIPConnection / WANPPPConnection NewConnectionStatus values.
const STATUSES = ["Unconfigured", "Connecting", "Authenticating", "Connected", "PendingDisconnect", "Disconnecting", "Disconnected"];
const clean = (v: string | undefined) => v?.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").slice(0, 120);

async function soap(control: string, type: string, action: string, timeout: number) {
  const body = `<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:${action} xmlns:u="${type}"/></s:Body></s:Envelope>`;
  const res = await fetch(control, {
    method: "POST",
    headers: { "content-type": 'text/xml; charset="utf-8"', SOAPAction: `"${type}#${action}"` },
    body,
    redirect: "error",
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) throw new Error(`${action}: HTTP ${res.status}`);
  return readCapped(res);
}

async function main() {
  let o;
  try { o = parseArgs(process.argv.slice(2)); }
  catch (e: any) { console.error(`upnp-uptime: ${e.message}\n\n${USAGE}`); process.exit(2); }

  const locations = await discover(o.timeout);
  const result: Record<string, unknown> = { locations };
  if (!locations.length) {
    const msg = "no UPnP gateway answered SSDP — UPnP may be off on the router, or a firewall on this host drops multicast replies";
    if (o.json) console.log(JSON.stringify({ ...result, readAt: new Date().toISOString(), error: msg })); else console.log(msg);
    process.exit(1);
  }

  // Try every responder until one yields an uptime: a LAN can hold several UPnP devices, and the
  // first one that advertises a WAN service is not always the gateway that answers.
  for (const loc of locations) {
    let xml: string;
    try { xml = await readCapped(await fetch(loc, { redirect: "error", signal: AbortSignal.timeout(o.timeout) })); }
    catch { continue; }
    // A relative controlURL resolves against <URLBase> when the description carries one (UPnP 1.0).
    const svcs = services(xml, tag(xml, "URLBase") || loc, loc);
    // A description can advertise several WAN connection services (IP v1 and v2, PPP); try each.
    const wans = svcs.filter((s) => SERVICES.includes(s.type));
    if (!wans.length) continue;
    const attempt: Record<string, unknown> = {
      description: loc,
      modelName: clean(tag(xml, "modelName")),
      modelNumber: clean(tag(xml, "modelNumber")),
    };
    for (const wan of wans) {
      attempt.wanType = wan.type.includes("PPP") ? "PPP (PPPoE)" : "IP (IPoE / DHCP / static)";
      try {
        const st = await soap(wan.control, wan.type, "GetStatusInfo", o.timeout);
        // Timestamp the reading itself, not discovery: bootedAt must line up with a 1 Hz ping log.
        const readAt = new Date();
        const raw = tag(st, "NewUptime") ?? "";
        attempt.readAt = readAt.toISOString();
        const status = clean(tag(st, "NewConnectionStatus"));
        // Some firmware sends garbage here (a number, a stray suffix); flag it rather than pass it on.
        attempt.connectionStatus = status === undefined || STATUSES.includes(status.trim()) ? status?.trim() : `?(${status})`;
        // An empty or non-numeric element is a missing uptime, not zero (Number("") is 0). Some
        // firmware appends a stray character ("101444l"): leading digits followed only by non-digits
        // are read as the uptime, with a note naming the raw value.
        const m = raw.trim().match(/^(\d+)\D*$/);
        if (m) {
          const up = Number(m[1]);
          attempt.uptimeSeconds = up;
          attempt.bootedAt = new Date(readAt.getTime() - up * 1000).toISOString();
          if (m[1] !== raw.trim()) attempt.uptimeNote = `malformed value '${clean(raw.trim())}', parsed as ${up}`;
          delete attempt.statusError;
          break;
        }
        attempt.statusError = raw.trim() ? `GetStatusInfo carried an unreadable NewUptime '${clean(raw.trim())}'` : "GetStatusInfo carried no NewUptime";
      } catch (e: any) { attempt.statusError = e.message; }
    }
    const common = svcs.find((s) => s.type === COMMON);
    if (common) {
      for (const [action, key] of [["GetTotalBytesReceived", "NewTotalBytesReceived"], ["GetTotalBytesSent", "NewTotalBytesSent"]] as const) {
        try { attempt[key] = Number(tag(await soap(common.control, common.type, action, o.timeout), key)); } catch {}
      }
    }
    Object.assign(result, attempt);
    if (typeof attempt.uptimeSeconds === "number") break;
  }
  result.readAt ??= new Date().toISOString();

  const ok = typeof result.uptimeSeconds === "number";
  if (o.json) console.log(JSON.stringify(result));
  else if (!result.description) console.log(`gateway answered SSDP (${locations.join(", ")}) but no description carried a WAN connection service`);
  else {
    console.log(`read at        ${result.readAt}`);
    console.log(`model          ${result.modelName ?? "?"} ${result.modelNumber ?? ""}`.trimEnd());
    console.log(`WAN type       ${result.wanType}`);
    console.log(`connection     ${result.connectionStatus ?? "?"}`);
    if (ok) {
      const s = result.uptimeSeconds as number;
      console.log(`uptime         ${s} s (${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h ${Math.floor((s % 3600) / 60)}m)`);
      console.log(`booted at      ${result.bootedAt}  (UPnP daemon start — confirm a reboot from the client side)`);
      if (result.uptimeNote) console.log(`uptime note    ${result.uptimeNote}`);
    } else console.log(`uptime         not reported${result.statusError ? ` (${result.statusError})` : ""}`);
    if (result.NewTotalBytesReceived !== undefined) console.log(`WAN bytes rx   ${result.NewTotalBytesReceived}`);
    if (result.NewTotalBytesSent !== undefined) console.log(`WAN bytes tx   ${result.NewTotalBytesSent}`);
  }
  process.exit(ok ? 0 : 1);
}

main();
