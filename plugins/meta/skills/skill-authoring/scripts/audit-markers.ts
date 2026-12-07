#!/usr/bin/env bun
// Audits what a machine can check of the rules skill-authoring places on a skill body (§2, §3, §8):
//   1. the body opens with one plain paragraph of 2-4 sentences directly under its title;
//   2. no authoring history: a calendar date or a `Length verdict` line in SKILL.md or in a
//      references/*.md file fails; the usual history words are printed as a shortlist;
//   3. which SKILL.md files are over 500 lines (a list: the could-it-move test is by hand);
//   4. which skills carry a Step-0 marker sentence — `Register these as todo items` or
//      `Register them in this session's own todo/plan tool`.
// Everything is matched only OUTSIDE code fences and inline backticks, so a skill that merely
// QUOTES a marker or shows a date as data in code is not counted. The marker sentence may
// wrap across a line break; whitespace is normalised before matching.
//
// Usage: bun run audit-markers.ts [marketplace-root] [--json]

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const args = process.argv.slice(2);
// Refuse what we do not parse: a typo'd flag silently ignored would audit the wrong thing and pass.
const unknown = args.filter((a) => a.startsWith("-") && !["--json", "--help", "-h"].includes(a));
const positional = args.filter((a) => !a.startsWith("-"));
// --help wins only when nothing else on the line is wrong: `--bad --help` or two roots must still exit 2.
if ((args.includes("--help") || args.includes("-h")) && unknown.length === 0 && positional.length <= 1) {
  console.log(`usage: bun run audit-markers.ts [marketplace-root] [--json]

Scans <root>/plugins/*/skills/*/SKILL.md (default root: the current directory).

Exits 1 on either of the two defects a machine can be sure of:
  - a body that does not open with one plain paragraph of 2-4 sentences directly under its
    "# Title" line (the opening prompt; for a knowledge skill, what it explains);
  - authoring history outside code: a calendar date (2026-01-31, 2026-01, 31.01.2026, January 31,
    2026, 31 January 2026, January 2026) or a line starting "Length verdict", in SKILL.md or any
    references/*.md of the skill. A date that is data belongs in backticks or a fenced block;
    a four-space indented block is not recognised as code.

Prints two shortlists that do not change the exit code: lines with the usual history words
(measured, verified, as of, recorded, precedent), where reading is the verdict, and every SKILL.md
over 500 lines, where each inline section owes the could-it-move test.

Also lists every skill that carries a Step-0 marker sentence, and every skill that does not. That
second list is a SHORTLIST, not a verdict: a knowledge or task skill rightly has no marker, so only
your inventory of workflow skills can turn "no marker" into "missing". A marker that appears only
inside a code fence or backticks does not count — that is a skill discussing the block, not one
running it.

Exit codes: 0 clean, 1 an opening paragraph or a history finding, 2 the audit could not run (the root has no
plugins/ directory or no SKILL.md under it, a directory or SKILL.md it cannot read, an unknown
flag, or more than one root).`);
  process.exit(0);
}
if (unknown.length > 0 || positional.length > 1) {
  console.error(
    unknown.length > 0
      ? `audit-markers: unknown flag ${unknown.join(" ")} — the flags are --json and --help.`
      : `audit-markers: one marketplace root at most, got ${positional.length}: ${positional.join(" ")}`,
  );
  process.exit(2);
}
const json = args.includes("--json");
const root = resolve(positional[0] ?? ".");
const pluginsDir = join(root, "plugins");

function isDir(p: string): boolean {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
}

if (!isDir(pluginsDir)) {
  console.error(
    `audit-markers: no plugins/ directory under ${root}. Pass the marketplace root (the directory ` +
      `that holds plugins/<plugin>/skills/<skill>/SKILL.md) as the first argument; a retry will not help.`,
  );
  process.exit(2);
}

