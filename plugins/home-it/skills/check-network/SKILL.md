---
name: check-network
description: >-
  Diagnose home-network speed, DNS and drop-out failures and fix them (with the owner's OK) or
  recommend the fix. Use when Wi-Fi is slow, the internet is down, latency spikes or pings lose packets, the connection
  keeps dropping, the router seems to reboot itself, a 4G/LTE modem keeps disconnecting or only
  recovers after a power-cycle, a domain returns NXDOMAIN only at home, and BEFORE advising on
  buying an extender, mesh or new router or on whether the router is the bottleneck (measure first:
  the usual answer is a cable) — “speeds are below my plan”, “DNS is broken”, “site works on mobile
  data”, “Wi-Fi drops every few hours”, “bufferbloat”, «інтернет повільний», «вай-фай відвалюється»,
  «інтернет не працює». Not for public or office networks you don't administer (a slow work
  VPN included) — that's their admin's job — nor for server-side app latency (the service's own
  monitoring).
---

# check-network — diagnose and fix a home network

A home-network failure is almost never one thing. First classify it: **down right now** (nothing
loads), **performance** (slow, laggy), **name resolution / reachability** (one host fails only at
home), or **intermittent drop-outs**. Down right now goes first (§ Down right now). For
an exact host that fails only at home, take the DNS fast path before running irrelevant speed tests.
For performance, work the four layers below and measure before recommending: the fix that feels
obvious (buy an extender) is usually the *worst* option. For drop-outs that every device sees at
once, prove or rule out router reboots (§2a) before blaming the ISP; drops on one device only start
from that device and the access point serving it (§2a, «which devices drop»). The goal is a verified repair,
or a ranked recommendation backed by measurements, not a shopping spree.

The four layers, outermost to innermost:

1. **ISP plan**: what you pay for (e.g. 1 Gbit). Rarely the bottleneck; check it, don't assume it.
2. **Router**: model, Wi-Fi generation, wired ports, and config (QoS, band steering, channel, mesh).
3. **Wi-Fi path**: distance, walls, interference, and any **wirelessly-backhauled** extender.
4. **Client**: the device's Wi-Fi radio, negotiated rate, drivers, adapter.

**Router changes are the owner's.** Read-only measurements are free (the admin UI needs their
session, §3; a long-running logger needs their OK, §2a; a speed test saturates the line for ~20 s,
so say so first); every write (DNS servers, QoS, a recovery probe,
any toggle) needs the owner's OK and goes in one at a time, re-measured before the next. The one
pair that counts as a single change is a smart queue that this firmware only runs with hardware
acceleration off (§4, Bufferbloat): one OK for both, one re-measure. This holds at every step below
that changes something, and those steps repeat it.

## Step 0 — register the run

**Create these TODO items before the first measurement, and while work remains keep exactly one in
progress.** Diagnosis skipped is diagnosis invented: a run that guessed at a fix without the
measurements reports the same shape as one that measured.

If a list is already in progress — this skill invoked from a larger workflow — add these items without
dropping the caller's, return the item that called you to pending until your last one is done, and where
the tool has dependency links mark it **blocked by** these and the caller's remaining items
**blocked by** it — an item-oriented tool appends at the tail, and position won't hold the order.

**Register them in this session's own todo/plan tool — if you don't see one, SEARCH for it before
concluding there is none**: on hosts with deferred tools it exists under a name you weren't looking
for, and anything that creates items and marks them in progress and completed IS it — an empty result
for one remembered name is evidence about the name, not about the host. Search by that capability,
then by any name you remember: two empty results are a real absence on this host — say so plainly, it
is not your mistake. It must be the SESSION's own planner, never an external tracker; your run
bookkeeping is not someone's backlog. If there genuinely is none, keep the list in your replies and
account for every item at the end — "I'll track it inline" with no stated list is precisely the
failure this block exists to prevent.

1. Classify the symptom as down right now (on every device, or on one), performance,
   DNS/reachability, or intermittent drop-outs. Down right now: work § Down right now and close naming the host you tested from, where the
   path stopped, the WAN status and outage/billing checks read, whether the connection came back,
   the HTTPS result, and the ISP ticket drafted (or why none)
2. Ask the owner for an authenticated router session now, or record why no step will need the admin
   UI. Asking early lets you keep measuring while they answer; a run that discovers the login only
   at §3 stops there and waits
