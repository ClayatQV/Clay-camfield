/**
 * From what the ear heard to a chart: timed chord segments (the model) and beat
 * times (the beat tracker) become bars, the bars get a downbeat, a key, and
 * sections that repeat, and the result is chart text the song sheet renders
 * ("| C | % | F | G7 |", names, which the sheet shows as numbers in any key).
 * Pure functions, so every step is unit-testable.
 */
import type { ChordSegment } from './chordModel'

export type BarChord = {
  start: number
  end: number
  /** chord names as the sheet writes them ("Bb-7", "F7", "N.C."), one or two per bar */
  chords: string[]
  /** share of the bar the chosen chord(s) covered, 0..1 */
  confidence: number
}
export type ChartSection = { label: string; bars: string; startBar: number; count: number }
export type AudioChart = {
  key: string
  tempo: number
  meter: 3 | 4
  bars: BarChord[]
  sections: ChartSection[]
  form: string[]
  /** mean bar confidence, 0..1 */
  confidence: number
  /** seconds of audio before the first downbeat */
  pickup: number
}

/* ---------------- chord labels ---------------- */

const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm'])
/** model quality → how Clay writes it */
const QUALITY: Record<string, string> = { maj: '', min: '-', '7': '7', maj7: 'Δ', min7: '-7', dim: '°', dim7: '°7', hdim7: 'ø', aug: '+', sus2: 'sus2', sus4: 'sus4', maj6: '6', min6: '-6', minmaj7: '-Δ' }

