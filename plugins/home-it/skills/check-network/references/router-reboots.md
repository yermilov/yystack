# Proving (or ruling out) router reboots — the depth behind §2a

Read this when the owner reports drop-outs and you are about to log the router's uptime.

## Uptime without the admin password (UPnP)

Many consumer routers run miniupnpd (as of 2026-11), and UPnP answers an unauthenticated query from the LAN.
`bun run "<skill dir>/scripts/upnp-uptime.ts" [--json]` does steps 1–4 in one read-only shot; the steps are here for a router the script does not understand, or for a host with a UPnP client of its own (without Bun, the owner's admin session is the usual route):

1. SSDP-discover `urn:schemas-upnp-org:service:WANIPConnection:1`, then `WANIPConnection:2` and
   `WANPPPConnection:1` (a PPPoE router may advertise only the last one) — the script tries all three.
2. SOAP `GetStatusInfo` on its control URL → `NewUptime`. `now − uptime` dates the start.
3. `WANCommonInterfaceConfig` → `GetTotalBytesReceived` / `GetTotalBytesSent` gives WAN traffic, so
   you can see whether boots follow load.
4. The device description's `modelNumber` often carries the firmware build.

No service answers, or none returns `NewUptime` → read the uptime or the system log in an
owner-granted session (SKILL.md §3) before reporting "reboot unverified".

Caveats, each of which has produced a wrong verdict:

- `NewUptime` is the UPnP **daemon's** uptime (the system's only when miniupnpd runs with
  `system_uptime=yes`). Some firmware restarts the daemon on a WAN reconnect, which resets the counter
  **without** a reboot. Confirm each "reboot" with the clients losing the gateway at that instant
  (Wi-Fi link down, a ping gap) before calling it one.
- Do not use the description's `UDN` as the router's identity: some routers regenerate it on every
  boot, and randomise the control path per boot too. Rediscover after any SOAP failure.
- The WAN type is in the description: `WANIPConnection` means IPoE (DHCP or static), `WANPPPConnection`
  means PPPoE. It matters if a factory reset comes up: a reset PPPoE router needs the ISP login typed
  back in, while an IPoE one usually comes back online by itself and loses only its own settings
  (Wi-Fi name, password, any custom DNS). Find out which before ruling a reset in or out.

## The logger

- Log uptime every ~20 s (`upnp-uptime.ts --json` from a loop or scheduler) plus a 1 Hz ping of the
  gateway and of two public IPs from different networks (e.g. 1.1.1.1 and 8.8.8.8), each to its own
  **local file** — two public targets tell a WAN drop from one destination failing: an outage cannot stop a local log.
- It runs for hours on the owner's machine, so start it only with their OK, and tell them how to stop
  it. Run it from a directory the owner picks for the logs (not a code checkout): the files land in
  the current directory. A minimal POSIX loop; both run in the background, so Ctrl-C does not stop them — stop each with
  `kill <PID>` using the PIDs they print (the ping then exits on its next write):

  ```sh
  ( while :; do bun run "<skill dir>/scripts/upnp-uptime.ts" --json; sleep 20; done ) >> uptime.log 2>&1 &   # one JSON line per reading, with readAt
  echo "logger PID $!"
  ping -i 1 <gateway> | while read -r l; do echo "$(date -u +%FT%TZ) $l"; done >> ping-gw.log &   # Linux: add -O so a lost probe prints a line
  echo "ping logger PID $!"     # repeat these two lines for each public IP (ping-1111.log, ping-8888.log)
  ```

  On Windows (PowerShell), the same loggers; stop each with `Stop-Job`. A background job does
  not start in your current directory on Windows PowerShell 5.1, so give it absolute log paths
  (written from the documented `Start-Job` / `$using:` behaviour; not yet run on a Windows host):

  ```powershell
  $up = Join-Path $PWD 'uptime.log'; $gw = Join-Path $PWD 'ping-gw.log'
  Start-Job { while ($true) { bun run "<skill dir>/scripts/upnp-uptime.ts" --json >> $using:up; Start-Sleep 20 } }
  Start-Job { ping -t <gateway> | ForEach-Object { "$(Get-Date -Format o) $_" } >> $using:gw }
  foreach ($ip in '1.1.1.1', '8.8.8.8') {
    $f = Join-Path $PWD "ping-$($ip -replace '\.','').log"
    Start-Job { ping -t $using:ip | ForEach-Object { "$(Get-Date -Format o) $_" } >> $using:f }
  }
  ```
- Keep the logging host awake and on power. A sleeping laptop is a blind spot, never a quiet period:
  cross-check its sleep/wake log before reading any gap (macOS `pmset -g log | grep -E "Sleep|Wake"`,
  run; Linux `journalctl | grep -i suspend` and the Windows System log's Kernel-Power /
  Power-Troubleshooter events are written from the docs, not yet run).
- Run it across the time of day the owner reports the drops; a clean night proves nothing about the
  evening.

## Reading the boot list

1. **Drop the boots someone's hands caused.** Match each boot against when anyone touched the kit
   (re-plugging, moving it, working on the cabling: any timestamped record of the handling, such as
   a photo's capture time, is a usable clock once you know whether it is local time or UTC). A boot within minutes of handling is not evidence of a
   fault, though it does point at a loose power plug (📖 `precedents.md`).
2. **Rule out load:** compare WAN Mbit/s in the 5 min before each boot with the busiest windows that had
   no boot.
3. **The power test the owner can run without a password:** put the router (and the ONT, if any) on a
   UPS or power station and change nothing else. Boots stop → mains or the socket. Boots continue → the
   router's own adapter, or the router.
