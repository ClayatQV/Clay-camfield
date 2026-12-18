/**
 * Offline lick generator (v0.2 §3).  `npm run generate:licks -- diminished`
 *
 * Calls the deployed `generate-licks` route (the key lives in Vercel; this
 * machine holds none), re-runs the validators from src/theory on everything
 * that comes back, asks for repairs up to 3 times, asks the coach for the
 * one-line words from the computed facts only, and writes
 * src/content/generated/<concept>.json. Logs the pass/fail rate.
 *
 * Env: APP_URL (default the live site), PASS (the app passcode; when unset the
 * request goes without one, for a machine whose proxy adds it).
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Lick, LickNote, StyleTag } from '../src/content/types.js'
import { validate, type LickIn } from '../src/theory/licks.js'

const concept = process.argv[2]
if (concept !== 'diminished') {
  console.error('usage: npm run generate:licks -- diminished')
  process.exit(2)
}
const APP_URL = process.env.APP_URL ?? 'https://ai-guitar-coach-pi.vercel.app'
const PASS = process.env.PASS
const WANT_LICKS = Number(process.env.LICKS ?? 10)
const WANT_DEMOS = Number(process.env.DEMOS ?? 3)
const MAX_TRIES = 3

const FRAMES = [
  { id: 'V-I', chords: [{ symbol: 'G7', start: 0, beats: 4 }, { symbol: 'Cmaj7', start: 4, beats: 4 }] },
  { id: 'ii-V-I', chords: [{ symbol: 'Dm7', start: 0, beats: 2 }, { symbol: 'G7', start: 2, beats: 2 }, { symbol: 'Cmaj7', start: 4, beats: 4 }] },
  { id: 'static', chords: [{ symbol: 'G7', start: 0, beats: 4 }, { symbol: 'G7', start: 4, beats: 4 }] },
]
const STYLES: StyleTag[] = ['Benson', 'Wes', 'soul', 'bebop', 'blues', 'gospel', 'melody']

type Gen = {
  title: string
  styleTag: StyleTag
  frame: (typeof FRAMES)[number]
  tempo: number
  notes: { string: number; fret: number; start: number; duration: number; bend: number | null; tech: string | null }[]
  validation: { ok: boolean; checks: { name: string; ok: boolean; detail: string }[] }
  analysis: { start: number; note: string; chord: string; degree: string; chordTone: boolean }[]
  summary: string
  jobs: Lick['jobs']
  level: 1 | 2 | 3
  signature: string
}

async function call<T>(body: unknown): Promise<T> {
  const res = await fetch(`${APP_URL}/api/generate-licks`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(PASS ? { 'x-passcode': PASS } : {}) },
    body: JSON.stringify(body),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`)
  return JSON.parse(text) as T
}

const toIn = (g: Gen): LickIn => ({ chords: g.frame.chords, notes: g.notes.map((n) => ({ string: n.string, fret: n.fret, start: n.start, duration: n.duration, bend: n.bend ?? undefined })) })

const stats = { asked: 0, returned: 0, passedFirst: 0, repaired: 0, dropped: 0, calls: 0, seconds: 0 }
const t0 = Date.now()
const log = (s: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s] ${s}`)

const have: string[] = []
const titles = new Set<string>()

/** The styles with the fewest kept licks come first, so every style gets a turn. */
function nextStyles(kept: Gen[], styles: StyleTag[], n: number): StyleTag[] {
  const counts = new Map(styles.map((s) => [s, kept.filter((k) => k.styleTag === s).length]))
  return [...styles].sort((a, b) => counts.get(a)! - counts.get(b)!).slice(0, n)
}