export type Chord = { pc: number; quality: string }
/** "F#:min7" → { pc: 6, quality: 'min7' }; "G" → maj; N and X → null. */
export function parseLabel(label: string): Chord | null {
  if (label === 'N' || label === 'X') return null
  const [root, q = 'maj'] = label.split(':')
  const m = root.match(/^([A-G])(#|b)?$/)
  if (!m) return null
  return { pc: (PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12, quality: q }
}
const useFlats = (key: string) => FLAT_KEYS.has(key) || /b/.test(key)
export function chordName(c: Chord, key: string): string {
  return (useFlats(key) ? FLAT : SHARP)[c.pc] + (QUALITY[c.quality] ?? c.quality)
}
const sameChord = (a: Chord | null, b: Chord | null) => (!a && !b) || (!!a && !!b && a.pc === b.pc && a.quality === b.quality)

/* ---------------- key ---------------- */

const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11]
const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10]
const isMinorQ = (q: string) => /^min/.test(q)
const isMajorQ = (q: string) => /^(maj|7|sus|aug)/.test(q)
const isDimQ = (q: string) => /dim/.test(q)

/** How well one chord sits in a key: 1 for the diatonic chord on that degree, part marks for common borrowings. */
function fit(c: Chord, root: number, minor: boolean): number {
  const d = (c.pc - root + 12) % 12
  if (!minor) {
    const i = MAJOR_SCALE.indexOf(d)
    if (i >= 0) {
      const want = i === 6 ? 'dim' : [1, 2, 5].includes(i) ? 'min' : 'maj'
      if (want === 'dim' && isDimQ(c.quality)) return 1
      if (want === 'min' && isMinorQ(c.quality)) return 1
      if (want === 'maj' && isMajorQ(c.quality)) return 1
      // I7 / IV7 blues, II7 (V of V), iv minor
      if (i === 0 && c.quality === '7') return 0.7
      if (i === 3 && c.quality === '7') return 0.7
      if (i === 1 && c.quality === '7') return 0.5
      if (i === 3 && isMinorQ(c.quality)) return 0.5
      return 0.35
    }
    if (d === 10 && isMajorQ(c.quality)) return 0.5 // bVII
    if (d === 8 && isMajorQ(c.quality)) return 0.35 // bVI
    if (d === 3 && isMajorQ(c.quality)) return 0.3 // bIII
    return 0
  }
  const i = MINOR_SCALE.indexOf(d)
  if (i >= 0) {
    const want = i === 1 ? 'dim' : [0, 3, 4].includes(i) ? 'min' : 'maj'
    if (want === 'dim' && isDimQ(c.quality)) return 1
    if (want === 'min' && isMinorQ(c.quality)) return 1
    if (want === 'maj' && isMajorQ(c.quality)) return 1
    if (i === 4 && isMajorQ(c.quality)) return 1 // V7 in minor
    return 0.35
  }
  if (d === 11 && isDimQ(c.quality)) return 0.6 // vii° leading tone
  if (d === 9 && isMajorQ(c.quality)) return 0.3 // IV major (dorian)
  return 0
}

/** Pick the key from how long each chord sounded, with a bonus for starting and ending on the tonic. */
export function estimateKey(segs: ChordSegment[]): { key: string; score: number } {
  const chords = segs.map((s) => ({ c: parseLabel(s.label), dur: s.end - s.start })).filter((x) => x.c) as { c: Chord; dur: number }[]
  if (!chords.length) return { key: 'C', score: 0 }
  const total = chords.reduce((a, x) => a + x.dur, 0)
  const first = chords[0].c
  const last = chords[chords.length - 1].c
  let best = { key: 'C', score: -1 }
  for (let root = 0; root < 12; root++) {
    for (const minor of [false, true]) {
      let s = 0
      for (const x of chords) s += x.dur * fit(x.c, root, minor)
      const tonic = (c: Chord) => c.pc === root && (minor ? isMinorQ(c.quality) : isMajorQ(c.quality))
      if (tonic(last)) s += 0.08 * total
      if (tonic(first)) s += 0.04 * total
      const name = minor ? MINOR_KEYS[root] : MAJOR_KEYS[root]
      if (s > best.score) best = { key: name, score: s }
    }
  }
  return { key: best.key, score: best.score / total }
}
const MAJOR_KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const MINOR_KEYS = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm']

/* ---------------- tempo check ---------------- */

/**
 * Beat trackers sometimes lock onto 4/3 or 3/2 of the real pulse (shuffles and
 * 12/8 feels do it most). Chords change on beats, so the pulse that makes the
 * chord durations whole numbers of beats is the one to trust. Returns the
 * tempo to use and how much better it fits than the tracker's.
 */
export function tempoCheck(segs: ChordSegment[], bpm: number): { bpm: number; ratio: number; fit: number; trackedFit: number } {
  const ratios = [1, 1 / 2, 2, 2 / 3, 3 / 4, 4 / 3, 3 / 2]
  const durs: number[] = []
  let prev: Chord | null = null
  for (const s of segs) {
    const c = parseLabel(s.label)
    if (!c) continue
    const d = s.end - s.start
    if (sameChord(c, prev) && durs.length) durs[durs.length - 1] += d
    else durs.push(d)
    prev = c
  }
  const score = (period: number) => {
    let num = 0
    let den = 0
    for (const d of durs) {
      if (d < period * 0.5) continue
      const w = Math.min(d, 4 * period)
      const x = d / period
      num += w * (1 - 2 * Math.abs(x - Math.round(x)))
      den += w
    }
    return den ? num / den : 0
  }
  const tracked = score(60 / bpm)
  let best = { ratio: 1, fit: tracked }
  for (const r of ratios) {
    const fit = score(60 / (bpm * r))
    if (fit > best.fit) best = { ratio: r, fit }
  }
  // Only overrule the tracker when the other pulse fits well in its own right and clearly better.
  if (best.ratio !== 1 && !(best.fit >= 0.72 && best.fit - tracked >= 0.12)) best = { ratio: 1, fit: tracked }
  return { bpm: bpm * best.ratio, ratio: best.ratio, fit: best.fit, trackedFit: tracked }
}

/* ---------------- downbeats ---------------- */

/** Where chord changes land relative to the beats decides the meter (3 or 4) and which beat is "1". */
export function findDownbeats(beats: number[], segs: ChordSegment[]): { meter: 3 | 4; phase: number; sharpness: number } {
  if (beats.length < 8) return { meter: 4, phase: 0, sharpness: 0 }
  const period = medianDiff(beats)
  const votes: Record<3 | 4, number[]> = { 3: [0, 0, 0], 4: [0, 0, 0, 0] }
  let prev: Chord | null = null
  for (const s of segs) {
    const c = parseLabel(s.label)
    const dur = s.end - s.start
    if (c && !sameChord(c, prev) && dur >= period * 0.4) {
      const i = nearestIndex(beats, s.start)
      if (Math.abs(beats[i] - s.start) < period * 0.35) {
        const w = Math.min(dur, period * 2)
        votes[4][i % 4] += w
        votes[3][i % 3] += w
      }
    }
    if (c) prev = c
  }
  const pick = (m: 3 | 4) => {
    const v = votes[m]
    const total = v.reduce((a, b) => a + b, 0) || 1
    let phase = 0
    for (let i = 1; i < m; i++) if (v[i] > v[phase]) phase = i
    const share = v[phase] / total
    return { phase, sharpness: (share - 1 / m) / (1 - 1 / m) }
  }
  const four = pick(4)
  const three = pick(3)
  // 4/4 unless 3 is clearly sharper (most of Clay's material is in 4; 12/8 ballads track as 4 too)
  if (three.sharpness > four.sharpness + 0.2) return { meter: 3, ...three }
  return { meter: 4, ...four }
}

function medianDiff(xs: number[]): number {
  const d = xs.slice(1).map((x, i) => x - xs[i]).sort((a, b) => a - b)
  return d[Math.floor(d.length / 2)] || 0.5
}
function nearestIndex(sorted: number[], t: number): number {
  let lo = 0
  let hi = sorted.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (sorted[mid] < t) lo = mid + 1
    else hi = mid
  }
  if (lo > 0 && Math.abs(sorted[lo - 1] - t) < Math.abs(sorted[lo] - t)) return lo - 1
  return lo
}