3. When a host fails to resolve: diagnose it on the DNS fast path, steps 1–3. Close naming the
   system/router/public answers, the negative TTL, and the configured upstream/filter findings
   **with the pass count of each probe series**, or which of those stayed unreadable
4. Measure where the problem is: Wi-Fi, at the affected spot (§1)
5. Measure next to the router: Wi-Fi (§1)
6. Measure wired into the router over Ethernet (§1). **It is its own item because it is the control,
   and the control is what gets skipped**; one "measure the baseline" item would hide that
7. Localize the bottleneck to a layer (§2). Close naming which layer each gap pointed at
8. On drop-outs: prove or rule out router reboots (§2a). Close it by the first case that applies:
   - **drops on one device only** → "one device only — <client or its node>" per §2a's «which
     devices drop» check, naming the serving node and that device's measured link quality and
     negotiated rate (§1);
   - **boots seen or ruled out** → the logging span and host, the boots seen, which were confirmed
     from the client side, which were discarded as handling, the load comparison and, when boots
     were seen, whether the power test was proposed. With no reboot, add §2a's ping-log verdict:
     local (gateway lost too; no ISP ticket) or WAN (gaps on both public IPs, with the router's WAN
     log; the ISP ticket drafted for the owner);
   - **a logger still running at the end** (started only with the owner's OK, on their machine) →
     "logging since <time> on <host>, verdict pending — stop it with <how>"
9. Inspect the router admin UI (§3). Close naming each setting you actually read: an unenumerated
   "looked at the router" hides the one setting that was the answer
10. On a cellular WAN: grade the radio signal and the reconnect rate (§3a). Close naming the RSRP /
    RSRQ / SINR grade and the reconnects per hour
11. Repair or recommend (§4; on the DNS branch, the fast path's step 4; on drop-outs, §2a's power
    test or ISP ticket, or the one-device client fix; on cellular, §3a's placement, then the probe)
12. Verify: re-measure at the affected spot and report before/after (§4; on the DNS branch, the fast
    path's step 5). On the DNS branch, close naming the end-to-end control on the affected device and
    each per-device override restored and read back (or none set). When the fault was drop-outs
    (cellular reconnects included), also close with one of §4 Verify's three drop-out outcomes:
    before/after over the logged window, "verification pending", or "drop-out fix unverified"

Items 4–6 are one item per **position**, not per metric. Each closes naming the four measurements §1
asks for at that spot (loss+latency · throughput+bufferbloat · link quality/rate · client sanity), or
which one you skipped and why; "measured the desk" without that list is a row of the table you cannot
fill.

**No access to the network at all** (a chat-only question such as "should I buy a mesh?", or you are
on another machine): the answer is the branch item 1 chose, written as a plan for the owner to run
— § Down right now, the DNS fast path, §2a, or §1's three positions for performance — in that
branch's own order and with its own conditions (do not shorten it to the performance plan), plus
what each outcome means. The chosen branch's item (1, 3, 8, or 4–7) closes as "planned, not run"
with a pointer to the plan; item 11 closes with the repair that branch reaches from each outcome;
the other items of 2–10, and 12, close with the no-access reason. The exception is item 9 when the
owner can read §3's settings back to you: ask for them, and close it naming what they read.

A step a branch makes moot is completed with that reason, not left open:

- no admin session AND the owner cannot read the settings back to you (§3) → item 9;
- no host fails to resolve → item 3;
- no drop-outs reported → item 8;
- a wired WAN rather than a cellular one → item 10;
- a DNS-only fault, or drop-outs, with no speed complaint → items 4–7 (the §1 readings item 8 and
  §2a still need — link quality, rate, the ping series — are taken and reported under item 8);
- the DNS branch → item 9 closes naming the router settings the fast path's step 3 read, or, when
  step 1 ended at the name's source or at the client, with that reason;
- a down-right-now run that finished in § Down right now (restored or handed to the ISP) → items
  3–10, while items 11–12 close with § Down right now's repair and re-test. A run reclassified from
  there as DNS, drop-outs or one device does not take this line: that branch's items stay open.

**No device that can take a cable** (a phone-only home, a laptop with no port or adapter)
closes item 6 with that reason, and says what stays unproven: Wi-Fi versus upstream. Read the
router's own WAN status (link speed, the line's sync rate) and any line test the ISP offers instead,
and report a slow upstream as an **inference**, not a measurement.

## Down right now

Nothing loads, on every device or on one: find where the path stops before measuring anything. **First confirm
the host you test from is on the home network** — its active interface is joined to the home
SSID or cabled to the router, and its gateway is that router (the router's own page or MAC, not
just a familiar subnet: a phone hotspot can use the same one; `references/measurement-commands.md`
§ Finding the gateway). You are running, so your machine has
some path out: if it is tethered or elsewhere, test from a home device the owner operates, or read
the router's lights and WAN status through the owner. Add a web request (an `https://` page) to
the ping and DNS checks, since a block can stop web traffic while both pass. Then:

- **every hop passes from a host that really is on the LAN** → it is not down for everyone:
  reclassify as drop-outs (§2a) or one device (next bullet);
- **one device is down while the others load** → triage that device first: its link and address
  (step 1's first hop), its proxy and VPN, any Private DNS or manual DNS it set (§ DNS fast path,
  `references/measurement-commands.md` § Reading back a per-device DNS override), its security
  software and its clock. If it is still offline, or
  it keeps dropping, go to §2a's «which devices drop» check: the access point or mesh node serving it.

1. **Test each hop on its own.** This device's link (Wi-Fi joined or cable up, an address from the
   router); the gateway (ping, or its admin page if it ignores ping); two public IPs (1.1.1.1 and
   8.8.8.8); and a name lookup through a resolver (`dns-probe.ts`, § DNS fast path), not a ping by
   name. Then read the result:
   - no link or no gateway → local: the router's power and lights, the cable, this device;
   - gateway reachable, both public IPs silent → the WAN side (step 2);
   - public IPs answer but lookups fail → DNS (§ DNS fast path);
   - pings and lookups pass but `https://` pages fail, or every site lands on the same page → read
     the browser's or `curl -v`'s error and where it lands, then take the first matching line:
     - the ISP's block or unpaid-account page → step 2's billing check;
     - a router content filter (the block page or the certificate names the router) → local, §3;
     - a certificate naming security software, a proxy or VPN on this device, or a
       certificate/date error → the device: its proxy and VPN settings, its HTTPS-scanning or
       management software, and its clock;
     - a plain timeout on every site → test for an MTU black hole with a don't-fragment ping at the
       size the WAN should carry (`references/measurement-commands.md` § Path MTU; §3's MTU line).
       A silent drop at that size points at the WAN. If it passes, open two unrelated `https://`
       sites on a second home device and on mobile data:
       - the second device loads them → the first device's proxy, VPN, security software and
         clock, as above;
       - they load on mobile data but not on any home device → report "HTTPS fails at home, cause
         unverified" with what each test showed, and let the owner decide on an ISP ticket;
       - any other mix (mobile data fails too, or mixed results) → report the results as they are,
         cause unverified, and no ISP ticket.
2. **WAN side:** read the router's WAN status — link up, an address assigned, the modem's or ONT's
   sync and signal (cellular: §3a) — in the owner's session (§3), or from the lights the owner
   reads to you. Ask the owner to check the ISP's outage page or app and whether the account is
   paid (in the ISP's account or app).
3. A power-cycle of the modem or router is the owner's call: name it and let them do it. Then
   repeat step 1. Still down — the WAN link down, up with an address while both public IPs stay
   silent, or the HTTPS triage above still pointing at the WAN — read the router's WAN log for
   errors, then draft the ISP ticket (§4) with the times, the WAN status and what each test showed, for the owner to send.

## DNS fast path

Use this branch when one hostname returns `NXDOMAIN`, `SERVFAIL`, or times out at home while other
sites work. Do not infer "the router blocks the domain" from one cached answer.

`scripts/dns-probe.ts` runs the series below on any OS with Bun (`<skill dir>`, here and below, is
the directory this SKILL.md was loaded from):
`bun run "<skill dir>/scripts/dns-probe.ts" <host> --server <gateway> --server 1.1.1.1 --server 8.8.8.8 --system --soa`.
It prints a pass count, the failure codes and their order, each answer address with its TTL range
and how many rounds returned it, and the negative-cache TTL bound. Exit 1 means some probe failed;
exit 0 can still carry a `(non-public)` answer. Read the answers ACROSS resolvers: addresses rotating
on every resolver are normal round-robin (a CDN name can return dozens). The finding is an address
only the gateway (or the system path) returns and no public resolver does — above all one the
script marks `(non-public)`: a private, loopback or `0.0.0.0` answer for a public name is a sinkhole
or block page. Without Bun, the OS tools are in `references/measurement-commands.md` § DNS queries.

1. **Compare paths.** First read which resolvers the client actually uses, IPv6 ones included
   (`references/measurement-commands.md` § DNS queries): it is often not the gateway — a LAN
   filter box, or the ISP's IPv6 DNS the router hands out. Query the exact hostname through the
   operating system's normal resolver, each of those resolvers explicitly (pass each as a
   `--server`), the LAN gateway, and two public recursive resolvers. Record status, answer, TTL and
   timestamp. The comparison separates client state from the router/upstream path:
   - **public resolvers fail too** → ask the domain's own authoritative servers (walk from the root
     through a public resolver, since a home gateway can refuse the root query; the commands are in
     `references/measurement-commands.md` § DNS queries), and resolve once from OFF the home network
     (mobile data). Stop only on a **definitive** negative: the authoritative servers
     answer `NXDOMAIN` (or no record) AND the off-network lookup agrees. Then the name is broken at
     its source, not at home, and no router step applies. Anything else (an authoritative answer,
     a timeout or `SERVFAIL` from home, an off-network success) keeps the home path under
     suspicion of intercepting or blocking outbound DNS (a router filter, the ISP): continue with
     steps 2–3;
   - **a configured resolver that is not the gateway fails** (a LAN filter box, the ISP's IPv6 DNS)
     while the public resolvers answer → that resolver, or the router setting that hands it out
     (its DHCP / IPv6 router-advertisement DNS): steps 2–3, reading those settings too. A resolver
     the device added itself (a VPN, a profile, a manual override) is not the router's: read and
     fix it on that device (`references/measurement-commands.md` § Reading back a per-device DNS
     override);
   - **only the system path fails, every configured resolver passes** → client cache or a
     per-device override; clear or read back the client (step 4's cache commands; the override read-back in
     `references/measurement-commands.md`) and skip the router;
   - **the gateway fails, the public resolvers answer** → steps 2–3.
2. **Read the negative-cache TTL.** Query the zone's SOA: the negative TTL is at most its minimum
   field, and exactly the SOA TTL in the authority section of an NXDOMAIN answer. If the
   router/public disagreement disappears within that window, report a stale negative answer as an
   **inference**, not a proven filter. A recovered cache is not evidence that a configuration write
   occurred.
3. **Localize.** If the gateway or another configured resolver still fails while both public
   controls work, or step 1 kept the home path under suspicion after the public controls failed
   too, read the router UI for its WAN DNS servers, the DNS servers its DHCP and IPv6
   router advertisements hand out, DNS proxy/cache, parental controls, security filtering and
   custom blocklists. A failing LAN filter box is read in its own UI the same way.
   Query each configured upstream directly: failing there localizes the defect upstream; passing there
   localizes it to the router/filter/cache. On the public-fail branch those queries leave home by
   the same path that may be intercepted, so a failure there does not convict the upstream until the
   same upstream also fails from off the home network (or answers there while failing from home,
   which convicts the home path instead). **Probe each upstream as a series of ~20 and report the
   pass count (`19/20`), never a single-probe verdict**: an intermittent upstream is exactly the fault
   one probe cannot see, in either direction (📖 `references/precedents.md` § An intermittent
   upstream resolver).
4. **Repair, one change (Step-0 item 11).** Clear the client's cache first (the commands are in
   `references/measurement-commands.md`; some need the owner's admin rights). Clearing the
   **router's** cache often means a reboot that cuts every device. If the configured upstream is the
   defect, set a public resolver pair the owner agrees to; if an advertised resolver is (a LAN
   filter box, the ISP's IPv6 DNS), fix that box or change what the router hands out. **Every router change here is a router
   write: owner's OK, one change, re-test before a second.** Let the router settle after the write,
   then re-test as a series. A failure in the first seconds can be the router re-establishing its
   upstreams rather than the change failing, so judge from the series, not the first probe, before
   reverting.

   A per-device DNS override as a stopgap is the owner's call too: ask before setting one.
   **Record its original mode when you set it, and read the restore back (step 5).** "Automatic"
   is a mode, not a blank, so restoring the wrong one leaves the workaround in place. The
   per-platform keys (Android Private DNS over ADB, iOS profiles, desktop adapters) are in
   `references/measurement-commands.md` § Reading back a per-device DNS override.

   **If the fault has already stopped reproducing,** do not rewrite DNS blindly. The job changes from
   repair to **capturing the configuration** (WAN DNS servers, the WAN mode, filters, cache settings):
   that record is what makes the next occurrence diagnosable. On a static-IP WAN the DNS servers are
   typed values that persist across reboots; on DHCP they come with the lease and can change.
5. **Verify end to end (Step-0 item 12).** Check both DNS and the real service from the affected
   client (for example, an HTTPS request to the hostname). Then prove the device is testing the path you fixed: its Wi-Fi
   address is in the router's LAN subnet, and its DNS servers are the ones the router hands out
   (the gateway, or the resolver it advertises) — or, when the fault was a resolver the device
   keeps on purpose (a VPN, a profile), that repaired resolver, with DNS and HTTPS working
   through it. A phone resolving over
   mobile data, or through a resolver it still has pinned, passes while proving nothing about the
   router. Only then remove temporary per-device DNS overrides and repeat the same controls on each
   device; a laptop passing does not prove a phone's override is gone.

## 1. Measure the baseline

Run the four measurements in **three positions**, in this order: **where the problem is** (e.g. at the
desk), then **next to the router**, then, the control almost everyone skips, **wired into the router
over Ethernet**.

The wired run is not optional. Standing next to the router is *still Wi-Fi*, so those two positions
only tell you how much distance costs; neither can separate "the router or the line is slow" from
"Wi-Fi is slow". Only the cable can. **If wired is at or near plan speed, every remaining fix lives in
the Wi-Fi path**: no plan upgrade and no new modem will move it. **If wired is also slow, first rule
out the wired test path itself** (the ⚠️ under the table below: adapter, port, cable). Only a slow
result that survives that means **stop diagnosing Wi-Fi**: go to §2's router bullet (the WAN/LAN
port's negotiated speed and the cable) and §3, because it is the router, the WAN link or the ISP.

The commands differ per OS (macOS / Windows / Linux), and each is in
`references/measurement-commands.md`. The four measurements are the same everywhere, in this order:

- **Packet loss & latency**, 100 pings each to the gateway and to a public IP, run **at the same
  time**. **Loss to your own gateway that lines up in time with loss to the public IP is local**,
  not the ISP; the wired position then tells Wi-Fi from the rest of the LAN. Loss to the gateway
  alone can be the router rate-limiting pings to itself while traffic flows.
  Add a short `traceroute` (about 5 hops) and, where the line has IPv6, an IPv6 ping: a router may
  rate-limit its own ICMP replies, so treat it as context only and attribute with the concurrent
  gateway/public series and the wired position, not with one traceroute. Note active VPNs, proxies and local bandwidth
  hogs, and recent Wi-Fi disconnect/roam events, since any of them looks like a slow line.
- **Throughput + bufferbloat.** What matters is whether latency **spikes under load**, not raw Mbps:
  a big idle-vs-loaded latency jump wrecks calls and browsing even when Mbps looks fine. **Run it
  after the latency series, never during it**: a ping series running alongside a throughput test
  reads loaded latency, not idle latency. (The gateway and public-IP series run together with each
  other, as above, but not with the throughput test.) The test saturates the line for ~20 s, so
  tell the owner before you start it.
- **Link quality.** On Wi-Fi: signal (RSSI better than −60 dBm is good, worse than −67 weak; on
  Windows's % scale >70% is good) and whether the negotiated rate sits far below the AP's max. A Wi-Fi
  6 client stuck at a low rate means distance or interference, not a dead plan. Also read the
  **channel width** (20/40/80/160 MHz, where the OS exposes it) and the **band**: a fast client on a 40 MHz 5 GHz channel
  caps at roughly half what 80 MHz allows, so a narrow width is a leading Wi-Fi finding, and widening
  it is a router write (§3). Count the **competing networks per channel** from the neighbour scan
  (`references/measurement-commands.md` § Wi-Fi link quality) before advising a channel, and treat
  the count as a lower bound: networks on other channels whose width overlaps yours (adjacent 2.4 GHz
  channels, or a wider 5 GHz block sharing your primary) also take airtime. On the wired run:
  the Ethernet negotiated speed (read the link state first; the reference says how per OS). A link at
  100 Mbps instead of 1000 explains the whole result.
- **Client sanity.** Interface error counters, and no per-device throttle in the router app. Rule the
  device out before blaming it.

Record numbers for each spot. **The gaps between the three positions are the diagnosis**:

| Desk | Beside router | Wired | Bottleneck |
| --- | --- | --- | --- |
| slow | fast | fast | the **Wi-Fi path**: distance, walls, or a wireless-backhauled extender |
| slow | slow | fast | the **wireless segment**, but not yet *which end*: the AP (generation, channel, width, band steering) **or** the client's radio/driver/band choice. Compare the link quality and negotiated rate against another device on the same AP |
| slow | slow | slow | **not the Wi-Fi**, but confirm the test path before escalating (below) |
| fast | fast | fast | **not reproducing now**: re-run §1's throughput and loaded latency at the affected spot when it is slow again (or have the owner run them then); add §2a's logger, with their OK, only for drop-outs or latency spikes |

⚠️ **The third row is the one that misleads.** Before blaming the router, WAN link or ISP, rule out
the wired test path itself: the USB adapter or dock, the client's Ethernet port, and the patch cable.
A **USB 2.0** Ethernet adapter tops out around 300 Mbps, which on a gigabit plan alone reads as "wired
is also slow", so confirm the adapter and the port both negotiated 1 Gbps. Re-run from a **different
machine with known-good wired hardware**, or into a different router port with a different cable.
Only a slow result that survives that is genuinely upstream.

## 2. Localize the bottleneck

- **ISP plan**: look up the subscribed tier in the provider's account portal; the owner signs in to
  it, as with the router. If already on the top residential tier, a plan upgrade won't help: say so
  and move inward. Don't recommend paying more before the internal path is fixed.
- **Router**: identify the model and its **Wi-Fi generation / max PHY rate**. A Wi-Fi 5 (AC1200,
  ~867 Mbps 5 GHz) router caps you well below a gigabit plan even in ideal conditions. Then check the
  **wired side**, which the Wi-Fi story hides: the **WAN/LAN port's negotiated speed** (the router's
  status page states it) and the **cable** on that run. **~94 Mbps of usable throughput is the
  signature of a link that negotiated 100BASE-TX instead of gigabit**: a Fast-Ethernet port, or a
  cable delivering only two usable pairs (damaged, miswired, or terminated for 100M). Cat5 itself is
  not automatically the culprit, since it carries 1000BASE-T when all four pairs are intact, so read
  the negotiated speed rather than inferring it from the printed category. From the client this
  looks exactly like a slow ISP, which is how people buy a faster plan that changes nothing.
- **Wi-Fi path**: the killer is a **wirelessly-backhauled extender/mesh node**. A dual-band extender
  serving the router on one link and the client on the other **roughly halves** throughput and adds
  latency. Find out if one is in the path (the router/mesh UI shows satellite nodes and their
  clients).
- **Client**: the negotiated rate and signal from §1 tell you whether the device is the limit.

## 2a. Drop-outs — prove whether the router reboots before theorising

**First ask which devices drop.** Drops on one device only (the laptop drops, the phone stays on)
are not a main-router reboot. Find which access point or mesh node serves that device (§2, §3): if
the others sit on a different node, that node can be the one dropping or restarting — compare its
uptime (from the mesh UI or app in the owner's session, §3; a node rarely answers the UPnP query)
with the router's, and move a second device onto it. If they share a node, check the client:
link quality and negotiated rate (§1), power saving and driver, and roaming or band steering
between nodes (§3). Only drops that every device sees at once go to the reboot proof below.

A drop of ~60–90 s that every client sees at once is the usual signature of a consumer router's
reboot, not of the ISP (a typical boot time — a different router can take longer, so the uptime below
is the proof, not the duration). Prove it before blaming anyone. You can do it **without the admin password**, because many
consumer routers answer an unauthenticated UPnP query with their uptime:
`bun run "<skill dir>/scripts/upnp-uptime.ts"` prints the uptime, the boot time it implies, the WAN type
and the WAN byte counters (read-only). Then, by its exit code:

- **exit 0** → use the printed uptime and boot time;
- **exit 1** (no gateway answered, or one answered with no readable uptime; UPnP is often off) →
  read the printed reason, then read the uptime or the system log, which starts at the last boot,
  in an owner-granted session (§3);
- **no Bun on this host** → the owner-granted session, as for exit 1 (a UPnP client of your own can
  send the queries `references/router-reboots.md` steps 1–4 list);
- **neither works** → a client-side ping-gap log still shows the outages but cannot tell a reboot
  from Wi-Fi loss: report "reboot unverified".

Rulings:

- **Confirm each "reboot" from the client side** (Wi-Fi link down, a ping gap at that instant): the
  UPnP counter is the daemon's and can reset on a WAN reconnect without a reboot.
- **Log to a local file on a host that stays awake** (with the owner's OK — it runs for hours on their
  machine; tell them how to stop it), across the hours the owner reports drops; a
  sleeping laptop is a blind spot, not a quiet period.
- **Discard boots someone's hands caused** before reading the list, then rule out load, then propose
  the UPS power test, which the owner can run without any password.
- **Reboots ruled out, every device still drops** → read the ping log. Gateway lost too is
  **local** — power, the LAN or Wi-Fi at the router (§1, §3). Gateway answering while the public
  side fails points past the router: confirm it is the WAN link and not one destination (gaps on two
  public IPs at once; the router's WAN status or WAN/PPPoE log showing reconnects at those times;
  cellular: §3a). Then draft the ISP ticket (§4) with the logged timestamps for the owner to send.

Read `references/router-reboots.md` when you set up the logger or read its boot list. It has the
UPnP calls, their caveats, the logger, and the power test.

## 3. Inspect the router admin UI

Use the session the owner signed in to (a browser on the gateway address — `references/measurement-commands.md` § Finding the gateway — or the
vendor host printed on the router's label). Router admin access can re-route or capture every
device in the house, so it is theirs to grant: have them sign in and hand over the session, or read
the settings back to you. Never type their admin password yourself, even when offered: it would
land in this session's transcript. The same holds for the ISP portal in §2.
Without a session, everything in this list can still be read back to you by the owner.

Read these (reads only; any change is a router write: owner's OK, one at a time, re-measured):

- **QoS / bandwidth control**: is a per-device cap throttling the device? A stray cap explains a
  lot. The exception is a smart queue (SQM, Smart Queue, adaptive QoS): that one is the bufferbloat
  fix (§4), so note whether the router offers it and whether it is on.
- **Band steering / Smart Connect**: on by default; toggling rarely helps much, but it is worth an
  A/B.
- **Channel & width**: Auto is usually fine; a fixed clear channel occasionally helps in RF-dense
  areas, but test it, since it often makes no measurable difference.
- **Mesh / EasyMesh**: note every satellite node, its IP, how many clients hang off it, and **whether
  its backhaul is wireless or wired**. Wireless backhaul is the top suspect.
- **MTU / NAT boost / hardware acceleration**: MTU is 1500 on Ethernet/IPoE and 1492 on PPPoE; a cellular or tunnelled WAN may run lower — note
  it, and don't change it without a measured reason. Hardware
  acceleration is normally on, but on many routers a smart queue only works with it off: read which
  applies to this firmware before judging it.

**Prefer the router's own API over clicking through the UI**: a log you can grep beats a screenshot.
Only with a session or token the owner hands you. Read `references/router-api-and-cellular.md` § Reading
the router's own API when the UI is backed by a JSON API.

## 3a. Cellular (4G/LTE) WAN — "only a reboot helps" is usually radio, not the router

Grade RSRP / RSRQ / SINR from the modem's status, then count reconnects in the log; several an hour on
bad SINR means the radio link is the cause. Fix placement first, then add an automatic recovery probe
(a ping-check that restarts the modem). **Configuring that probe is a router write: owner's OK, one
change, re-measure.** Never copy the modem's whole status object, because it carries the SIM's
identifiers. Read `references/router-api-and-cellular.md` § Cellular WAN for the grading table, how to
read the log, and the probe's firmware quirks.

## 4. Repair or recommend — the fix ladder, then verify

Rank fixes by leverage, not by novelty:

1. **Wired backhaul (almost always first).** Run an Ethernet cable (Cat5e/Cat6) from the router to
   the room and put the extender in **Access Point mode** on that cable (reconfiguring it drops its
   clients: owner's OK, as for a router write), or wire the client directly.
   It removes the halving wireless hop for the price of a cable, often with hardware already owned
   (a worked case: `references/precedents.md` § A worked shape).
   Expected on a healthy cable: near the wired figure from §1, single-digit-ms latency, 0% loss —
   the wired row of your own table is the target, not a generic number.
2. **Relocate / reposition.** Move the AP or the client to cut distance and walls; raise or reorient
   the AP. Free, and §1's measurements already told you how much it is worth.
3. **Band / channel tuning.** Prefer 5 GHz near the AP; try a clear channel in dense RF. Small wins.
   A router setting, so the owner's OK and one change at a time.
4. **Newer single router** (Wi-Fi 6/6E). A real but bounded upgrade, worth it only if wired backhaul
   isn't possible. How much it adds depends on the client's radio and the distance, so estimate it
   from the §1 table rather than quoting a generic figure.
5. **Second *wireless* extender: the last resort, usually a mistake.** It adds another halving hop
   and more latency. When asked "should I add another extender?", steer to wired backhaul first; only
   a **wired** or tri-band-dedicated-backhaul node is worth adding.

Two faults sit outside the Wi-Fi ladder:

- **Bufferbloat** (throughput fine, latency jumps under load in §1): turn on the router's smart queue
  (SQM / Smart Queue / adaptive QoS) with its limits at roughly 85–95% of the measured wired rate,
  then re-measure loaded latency. It can require hardware acceleration off and costs some peak
  throughput; that trade is the owner's call. A router write: owner's OK, one change, re-measure.
  When the firmware needs acceleration off for the queue to work, the two toggles are ONE change:
  name both to the owner, get the OK for the pair, and re-measure them as a unit.
  No smart queue on the router means the fix is a router that has one.
- **Wired is slow and the test path is ruled out** (§1): fix what §2 found on the wired side (a
  100 Mbps port or a cable short of four pairs: replace the cable, move to a gigabit port). If the
  router's own WAN is slow, draft a ticket for the owner to send to the ISP, carrying the wired numbers, the times of day,
  and loss to the gateway versus a public IP. Do not recommend a faster plan until the provider has
  answered.

When hardware is needed, name the specific kind of cable, adapter or switch, give its price as an
estimate (or check a current local price; prices vary by country and month), give the expected before/after numbers, and confirm the person's appetite: many are
happy to stop at "good enough", and that is a valid place to stop.

**Verify (item 12).** After any change, re-measure what the branch measured and report before/after
numbers side by side: §1 at the affected spot for a speed fault; on the DNS branch, the DNS series and
the fast path's step 5 (no speed test unless speed was also a complaint). A fix you did not
re-measure is a guess. Use the same sequence and position for both runs, and fill one table of the
measurements the branch took (a DNS-only fault needs only the DNS rows): throughput down/up, idle
latency and Responsiveness (RPM; loaded latency in ms where the test prints it), gateway and
public-IP latency/jitter/loss, link rate/channel/width, and the DNS answer time when DNS was touched.
Report the change next to its cause; with several changes at once the gain cannot be attributed, so
keep to one change at a time.

**When the fault was drop-outs (cellular reconnects included), a spot re-measurement proves nothing
about them**: they recur every few hours, so a clean two minutes is not a fix. Keep the spot check for
any speed or DNS symptom fixed alongside, and add the logged window: keep (or, with the owner's OK,
restart) the §2a ping logger across at least the span the drops used to occur in, and on cellular
count §3a's reconnects per hour over the same span. Then close with one of three outcomes:

- **before/after** → against the gaps logged before the change (§2a), or, with no pre-change log (a
  one-device drop fixed straight from its triage), against the drop rate the owner reported, saying
  the "before" is their report, not a measurement;
- **"verification pending — logging since <time> on <host>"** while that span has not passed, with
  how to stop the logger;
- **"drop-out fix unverified"** with no baseline at all (no log, no usable rate from the owner),
  reporting the post-change window you observed.

## Validation

Length verdict (§2): 2026-11-30 — 513 lines, over the ~250 aim because this workflow has five branches (down right now,
DNS, performance, drop-outs, cellular) whose rulings and branch conditions must sit in the body; the per-OS commands,
the logger, the API and cellular depth, and the measured cases live in `references/`.

`references/trigger-tests.md` holds the prompts that should and should not load this skill, and its
run record. Re-run them after any change to the description. The scripts print `--help` and exit 2 on
a usage error; check a script change with a positive control (a real gateway or a resolving host)
and a negative one (a 1 ms SSDP timeout, a non-routable resolver such as `192.0.2.1`).
