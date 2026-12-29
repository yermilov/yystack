#!/usr/bin/env bun
/**
 * audit-agents-md — the mechanical half of an agents-md-author review.
 *
 * Finds every AGENTS.md / AGENTS.override.md / CLAUDE.md / CLAUDE.local.md under a repository and
 * reports:
 *   errors (exit 1)
 *     - a root-to-directory chain of AGENTS files over the Codex byte cap (Codex cuts the file that
 *       crosses it and reads nothing after it)
 *     - an instruction file that cannot be read as a regular file (a dangling symlink, a link to a
 *       directory)
 *   warnings (a shortlist to read, exit stays 0)
 *     - a file longer than --max-lines (default 200) or larger than --max-bytes (default 25000)
 *     - an `@path` import (CLAUDE.md syntax) whose target does not exist
 *     - an `@path` import written inside backticks, which Claude Code does not load
 *     - a backticked repo path that does not exist
 *     - an npm / pnpm / yarn / bun script missing from the nearest package.json
 *     - a MUST / NEVER / ALWAYS rule with no reason on the same line
 *     - a Claude file (CLAUDE.md, CLAUDE.local.md, .claude/CLAUDE.md) beside an AGENTS.md that
 *       neither links to it nor imports it
 *     - an AGENTS.md with a Claude file above it (which stops Claude Code loading AGENTS.md directly)
 *       and no Claude file in its own directory bridging to it; an ancestor import is not inferred
 *     - an AGENTS.override.md (it hides the AGENTS.md next to it on Codex)
 *
 * A symlinked instruction file whose target discovery does not reach is audited through the link.
 *
 * Pure read-only transformation: no writes, no network, no state.
 */

import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'

const NAMES = new Set(['AGENTS.md', 'AGENTS.override.md', 'CLAUDE.md', 'CLAUDE.local.md'])
const SKIP_DIRS = new Set(['node_modules', 'dist', 'build', 'out', 'vendor', 'target', 'coverage', '.git'])
// Package-manager words that are commands of the tool itself, not package.json scripts.
const PM_BUILTINS = new Set([
  'install', 'i', 'add', 'remove', 'rm', 'uninstall', 'update', 'up', 'upgrade', 'exec', 'dlx', 'x',
  'create', 'init', 'link', 'unlink', 'publish', 'pack', 'why', 'list', 'ls', 'outdated', 'audit',
  'store', 'prune', 'import', 'rebuild', 'config', 'set', 'get', 'help', 'version', 'login', 'logout',
  'ci', 'patch', 'patch-commit', 'deploy', 'env', 'setup', 'self-update', 'workspace', 'workspaces',
])

interface Finding {
  level: 'error' | 'warning'
  file: string
  line?: number
  message: string
}

function usage(code: number): never {
  const text = `usage: bun run audit-agents-md.ts <repo-root> [--max-lines N] [--max-bytes N] [--codex-cap BYTES] [--json]

Audits every AGENTS.md / AGENTS.override.md / CLAUDE.md / CLAUDE.local.md under <repo-root>
(skipping node_modules, dist, build, vendor, .git and other dot-directories except .claude).

  --max-lines N      warn when a file is longer than N lines (default 200)
  --max-bytes N      warn when a file is larger than N bytes (default 25000; long lines hide size)
  --codex-cap BYTES  error when a root-to-directory chain of AGENTS files is larger (default 32768,
                     Codex's default project_doc_max_bytes; pass yours if you changed it)
  --json             print findings as JSON instead of text

Exit: 0 no errors (warnings may be listed), 1 errors found, 2 could not run (bad arguments,
missing directory). Warnings are a shortlist: read the line before acting on it.`
  ;(code === 0 ? console.log : console.error)(text)
  process.exit(code)
}

function fail(msg: string): never {
  console.error(`audit-agents-md: ${msg} (permanent: fix the arguments and re-run; see --help)`)
  process.exit(2)
}