/* ---------------- bars ---------------- */

/** Group beats into bars from the chosen downbeat; the last partial bar is dropped. */
export function barBoundaries(beats: number[], meter: number, phase: number): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = []
  const period = medianDiff(beats)
  // Trackers often miss the very first beat; if a bar's worth of time sits before the first downbeat, chart it too.
  const first = beats[phase] - meter * period
  if (first > -0.35 * period) out.push({ start: Math.max(0, first), end: beats[phase] })
  for (let i = phase; i + meter < beats.length; i += meter) out.push({ start: beats[i], end: beats[i + meter] })
  // one more bar if the beats run out right at the end
  const lastStart = phase + Math.floor((beats.length - 1 - phase) / meter) * meter
  if (lastStart + meter >= beats.length && lastStart < beats.length && lastStart > (out[out.length - 1]?.start ?? -1)) out.push({ start: beats[lastStart], end: beats[lastStart] + period * meter })
  return out
}

/** Chord families: the model flickers between a triad and its colours (G, GΔ, G6, Gsus); they vote together. */
export function family(q: string): 'maj' | 'min' | 'dom' | 'dim' | 'aug' {
  if (q === '7') return 'dom'
  if (/dim/.test(q)) return 'dim'
  if (q === 'aug') return 'aug'
  if (/^min/.test(q)) return 'min'
  return 'maj'
}
type Vote = { c: Chord | null; dur: number }
/**
 * How long each chord sounded in [start, end), pooled by root and family; the
 * family's chord is its plain triad unless one colour (Δ, 7, 6, sus) held more
 * than half of the family's time.
 */
function votesIn(segs: ChordSegment[], start: number, end: number): Vote[] {
  const fam = new Map<string, { pc: number; dur: number; byQ: Map<string, number> }>()
  let none = 0
  for (const s of segs) {
    const o = Math.min(s.end, end) - Math.max(s.start, start)
    if (o <= 0) continue
    const c = parseLabel(s.label)
    if (!c) {
      none += o
      continue
    }
    const k = `${c.pc}:${family(c.quality)}`
    const f = fam.get(k) ?? { pc: c.pc, dur: 0, byQ: new Map() }
    f.dur += o
    f.byQ.set(c.quality, (f.byQ.get(c.quality) ?? 0) + o)
    fam.set(k, f)
  }
  const out: Vote[] = []
  for (const [k, f] of fam) {
    const plain = k.endsWith(':min') ? 'min' : k.endsWith(':dom') ? '7' : k.endsWith(':dim') ? 'dim' : k.endsWith(':aug') ? 'aug' : 'maj'
    let quality = plain
    for (const [q, d] of f.byQ) if (q !== plain && d > f.dur / 2 && d > (f.byQ.get(quality) ?? 0)) quality = q
    out.push({ c: { pc: f.pc, quality }, dur: f.dur })
  }
  if (none > 0) out.push({ c: null, dur: none })
  return out.sort((a, b) => b.dur - a.dur)
}

/** The chord(s) of one bar by how long each sounded; two chords when the bar splits in the middle. */
export function barChord(segs: ChordSegment[], start: number, end: number, key: string): { chords: string[]; confidence: number } {
  const len = end - start
  const votes = votesIn(segs, start, end)
  const sounding = votes.filter((v) => v.c)
  const heard = sounding.reduce((a, v) => a + v.dur, 0)
  if (!sounding.length || heard < len * 0.3) return { chords: ['N.C.'], confidence: votes[0] ? votes[0].dur / len : 0 }
  const top = sounding[0]
  if (top.dur / heard >= 0.72 || sounding.length === 1) return { chords: [chordName(top.c!, key)], confidence: top.dur / len }
  const mid = start + len / 2
  const a = votesIn(segs, start, mid).filter((v) => v.c)[0]
  const b = votesIn(segs, mid, end).filter((v) => v.c)[0]
  if (a && b && !sameChord(a.c, b.c)) {
    return { chords: [chordName(a.c!, key), chordName(b.c!, key)], confidence: (a.dur + b.dur) / len }
  }
  return { chords: [chordName(top.c!, key)], confidence: top.dur / len }
}