async function gather(kind: 'demo' | 'lick', want: number, styles: StyleTag[], avoid: Set<string>): Promise<Gen[]> {
  const kept: Gen[] = []
  let round = 0
  while (kept.length < want && round < 6) {
    round++
    const count = Math.min(kind === 'lick' ? 4 : 3, want - kept.length)
    const pick = kind === 'lick' ? nextStyles(kept, styles, count) : styles
    log(`${kind}s: asking for ${count} (round ${round}) · ${pick.join(', ')}`)
    stats.asked += count
    stats.calls++
    const { licks } = await call<{ licks: Gen[] }>({ mode: 'write', concept, kind, frames: FRAMES, styles: pick, count, avoid: [...avoid], have, note: null })
    stats.returned += licks.length
    for (const g of licks) {
      if (kept.length >= want) break
      // trust nothing: validate here too
      const local = validate(toIn(g))
      let cur: Gen = { ...g, validation: local }
      if (avoid.has(cur.signature)) {
        log(`  ✗ "${cur.title}" repeats a kept line, dropped`)
        stats.dropped++
        continue
      }
      if (titles.has(cur.title.trim().toLowerCase())) {
        log(`  ✗ "${cur.title}" repeats a kept title, dropped`)
        stats.dropped++
        continue
      }
      let tries = 0
      while (!cur.validation.ok && tries < MAX_TRIES - 1) {
        tries++
        const problems = cur.validation.checks.filter((c) => !c.ok).map((c) => `${c.name}: ${c.detail}`)
        log(`  ↻ "${cur.title}" failed (${problems.join(' | ')}); repair ${tries}`)
        stats.calls++
        const rep = await call<{ licks: Gen[] }>({ mode: 'repair', concept, kind, lick: { title: cur.title, styleTag: cur.styleTag, frame: cur.frame, tempo: cur.tempo, notes: cur.notes }, problems })
        if (!rep.licks[0]) break
        cur = { ...rep.licks[0], validation: validate(toIn(rep.licks[0])) }
      }
      if (cur.validation.ok) {
        if (tries === 0) stats.passedFirst++
        else stats.repaired++
        avoid.add(cur.signature)
        titles.add(cur.title.trim().toLowerCase())
        have.push(`${cur.title} (${cur.styleTag}, ${cur.frame.id}): ${cur.summary}; ${cur.jobs.join(', ')}`)
        kept.push(cur)
        log(`  ✓ "${cur.title}" (${cur.styleTag}, ${cur.frame.id}, level ${cur.level}) · ${cur.summary}`)
      } else {
        stats.dropped++
        log(`  ✗ "${cur.title}" dropped after ${MAX_TRIES} tries: ${cur.validation.checks.filter((c) => !c.ok).map((c) => c.detail).join(' | ')}`)
      }
    }
  }
  return kept
}

async function explain(kind: 'demo' | 'lick', gens: Gen[]): Promise<Lick[]> {
  const ids = gens.map((_, i) => `${concept}-${kind}-${String(i + 1).padStart(2, '0')}`)
  const payload = gens.map((g, i) => ({
    id: ids[i],
    title: g.title,
    styleTag: g.styleTag,
    frame: g.frame.id,
    tempo: g.tempo,
    facts: g.analysis.map((a) => {
      const n = g.notes.find((x) => x.start === a.start)
      const len = n ? `${n.duration} beat${n.duration === 1 ? '' : 's'}` : ''
      const tech = n?.bend ? `bent up ${n.bend} from ${a.note === 'A♭' ? 'G' : 'the fret below'}` : n?.tech ? n.tech : ''
      return `beat ${a.start + 1}: ${a.note} = ${a.degree} of ${a.chord}${a.chordTone ? '' : ' (tension)'}${len ? `, ${len}` : ''}${tech ? `, ${tech}` : ''}`
    }),
    summary: g.summary,
    jobs: g.jobs,
  }))
  stats.calls++
  const { explained } = await call<{ explained: { id: string; title: string; takeaway: string; technique: string }[] }>({ mode: 'explain', concept, licks: payload })
  return gens.map((g, i) => {
    const e = explained.find((x) => x.id === ids[i])
    const notes: LickNote[] = g.notes.map((n) => ({ string: n.string, fret: n.fret, start: n.start, duration: n.duration, ...(n.bend ? { bend: n.bend } : {}), ...(n.tech ? { tech: n.tech as LickNote['tech'] } : {}) }))
    return {
      id: ids[i],
      conceptId: concept,
      title: (e?.title || g.title).trim(),
      styleTag: g.styleTag,
      tempo: g.tempo,
      level: g.level,
      chords: g.frame.chords,
      notes,
      analysis: g.analysis,
      summary: g.summary,
      jobs: g.jobs,
      takeaway: e?.takeaway.trim() ?? '',
      technique: e?.technique.trim() ?? '',
      status: 'checked' as const,
      validation: g.validation,
    }
  })
}

const avoid = new Set<string>()
const demoGens = await gather('demo', WANT_DEMOS, ['melody'], avoid)
const lickGens = await gather('lick', WANT_LICKS, STYLES, avoid)
lickGens.sort((a, b) => a.level - b.level || a.notes.length - b.notes.length)
log(`explaining ${demoGens.length + lickGens.length} lines from the computed facts`)
const demos = await explain('demo', demoGens)
const licks = await explain('lick', lickGens)
stats.seconds = Math.round((Date.now() - t0) / 1000)

const here = dirname(fileURLToPath(import.meta.url))
const outDir = join(here, '..', 'src', 'content', 'generated')
mkdirSync(outDir, { recursive: true })
const out = { concept, generatedAt: new Date().toISOString(), frames: FRAMES, demos, licks, stats }
writeFileSync(join(outDir, `${concept}.json`), JSON.stringify(out, null, 2) + '\n')
const total = stats.passedFirst + stats.repaired + stats.dropped
log(`done: ${demos.length} demos, ${licks.length} licks kept · of ${total} judged: ${stats.passedFirst} passed first time, ${stats.repaired} after repair, ${stats.dropped} dropped · ${stats.calls} calls, ${stats.seconds}s`)