// ---- arguments ----
const argv = process.argv.slice(2)
let root: string | undefined
let maxLines = 200
let maxBytes = 25000
let codexCap = 32768
let asJson = false
for (let i = 0; i < argv.length; i++) {
  const a = argv[i]
  if (a === '--help' || a === '-h') usage(0)
  else if (a === '--json') asJson = true
  else if (a === '--max-lines' || a === '--max-bytes' || a === '--codex-cap') {
    const v = argv[++i]
    if (v === undefined || !/^\d+$/.test(v) || Number(v) <= 0) fail(`${a} needs a positive integer, got ${v ?? 'nothing'}`)
    if (a === '--max-lines') maxLines = Number(v)
    else if (a === '--max-bytes') maxBytes = Number(v)
    else codexCap = Number(v)
  } else if (a.startsWith('-')) fail(`unknown option ${a}`)
  else if (root === undefined) root = a
  else fail(`unexpected extra argument ${a}; pass one repo root`)
}
if (root === undefined) usage(2)
root = resolve(root)
if (!existsSync(root) || !statSync(root).isDirectory()) fail(`${root} is not a directory`)

// ---- discovery ----
const files: string[] = []
// Every repo path (files and directories, '/'-separated, relative to the root) for suffix lookups:
// instruction files usually name a path relative to the package they describe, not the root.
const repoPaths: string[] = []
function walk(dir: string, hidden = false) {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const e of entries) {
    const p = join(dir, e.name)
    const r = relative(root!, p).split(sep).join('/')
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue
      repoPaths.push(r + '/')
      // Dot-directories are indexed for path lookups but not searched for instruction files
      // (except .claude, where Claude Code keeps one).
      walk(p, hidden || (e.name.startsWith('.') && e.name !== '.claude'))
      continue
    }
    repoPaths.push(r)
    if (!hidden && NAMES.has(e.name) && (e.isFile() || e.isSymbolicLink())) files.push(p)
  }
}
walk(root)
files.sort()

const findings: Finding[] = []
const rel = (p: string) => relative(root!, p) || '.'
const add = (level: Finding['level'], file: string, message: string, line?: number) =>
  findings.push({ level, file: rel(file), line, message })

// Mark fenced code blocks (CommonMark: a fence closes only on the same character, at least as long,
// with nothing after it) so their content is not read as instructions; keep line numbers.
function proseLines(text: string): { line: string; n: number; fenced: boolean }[] {
  const out: { line: string; n: number; fenced: boolean }[] = []
  let open: { ch: string; len: number } | null = null
  text.split(/\r\n?|\n/).forEach((raw, idx) => {
    // Read the line without blockquote markers, so a fence or import quoted with `>` is still seen.
    const line = raw.replace(/^(?: {0,3}> ?)+/, '')
    const m = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
    if (m) {
      const ch = m[1][0]
      const len = m[1].length
      if (open === null) {
        if (!(ch === '`' && m[2].includes('`'))) {
          open = { ch, len }
          out.push({ line, n: idx + 1, fenced: true })
          return
        }
      } else if (ch === open.ch && len >= open.len && m[2].trim() === '') {
        open = null
        out.push({ line, n: idx + 1, fenced: true })
        return
      }
    }
    out.push({ line, n: idx + 1, fenced: open !== null })
  })
  return out
}

function nearestPackageJson(start: string): { dir: string; scripts: Record<string, string> } | null {
  let d = start
  while (true) {
    const p = join(d, 'package.json')
    if (existsSync(p)) {
      try {
        return { dir: d, scripts: JSON.parse(readFileSync(p, 'utf8')).scripts ?? {} }
      } catch {
        return null
      }
    }
    if (d === root || !d.startsWith(root! + sep)) return null
    d = dirname(d)
  }
}