/* ---------------- sections ---------------- */

const sig = (b: BarChord) => b.chords.join(' ')
const root = (name: string) => name.match(/^[A-G](#|b)?/)?.[0] ?? name
/** 1 for the same bar, 0.8 for the same roots with other colours, 0.5 when only the first chord's root agrees. */
function barSimilarity(a: BarChord, b: BarChord): number {
  if (sig(a) === sig(b)) return 1
  const ra = a.chords.map(root)
  const rb = b.chords.map(root)
  if (ra.length === rb.length && ra.every((r, i) => r === rb[i])) return 0.8
  return ra[0] === rb[0] ? 0.5 : 0
}
const blockMatch = (a: BarChord[], b: BarChord[]) => {
  if (a.length !== b.length) return false
  let score = 0
  for (let i = 0; i < a.length; i++) score += barSimilarity(a[i], b[i])
  return score / a.length >= 0.7
}

/**
 * Cut the bars into equal blocks (16, 12, 8 or 4 bars), the longest length at
 * which blocks repeat; leftover bars become the ending. Sections are "Part 1",
 * "Part 2"… in order of appearance (not letters: B and C mean Bridge and
 * Chorus on the sheet); the coach renames them later from the lyrics.
 */
export function findSections(bars: BarChord[]): { sections: ChartSection[]; form: string[] } {
  if (!bars.length) return { sections: [], form: [] }
  // The longest block length at which every distinct block appears twice on average.
  let size = Math.min(bars.length, 8)
  for (const cand of [16, 12, 8, 4]) {
    const n = Math.floor(bars.length / cand)
    if (n < 2) continue
    const blocks = Array.from({ length: n }, (_, i) => bars.slice(i * cand, (i + 1) * cand))
    const distinct: BarChord[][] = []
    for (const b of blocks) if (!distinct.some((d) => blockMatch(d, b))) distinct.push(b)
    if (distinct.length * 2 <= n) {
      size = cand
      break
    }
  }
  const sections: ChartSection[] = []
  const form: string[] = []
  let i = 0
  for (; i + size <= bars.length; i += size) {
    const block = bars.slice(i, i + size)
    let found = sections.find((s) => blockMatch(bars.slice(s.startBar, s.startBar + s.count), block))
    if (!found) {
      found = { label: `Part ${sections.length + 1}`, bars: barsText(block), startBar: i, count: size }
      sections.push(found)
    }
    form.push(found.label)
  }
  if (i < bars.length) {
    const tail = bars.slice(i)
    sections.push({ label: 'Ending', bars: barsText(tail), startBar: i, count: tail.length })
    form.push('Ending')
  }
  return { sections, form }
}

/** Bars as chart text: "| C | % | F G7 | N.C. |". */
export function barsText(bars: BarChord[]): string {
  const cells: string[] = []
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i]
    cells.push(i > 0 && sig(bars[i - 1]) === sig(b) && b.chords[0] !== 'N.C.' ? '%' : sig(b))
  }
  return `| ${cells.join(' | ')} |`
}

/* ---------------- all together ---------------- */

export function buildChart(segs: ChordSegment[], beats: number[], bpm: number): AudioChart {
  const { key } = estimateKey(segs)
  const { meter, phase } = findDownbeats(beats, segs)
  const bounds = barBoundaries(beats, meter, phase)
  const bars: BarChord[] = bounds.map((b) => ({ start: b.start, end: b.end, ...barChord(segs, b.start, b.end, key) }))
  // Trim silent bars at both ends
  while (bars.length && bars[0].chords[0] === 'N.C.') bars.shift()
  while (bars.length && bars[bars.length - 1].chords[0] === 'N.C.') bars.pop()
  const { sections, form } = findSections(bars)
  const confidence = bars.length ? bars.reduce((a, b) => a + b.confidence, 0) / bars.length : 0
  return { key, tempo: Math.round(bpm), meter, bars, sections, form, confidence, pickup: bars[0]?.start ?? 0 }
}