const LENGTH_CAP = 500;
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
// Numeric dates (2026-01-31, 2026-01, 31.01.2026) and written-out ones (January 31, 2026;
// 31 January 2026; January 2026). A longer token around the digits (an id, a path, a version) is not a date.
const DATE = new RegExp(
  "(?<![\\w./-])(?:20\\d\\d-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\\d|3[01]))?|(?:0?[1-9]|[12]\\d|3[01])\\.(?:0[1-9]|1[0-2])\\.20\\d\\d)(?![\\w/-])" +
    `|\\b${MONTH}\\.?\\s+(?:\\d{1,2}(?:st|nd|rd|th)?,?\\s+)?20\\d\\d\\b|\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}\\.?,?\\s+20\\d\\d\\b`,
  "i",
);
const VERDICT = /^Length verdict\b/;
const HISTORY_WORDS = /\b(?:measured|verified|as of|recorded|precedents?)\b/i;
const ABBREVIATIONS = /\b(?:e\.g|i\.e|vs|etc|cf|approx|no)\./gi;
const CODE_LINE = "\u0001"; // what mask() leaves in place of a line of a fenced block

// The text with code blanked and every line still at its own line number: a line of a fenced
// block becomes CODE_LINE (the fence may sit inside a blockquote or a list item), and an inline
// code span becomes nothing, keeping any line break it crossed. Frontmatter is blanked too.
// Indented (four-space) code blocks are NOT recognised: they cannot be told from a list
// continuation without a full parser, so code that must be ignored goes in a fence or backticks.
function mask(text: string): string[] {
  const fm = text.match(/^---\n[\s\S]*?\n---\n/);
  const body = fm ? fm[0].replace(/[^\n]/g, "") + text.slice(fm[0].length) : text;
  const out: string[] = [];
  // A fence inside a blockquote or a list item ends where its container ends, closed or not.
  // "In a list" is known only when the marker sits on the fence's own line; a fence on a list
  // item's continuation line, or in a list nested in a quote, is read as an ordinary fence.
  let fence: { char: string; len: number; quoted: boolean; col: number } | null = null;
  for (const line of body.split("\n")) {
    if (fence !== null) {
      const indent = (line.match(/^[ \t]*/) as RegExpMatchArray)[0].length;
      const left = fence.quoted
        ? !/^[ \t]*>/.test(line)
        : fence.col > 0 && line.trim() !== "" && indent < fence.col;
      if (left) fence = null;
    }
    if (fence === null) {
      const open = line.match(/^([ \t>]*)((?:[-*+]|\d+[.)])[ \t]+)?(`{3,}|~{3,})/);
      if (open) {
        const quoted = open[1].includes(">");
        const col = !quoted && open[2] ? open[1].length + open[2].length : 0;
        fence = { char: open[3][0], len: open[3].length, quoted, col };
        out.push(CODE_LINE);
      } else out.push(line);
    } else {
      const close = line.match(/^[ \t>]*(`{3,}|~{3,})\s*$/);
      if (close && close[1][0] === fence.char && close[1].length >= fence.len) fence = null;
      out.push(CODE_LINE);
    }
  }
  // A code span never crosses a blank line or a fenced block, so strip spans per run of prose lines.
  const masked: string[] = [];
  let run: string[] = [];
  const flush = () => {
    // A line that held only code keeps a placeholder: it was a block, and must not read as blank.
    if (run.length > 0) {
      const stripped = stripCodeSpans(run.join("\n"), true).split("\n");
      masked.push(...stripped.map((l, k) => (l.trim() === "" && run[k].trim() !== "" ? CODE_LINE : l)));
    }
    run = [];
  };
  for (const line of out) {
    if (line === CODE_LINE || line.trim() === "") {
      flush();
      masked.push(line);
    } else run.push(line);
  }
  flush();
  return masked;
}