function pathExists(token: string, fileDir: string): boolean {
  // A glob: check the directory part before the first wildcard.
  const star = token.search(/[*?{[]/)
  const probe = star >= 0 ? token.slice(0, star).replace(/[^/]*$/, '') : token
  if (probe === '' || probe === '/' || probe === './') return true
  // An explicit relative path means "relative to this file", nothing else.
  if (probe.startsWith('./') || probe.startsWith('../')) return existsSync(join(fileDir, probe))
  if ([fileDir, root!].some((base) => existsSync(join(base, probe)))) return true
  // Otherwise it is usually relative to the package being described: accept any repo path ending in it.
  const dirProbe = probe.endsWith('/') ? probe : probe + '/'
  return repoPaths.some((r) => r === probe || r.endsWith('/' + probe) || r === dirProbe || r.endsWith('/' + dirProbe))
}

// A path worth checking: has a '/', and either ends with '/' or a short file extension. Tokens such
// as `origin/main`, `owner/repo` or `text/plain` have neither and are skipped.
const PATHLIKE = /^(?:\.{1,2}\/)?[\w@.-]+(?:\/[\w@.*?{},[\]-]*)+$/
const FILEISH = /(\/|\.[A-Za-z][\w]{0,4})$/
const PLACEHOLDER = /<[^>]*>|\b(?:X{3,}|N{3,})|\.\.\./
const SCRIPT_CMD = /\b(npm(?= test\b)|npm run|pnpm run|yarn run|bun run|pnpm|yarn)\s+([\w:.-]+)/g
const UNREASONED = /\b(MUST|NEVER|ALWAYS)\b/
const REASON = /\bbecause\b|\bsince\b|\bso that\b|\botherwise\b|\bor else\b|\s[—–]\s|\(/i
// A Claude Code import: `@` at a word start, then a path (a backslash escapes a space). It counts as an
// import when it is explicitly a path (./ ../ ~/ /) or ends in a file extension. `@scope/name` and
// other extensionless tokens are package names or mentions, not imports. The parse is a heuristic, so
// a missing import is a warning, never an error.
const IMPORT_TOKEN = /(?:^|\s)@((?:\\ |[^\s`<>])+)/g
function importPath(raw: string): string | null {
  const p = raw.replace(/[),;:!?]+$/, '').replace(/\.$/, '').replace(/\\ /g, ' ')
  if (/^(\.{1,2}\/|~\/|\/)/.test(p)) return p
  const last = p.split('/').pop() ?? ''
  return /\.[A-Za-z0-9]+$/.test(last) ? p : null
}

/** A line with its inline code spans removed (a span closes on a backtick run of the same length). */
function stripCodeSpans(line: string): string {
  return line.replace(/(`+)[\s\S]*?(?<!`)\1(?!`)/g, '')
}

/**
 * The text Claude Code would treat as prose: the Markdown rendered by Bun's built-in CommonMark
 * renderer with every code block and code span removed. A real parser, because what counts as code
 * (nested and quoted fences, multi-line spans, container ends) is exactly what decides whether an
 * `@path` line is a loaded import. Null when this Bun has no renderer.
 */
function proseOnly(text: string): string | null {
  const md = (globalThis as any).Bun?.markdown
  if (typeof md?.html !== 'function') return null
  return (md.html(text) as string)
    .replace(/<pre[\s\S]*?<\/pre>/g, '\n')
    .replace(/<code[\s\S]*?<\/code>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
}
let warnedNoRenderer = false

/**
 * Bare (loaded) imports in a text: outside fenced blocks and outside code spans.
 *
 * Every `@token` in the SOURCE is swapped for a Markdown-neutral placeholder before rendering, and only
 * placeholders that survive code removal count. So the path is always the literal source token (the
 * renderer cannot turn `__init__` into emphasis or `&#64;` into an `@`), and each one keeps its own
 * source line.
 */
function bareImports(text: string): { path: string; n: number }[] {
  const out: { path: string; n: number }[] = []
  const lineOf = (offset: number) => text.slice(0, offset).split(/\r\n?|\n/).length
  const cands: { tok: string; offset: number }[] = []
  // A per-run nonce, so text already in the file cannot pass for a placeholder. Only tokens that
  // qualify as imports are replaced, and a token stops at `<` or `>`, so tags and comment ends survive
  // and the renderer sees the document's own structure.
  const nonce = 'Q' + crypto.randomUUID().replace(/-/g, '')
  const marked = text.replace(/(^|\s)@((?:\\ |[^\s`<>])+)/g, (all, pre: string, tok: string, offset: number) => {
    // Before a `>`, trailing hyphens belong to a comment terminator (`-->`), not to the path.
    const rest = text[offset + all.length] === '>' ? (/-+$/.exec(tok)?.[0] ?? '') : ''
    const path = tok.slice(0, tok.length - rest.length)
    if (!path || !importPath(path)) return all
    cands.push({ tok: path, offset: offset + pre.length })
    return `${pre}${nonce}I${cands.length - 1}Q${rest}`
  })
  const prose = proseOnly(marked)
  if (prose !== null) {
    for (const m of prose.matchAll(new RegExp(`${nonce}I(\\d+)Q`, 'g'))) {
      const c = cands[Number(m[1])]
      const p = c && importPath(c.tok)
      if (p) out.push({ path: p, n: lineOf(c.offset) })
    }
    return out
  }
  if (!warnedNoRenderer) {
    warnedNoRenderer = true
    console.error('audit-agents-md: this Bun has no Bun.markdown renderer, so imports are found with a line heuristic that can misread nested or quoted code; upgrade Bun for exact results')
  }
  for (const { line, n, fenced } of proseLines(text)) {
    if (fenced) continue
    for (const m of stripCodeSpans(line).matchAll(IMPORT_TOKEN)) {
      const p = importPath(m[1])
      if (p) out.push({ path: p, n })
    }
  }
  return out
}
function resolveImport(p: string, fromDir: string): string {
  return p.startsWith('~/') ? join(process.env.HOME ?? '~', p.slice(2)) : resolve(fromDir, p)
}
function safeReal(p: string): string | null {
  try {
    return realpathSync(p)
  } catch {
    return null
  }
}
/** The regular file a path resolves to, or a reason it cannot be read as one. */
function readable(p: string): { real: string } | { problem: string } {
  const real = safeReal(p)
  if (!real) return { problem: 'is a symlink to a missing file' }
  try {
    if (!statSync(real).isFile()) return { problem: `resolves to ${rel(real)}, which is not a regular file` }
    readFileSync(real)
  } catch (e) {
    return { problem: `cannot be read (${(e as Error).message})` }
  }
  return { real }
}

// Length is a property of the content, checked once per real file; paths, scripts and imports depend
// on the directory the file is read from, so they are checked once per (real file, directory).
const sizeChecked = new Set<string>()
const contextChecked = new Set<string>()

function auditContent(f: string, realFile: string, dir: string) {
  const text = readFileSync(realFile, 'utf8')
  if (!sizeChecked.has(realFile)) {
    sizeChecked.add(realFile)
    const lines = text.split('\n')
    const count = text.endsWith('\n') ? lines.length - 1 : lines.length
    const bytes = Buffer.byteLength(text)
    if (count > maxLines || bytes > maxBytes) {
      add('warning', f, `${count} lines / ${bytes} bytes, over ${maxLines} lines or ${maxBytes} bytes: apply the deletion test and move procedures to skills`)
    }
  }
  const key = realFile + '\0' + dir
  if (contextChecked.has(key)) return
  contextChecked.add(key)

  for (const imp of bareImports(text)) {
    if (!existsSync(resolveImport(imp.path, dir))) {
      add('warning', f, `@${imp.path} looks like an import of a file that does not exist (Claude Code loads bare @path lines)`, imp.n)
    }
  }

  const pkg = nearestPackageJson(dir)
  for (const { line, n, fenced } of proseLines(text)) {
    if (!fenced) {
      for (const m of line.matchAll(/`@([^`\s]+)`/g)) {
        // `@/x` is usually a source path alias: treat it as an absolute import only when that file exists.
        if (m[1].startsWith('/') && !(existsSync(m[1]) && statSync(m[1]).isFile())) continue
        if (importPath(m[1])) add('warning', f, `@${m[1]} is inside backticks, so Claude Code will not import it; write it bare if it is meant as an import`, n)
      }
    }
    // Backticked paths.
    for (const m of line.matchAll(/`([^`\s]+)`/g)) {
      const tok = m[1]
      if (!PATHLIKE.test(tok) || !FILEISH.test(tok) || PLACEHOLDER.test(tok) || /^https?:/.test(tok) || tok.startsWith('@')) continue
      if (tok.startsWith('~') || tok.startsWith('/') || /(^|\/)node_modules\//.test(tok)) continue // outside what we index
      if (!pathExists(tok, dir)) add('warning', f, `\`${tok}\` does not exist in the repo (stale, or an example?)`, n)
    }
    // Package scripts: only in code (a fenced line or a backticked span), where a command is meant.
    const code = fenced ? [line] : [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1])
    if (pkg) for (const chunk of code) {
      for (const m of chunk.matchAll(SCRIPT_CMD)) {
        const tool = m[1]
        const name = m[2].replace(/[.:]+$/, '')
        if (/(--filter|-F|-C|--dir|--cwd|--prefix|--workspace|-w)\b/.test(chunk)) continue
        if (!tool.endsWith('run') && PM_BUILTINS.has(name)) continue
        if (!/^[A-Za-z]/.test(name) || PLACEHOLDER.test(name)) continue
        if (name in pkg.scripts) continue
        // `bun run <file or dir>` runs that path, not a script.
        if (tool === 'bun run' && [pkg.dir, dir].some((b) => existsSync(join(b, name)))) continue
        add('warning', f, `\`${tool} ${name}\`: no "${name}" script in the nearest package.json`, n)
      }
    }
    // Rules without a reason.
    if (!fenced && UNREASONED.test(line) && !REASON.test(line)) {
      add('warning', f, 'a MUST/NEVER/ALWAYS rule with no reason on the line: add "— because …"', n)
    }
  }
}

// Files that cannot be read as regular files are reported once and left out of every later check.
const unreadable = new Set<string>()
for (const f of files) {
  const r = readable(f)
  if (f.endsWith('AGENTS.override.md') && 'real' in r) {
    add('warning', f, 'AGENTS.override.md replaces the AGENTS.md in this directory on Codex; make sure that is intended')
  }
  if ('problem' in r) {
    add('error', f, `${lstatSync(f).isSymbolicLink() ? `symlink to ${readlinkSync(f)} ` : ''}${r.problem}`)
    unreadable.add(f)
    continue
  }
  auditContent(f, r.real, dirname(f))
}

// Host consistency. Claude Code skips every AGENTS.md when a Claude instruction file (CLAUDE.md,
// CLAUDE.local.md or .claude/CLAUDE.md) exists in the working directory or above. The check is
// deliberately local and conservative: an AGENTS.md is covered for Claude only by a Claude file in its
// OWN directory that is a symlink to it or imports it bare. Coverage through imports elsewhere is not
// inferred.
const CLAUDE_FILES = ['CLAUDE.md', 'CLAUDE.local.md', join('.claude', 'CLAUDE.md')]
function claudeFilesIn(d: string): string[] {
  return CLAUDE_FILES.map((n) => join(d, n)).filter((p) => existsSync(p) && !unreadable.has(p) && 'real' in readable(p))
}
function bridges(claudeFile: string, agentsReal: string): boolean {
  const real = safeReal(claudeFile)
  if (real === agentsReal) return true
  if (!real) return false
  return bareImports(readFileSync(real, 'utf8')).some((i) => safeReal(resolveImport(i.path, dirname(claudeFile))) === agentsReal)
}
const agentsDirs = [...new Set(files.filter((f) => f.endsWith(`${sep}AGENTS.md`) && !unreadable.has(f)).map(dirname))]
for (const d of agentsDirs) {
  const agentsReal = safeReal(join(d, 'AGENTS.md'))!
  const local = claudeFilesIn(d)
  if (local.length > 0) {
    if (local.some((c) => bridges(c, agentsReal))) continue
    add('warning', local[0], `${local.map(rel).join(' and ')} ${local.length > 1 ? 'exist' : 'exists'} beside AGENTS.md and none links to it or imports it bare: Claude Code reads only the Claude file here, other agents only AGENTS.md, so they will drift. Start CLAUDE.md with a bare @AGENTS.md line (or make it a symlink to AGENTS.md if nobody clones the repo on Windows)`)
    continue
  }
  let shadow: string | null = null
  for (let up = dirname(d); up === root || up.startsWith(root! + sep); up = dirname(up)) {
    const found = claudeFilesIn(up)
    if (found.length > 0) {
      shadow = found[0]
      break
    }
    if (up === root) break
  }
  if (shadow) {
    add('warning', join(d, 'AGENTS.md'), `${rel(shadow)} above this directory stops Claude Code from loading AGENTS.md files directly, and no Claude file here bridges to this one. Unless an ancestor imports it, Claude never sees it: add a CLAUDE.md here that starts with a bare @AGENTS.md import (or is a symlink to it if nobody clones the repo on Windows)`)
  }
}

// Codex chains: for each directory holding an AGENTS file, sum the file Codex picks in each
// directory from the root down to it (AGENTS.override.md over AGENTS.md, one per directory).
// Like Codex, take the first candidate that is a regular file; a non-file (a link to a directory)
// is passed over in favour of the next name.
function codexFile(d: string): string | null {
  for (const n of ['AGENTS.override.md', 'AGENTS.md']) {
    const p = join(d, n)
    if ('real' in readable(p)) return p
  }
  return null
}
for (const end of [...new Set(files.map(dirname))].filter((d) => codexFile(d))) {
  const dirs: string[] = []
  for (let d = end; ; d = dirname(d)) {
    dirs.unshift(d)
    if (d === root || dirname(d) === d) break
  }
  let total = 0
  const parts: string[] = []
  let cut: string | null = null
  for (const d of dirs) {
    const p = codexFile(d)
    if (!p) continue
    const size = statSync(p).size
    if (cut === null && total + size > codexCap) cut = rel(p)
    total += size
    parts.push(`${rel(p)} ${size}B`)
  }
  if (cut !== null) {
    add('error', codexFile(end)!, `Codex project-instruction chain is ${total} bytes, over the ${codexCap}-byte cap: Codex cuts ${cut} off at the cap and reads nothing after it (${parts.join(' + ')})`)
  }
}

// ---- output ----
const errors = findings.filter((x) => x.level === 'error').length
const warnings = findings.length - errors
if (asJson) {
  console.log(JSON.stringify({ root, files: files.map(rel), errors, warnings, findings }, null, 2))
} else {
  if (files.length === 0) {
    console.log(`No AGENTS.md / CLAUDE.md found under ${root}.`)
  } else {
    console.log(`Audited ${files.length} file(s) under ${root}: ${files.map(rel).join(', ')}`)
    for (const x of findings) {
      console.log(`${x.level === 'error' ? 'ERROR' : 'warn '} ${x.file}${x.line ? `:${x.line}` : ''}  ${x.message}`)
    }
    console.log(`${errors} error(s), ${warnings} warning(s).`)
  }
}
process.exit(errors > 0 ? 1 : 0)