const BLOCK_START = /^\s*(?:#|>|[-*+] |\d+[.)] |\||<|(?:-{3,}|={3,}|\*{3,}|_{3,})\s*$)/;

// The block directly under the first "# " heading outside code, and how many sentences it has.
// It must be a plain paragraph: not a heading, quote, list, table, HTML or code, fenced or indented.
function opening(lines: string[]): { found: boolean; sentences: number; reason: string } {
  const h1 = lines.findIndex((l) => l.trim() !== "");
  if (h1 === -1 || !/^# \S/.test(lines[h1])) {
    return { found: false, sentences: 0, reason: "the body does not start with a \"# Title\" line" };
  }
  let i = h1 + 1;
  while (i < lines.length && lines[i].trim() === "") i++;
  if (i >= lines.length) return { found: false, sentences: 0, reason: "nothing under the title" };
  if (lines[i] === CODE_LINE || /^(?: {4}|\t)/.test(lines[i]) || BLOCK_START.test(lines[i])) {
    const shown = lines[i] === CODE_LINE ? "a code block" : `"${lines[i].trim().slice(0, 40)}…"`;
    return { found: false, sentences: 0, reason: `the title is followed by ${shown}, not a plain paragraph` };
  }
  const para: string[] = [];
  // The paragraph ends at a blank line, at code, or where another block starts without one.
  const SETEXT = /^\s*(?:-+|=+)\s*$/;
  while (i < lines.length && lines[i].trim() !== "" && lines[i] !== CODE_LINE && !SETEXT.test(lines[i]) && !BLOCK_START.test(lines[i])) {
    para.push(lines[i++]);
  }
  if (i < lines.length && SETEXT.test(lines[i])) {
    return { found: false, sentences: 0, reason: "the text under the title is underlined, which makes it a heading" };
  }
  const flat = para.join(" ").replace(ABBREVIATIONS, "");
  const sentences = (flat.match(/[.!?](?=["'”»)\]*_]*(?:\s|$))/g) ?? []).length;
  if (sentences < 2 || sentences > 4) {
    return { found: false, sentences, reason: `the opening paragraph has ${sentences} sentence(s), not 2-4` };
  }
  return { found: true, sentences, reason: "" };
}
const MARKERS = [
  "Register these as todo items",
  "Register them in this session's own todo/plan tool",
];

// Remove inline code spans the CommonMark way: a run of N backticks opens a span that only a run of
// exactly N backticks closes; an unmatched run is literal text.
function stripCodeSpans(text: string, keepLineBreaks = false): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    if (text[i] === "\\" && i + 1 < text.length) {
      // A backslash escapes the next character: an escaped backtick is literal, never a span
      // delimiter, and an escaped backslash leaves a following backtick a real delimiter.
      out += text.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (text[i] !== "`") {
      out += text[i++];
      continue;
    }
    let n = 0;
    while (text[i + n] === "`") n++;
    let j = i + n;
    let close = -1;
    while (j < text.length) {
      if (text[j] !== "`") {
        j++;
        continue;
      }
      let m = 0;
      while (text[j + m] === "`") m++;
      if (m === n) {
        close = j;
        break;
      }
      j += m;
    }
    if (close === -1) {
      out += "`".repeat(n);
      i += n;
    } else {
      if (keepLineBreaks) out += text.slice(i, close).replace(/[^\n]/g, "");
      i = close + n;
    }
  }
  return out;
}

type Row = { path: string; lines: number; opening: ReturnType<typeof opening>; marker: boolean };
type Hit = { path: string; line: number; text: string };
const rows: Row[] = [];
const historyFails: Hit[] = [];
const historyShortlist: Hit[] = [];

// Scan one markdown file for authoring history outside code; line numbers are those of the file.
function scanHistory(file: string, text: string): string[] {
  const raw = text.split("\n");
  const lines = mask(text);
  lines.forEach((line, idx) => {
    if (line === CODE_LINE) return;
    const hit = { path: relative(root, file), line: idx + 1, text: (raw[idx] ?? "").trim().slice(0, 110) };
    // A date may wrap across a soft line break: also test the line joined with the next prose line.
    const next = lines[idx + 1];
    const joined = next !== undefined && next !== CODE_LINE && next.trim() !== "" ? `${line.trimEnd()} ${next.trimStart()}` : line;
    const wrapped = !DATE.test(line) && !DATE.test(next ?? "") && DATE.test(joined);
    if (DATE.test(line) || wrapped || VERDICT.test(line)) historyFails.push(hit);
    else if (HISTORY_WORDS.test(line)) historyShortlist.push(hit);
  });
  return lines;
}
function markdownUnder(dir: string): string[] {
  if (!isDir(dir)) return [];
  const out: string[] = [];
  for (const name of list(dir)) {
    const p = join(dir, name);
    if (isDir(p)) out.push(...markdownUnder(p));
    else if (name.endsWith(".md")) out.push(p);
  }
  return out;
}
function list(dir: string): string[] {
  try {
    return readdirSync(dir).sort();
  } catch (e) {
    console.error(`audit-markers: cannot read ${dir} (${(e as Error).message}) — the audit did not run (permanent: fix the permissions or the path).`);
    process.exit(2);
  }
}
for (const plugin of list(pluginsDir)) {
  const skillsDir = join(pluginsDir, plugin, "skills");
  if (!isDir(skillsDir)) continue;
  for (const skill of list(skillsDir)) {
    const file = join(skillsDir, skill, "SKILL.md");
    let text: string;
    try {
      text = readFileSync(file, "utf8");
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") continue; // a skill dir with no SKILL.md
      // Anything else (permissions, a directory named SKILL.md) would silently shrink the audit.
      console.error(`audit-markers: cannot read ${file} (${(e as Error).message}) — the audit did not run (permanent: fix the permissions or the path).`);
      process.exit(2);
    }
    const masked = scanHistory(file, text);
    // Soft wraps inside a paragraph become spaces; a blank line or code stays a boundary no marker can span.
    const flat = masked.map((l) => (l === CODE_LINE || l.trim() === "" ? CODE_LINE : l)).join(" ").replace(/\s+/g, " ");
    rows.push({
      path: relative(root, file),
      lines: (text.match(/\n/g) ?? []).length, // what `wc -l` reports
      opening: opening(masked),
      marker: MARKERS.some((m) => flat.includes(m)),
    });
    for (const ref of markdownUnder(join(skillsDir, skill, "references"))) {
      try {
        scanHistory(ref, readFileSync(ref, "utf8"));
      } catch (e) {
        console.error(`audit-markers: cannot read ${ref} (${(e as Error).message}) — the audit did not run (permanent: fix the permissions or the path).`);
        process.exit(2);
      }
    }
  }
}

const badOpening = rows.filter((r) => !r.opening.found);
const overLength = rows.filter((r) => r.lines > LENGTH_CAP);
const withMarker = rows.filter((r) => r.marker);
const withoutMarker = rows.filter((r) => !r.marker);

if (rows.length === 0) {
  // A plugins/ tree with no SKILL.md in it is a wrong root, not a clean library: "0 skills, 0
  // findings" would read as a pass. audit-frontmatter.ts refuses the same case.
  console.error(
    `audit-markers: no plugins/*/skills/*/SKILL.md under ${root} — wrong directory? ` +
      `(permanent: fix the path, a retry will not help)`,
  );
  process.exit(2);
}
if (json) {
  console.log(
    JSON.stringify(
      {
        root,
        skills: rows.length,
        badOpening: badOpening.map((r) => ({ path: r.path, reason: r.opening.reason })),
        authoringHistory: historyFails,
        historyShortlist,
        over500Lines: overLength.map((r) => ({ path: r.path, lines: r.lines })),
        withStep0Marker: withMarker.map((r) => r.path),
        withoutStep0Marker: withoutMarker.map((r) => r.path),
      },
      null,
      2,
    ),
  );
} else {
  console.log(`${rows.length} skills under ${root}\n`);
  console.log(`no opening paragraph of 2-4 sentences under the title — fails: ${badOpening.length}`);
  for (const r of badOpening) console.log(`  ${r.path}: ${r.opening.reason}`);
  console.log(`\nauthoring history outside code (a calendar date or a "Length verdict" line) — fails: ${historyFails.length}`);
  for (const h of historyFails) console.log(`  ${h.path}:${h.line}  ${h.text}`);
  console.log(`\nhistory words — shortlist; a present-tense fact or an instruction is fine: ${historyShortlist.length}`);
  for (const h of historyShortlist) console.log(`  ${h.path}:${h.line}  ${h.text}`);
  console.log(`\nover ${LENGTH_CAP} lines — a list; each inline section owes the could-it-move test: ${overLength.length}`);
  for (const r of overLength) console.log(`  ${r.lines}  ${r.path}`);
  console.log(`\ncarry a Step-0 marker outside code: ${withMarker.length}`);
  for (const r of withMarker) console.log(`  ${r.path}`);
  console.log(
    `\nno Step-0 marker — shortlist; a WORKFLOW skill here is missing its block, any other kind is fine: ${withoutMarker.length}`,
  );
  for (const r of withoutMarker) console.log(`  ${r.path}`);
}
process.exit(badOpening.length > 0 || historyFails.length > 0 ? 1 : 0);
