/**
 * Chord notation for gig charts, the way Clay writes them: Nashville numbers
 * with jazz qualities ("1", "6-7", "4Δ", "b6Δ", "5 7(#9)", "1/3"), or chord
 * names ("CΔ", "D-7", "G7"). Charts are bars separated by "|", "%" repeats
 * the last bar, ":||" closes a repeat. Lyrics carry chords in [brackets].
 */
export type Degree = { acc: '' | 'b' | '#'; num: 1 | 2 | 3 | 4 | 5 | 6 | 7 }
export type ChordToken =
  | { kind: 'deg'; deg: Degree; quality: string; bass: Degree | null; raw: string }
  | { kind: 'name'; root: string; quality: string; bass: string | null; raw: string }
  | { kind: 'repeat'; raw: string } // % — same as the previous bar
  | { kind: 'text'; raw: string } // anything else ("lick", "hold", "N.C.")

export type Bar = { tokens: ChordToken[]; repeatStart: boolean; repeatEnd: boolean }

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm'])
const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']

/** "Cm", "C/Am", "Ab" → the tonic root for number math ("C", "C", "Ab"). */
export function keyRoot(key: string): string {
  const m = key.trim().match(/^([A-G])(#|b|♯|♭)?/)
  if (!m) return 'C'
  return m[1] + (m[2] === '♯' ? '#' : m[2] === '♭' ? 'b' : (m[2] ?? ''))
}
export const isMinorKey = (key: string) => /^[A-G](#|b)?m\b|minor/i.test(key.trim()) && !/\//.test(key)

function rootPc(root: string): number {
  const m = root.match(/^([A-G])(#|b)?$/)
  if (!m) return 0
  return (PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12
}

const normQuality = (q: string) =>
  q
    .replace(/♭/g, 'b')
    .replace(/♯/g, '#')
    .replace(/^maj7/, 'Δ')
    .replace(/^ma7/, 'Δ')
    .replace(/^M7/, 'Δ')
    .replace(/^maj/, 'Δ')
    .replace(/^min7/, '-7')
    .replace(/^m7b5/, 'ø')
    .replace(/^min/, '-')
    .replace(/^m(?=\d|$|\()/, '-')
    .replace(/^dim7/, '°7')
    .replace(/^dim/, '°')
    .replace(/^o7/, '°7')
    .replace(/^o(?=\b|$)/, '°')
    .replace(/^half-dim/, 'ø')

const DEG_RE = /^(b|#|♭|♯)?([1-7])(.*)$/
const NAME_RE = /^([A-G])(#|b|♯|♭)?(.*)$/

function splitBass(rest: string): { quality: string; bass: string | null } {
  const i = rest.lastIndexOf('/')
  if (i < 0) return { quality: rest, bass: null }
  const b = rest.slice(i + 1)
  if (/^(b|#)?[1-7]$|^[A-G](#|b)?$/.test(b)) return { quality: rest.slice(0, i), bass: b }
  return { quality: rest, bass: null }
}

export function parseToken(raw: string): ChordToken {
  const t = raw.trim()
  if (!t) return { kind: 'text', raw: '' }
  if (t === '%' || t === './.' || t === '𝄎') return { kind: 'repeat', raw: t }
  const d = t.match(DEG_RE)
  if (d) {
    const { quality, bass } = splitBass(d[3])
    return {
      kind: 'deg',
      deg: { acc: d[1] === '♭' ? 'b' : d[1] === '♯' ? '#' : ((d[1] ?? '') as Degree['acc']), num: Number(d[2]) as Degree['num'] },
      quality: normQuality(quality),
      bass: bass ? parseDegree(bass) : null,
      raw: t,
    }
  }
  const n = t.match(NAME_RE)
  if (n) {
    // a chord name, not a word like "Bridge", "Gtr" or "Form": a lowercase run after the letter must be a quality word
    const { quality, bass } = splitBass(n[3])
    if (!/^[a-z]/.test(quality) || /^(maj|min|ma(?=\d)|mi(?=\d)|m(?=\d|$|\(|\/)|dim|sus|add|aug|alt|o(?=\d|$))/.test(quality)) {
      const root = n[1] + (n[2] === '♯' ? '#' : n[2] === '♭' ? 'b' : (n[2] ?? ''))
      return { kind: 'name', root, quality: normQuality(quality), bass, raw: t }
    }
  }
  return { kind: 'text', raw: t }
}

function parseDegree(s: string): Degree | null {
  const m = s.match(/^(b|#)?([1-7])$/)
  return m ? { acc: (m[1] ?? '') as Degree['acc'], num: Number(m[2]) as Degree['num'] } : null
}

/** "| 1 | % | 4 5 :|| 2-7 |" → bars. Leading/trailing pipes optional. */
export function parseBars(text: string): Bar[] {
  const bars: Bar[] = []
  let s = text.replace(/\s+/g, ' ').trim()
  if (!s) return bars
  // normalise repeat marks into bar separators with flags
  s = s.replace(/\|\|:/g, ' |STARTREP ').replace(/:\|\|/g, ' ENDREP| ').replace(/:\|/g, ' ENDREP| ').replace(/\|\|/g, ' | ')
  const chunks = s.split('|')
  let startNext = false
  for (let raw of chunks) {
    raw = raw.trim()
    if (!raw) continue
    let repeatStart = startNext
    let repeatEnd = false
    startNext = false
    if (raw.startsWith('STARTREP')) {
      repeatStart = true
      raw = raw.slice(8).trim()
    }
    if (raw.endsWith('ENDREP')) {
      repeatEnd = true
      raw = raw.slice(0, -6).trim()
    }
    if (!raw) {
      if (repeatStart) startNext = true
      continue
    }
    const tokens = raw.split(' ').filter(Boolean).map(parseToken)
    bars.push({ tokens, repeatStart, repeatEnd })
  }
  return bars
}

/* ---------------- transposition ---------------- */

function degreePc(d: Degree, key: string): number {
  return (rootPc(keyRoot(key)) + MAJOR[d.num - 1] + (d.acc === 'b' ? -1 : d.acc === '#' ? 1 : 0) + 12) % 12
}

function spell(pc: number, key: string): string {
  const flats = FLAT_KEYS.has(keyRoot(key)) || FLAT_KEYS.has(key.trim()) || /b$/.test(keyRoot(key))
  return (flats ? FLAT_NAMES : SHARP_NAMES)[((pc % 12) + 12) % 12]
}

/** A note name in this key → a degree ("Eb" in C → b3). Prefers flats for non-diatonic notes, #4 for the Lydian note. */
export function degreeOf(root: string, key: string): Degree {
  const diff = (rootPc(root) - rootPc(keyRoot(key)) + 12) % 12
  const i = MAJOR.indexOf(diff)
  if (i >= 0) return { acc: '', num: (i + 1) as Degree['num'] }
  if (diff === 6) return { acc: '#', num: 4 }
  const up = MAJOR.indexOf(diff + 1)
  return { acc: 'b', num: ((up >= 0 ? up : 0) + 1) as Degree['num'] }
}

export type Notation = 'numbers' | 'names'

/** Render a token as numbers or names in a key. Degrees stay degrees in numbers mode; names convert both ways. */
export function renderToken(t: ChordToken, key: string, mode: Notation): string {
  if (t.kind === 'repeat') return '𝄎'
  if (t.kind === 'text') return t.raw
  if (mode === 'numbers') {
    if (t.kind === 'deg') return `${t.deg.acc}${t.deg.num}${t.quality}${t.bass ? '/' + t.bass.acc + t.bass.num : ''}`
    const d = degreeOf(t.root, key)
    const b = t.bass ? (/^[A-G]/.test(t.bass) ? degreeOf(t.bass, key) : parseDegree(t.bass)) : null
    return `${d.acc}${d.num}${t.quality}${b ? '/' + b.acc + b.num : ''}`
  }
  if (t.kind === 'name') return `${spell(rootPc(t.root), key)}${t.quality}${t.bass ? '/' + (/^[A-G]/.test(t.bass) ? spell(rootPc(t.bass), key) : spell(degreePc(parseDegree(t.bass)!, key), key)) : ''}`
  return `${spell(degreePc(t.deg, key), key)}${t.quality}${t.bass ? '/' + spell(degreePc(t.bass, key), key) : ''}`
}

/* ---------------- lyrics with [chords] ---------------- */

export type LyricSegment = { chord: ChordToken | null; text: string }

/** "[1]Sittin' in the [4]morning sun" → segments; a chord with no following text still renders. */
export function parseLyricLine(line: string): LyricSegment[] {
  const out: LyricSegment[] = []
  const re = /\[([^\]]+)\]/g
  let last = 0
  let m: RegExpExecArray | null
  let pending: ChordToken | null = null
  while ((m = re.exec(line))) {
    const text = line.slice(last, m.index)
    if (text || pending) out.push({ chord: pending, text })
    pending = parseToken(m[1])
    last = m.index + m[0].length
  }
  const tail = line.slice(last)
  if (tail || pending) out.push({ chord: pending, text: tail })
  return out.length ? out : [{ chord: null, text: line }]
}

/** Lyrics without the [chords], for a plain lyric sheet. */
export const stripChords = (lyrics: string) => lyrics.replace(/\[[^\]]+\]/g, '')

/** Convert every chord in a lyric/bars string between numbers and names (for "write this chart in names"). */
export function convertChords(text: string, key: string, mode: Notation): string {
  return text.replace(/\[([^\]]+)\]/g, (_, c) => `[${renderToken(parseToken(c), key, mode)}]`)
}

/** All 12 keys for a key picker, spelled the common way. */
export const KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

/** Transpose a key name by semitones ("G" + 2 → "A"; "Cm" + 3 → "Ebm"). */
export function transposeKey(key: string, semis: number): string {
  const root = keyRoot(key)
  const rest = key.trim().slice(root.length)
  const pc = (rootPc(root) + semis + 120) % 12
  return (FLAT_KEYS.has(key.trim()) || /b$/.test(root) ? FLAT_NAMES : SHARP_NAMES)[pc] + rest
}

/* ---------------- display parts (main symbol + superscript quality) ---------------- */

export type TokenParts = { kind: ChordToken['kind']; main: string; sup: string; bass: string | null; raw: string }

/** "6-7" in C names → { main: "A", sup: "-7" }; "57(#9)" → { main: "5", sup: "7(#9)" }; "1/3" → bass "3". */
export function tokenParts(t: ChordToken, key: string, mode: Notation): TokenParts {
  if (t.kind === 'repeat' || t.kind === 'text') return { kind: t.kind, main: t.kind === 'repeat' ? '%' : t.raw, sup: '', bass: null, raw: t.raw }
  const full = renderToken(t, key, mode)
  const slash = full.lastIndexOf('/')
  const body = slash > 0 ? full.slice(0, slash) : full
  const bass = slash > 0 ? full.slice(slash + 1) : null
  const m = body.match(/^((?:b|#)?[1-7]|[A-G](?:#|b)?)(.*)$/)
  return { kind: t.kind, main: m ? m[1] : body, sup: m ? m[2] : '', bass, raw: t.raw }
}

/** Full section names for display: V → Verse, Pre → Pre-Chorus, C2 → Chorus 2 … */
export function sectionName(label: string): string {
  const m = label.trim().match(/^([A-Za-z/]+)\s*(\d*)$/)
  if (!m) return label
  const map: Record<string, string> = { i: 'Intro', v: 'Verse', pre: 'Pre-Chorus', pc: 'Post-Chorus', c: 'Chorus', b: 'Bridge', out: 'Outro', tag: 'Tag', solo: 'Solo', vamp: 'Vamp', int: 'Interlude', inst: 'Instrumental', form: 'Form', hook: 'Hook', turn: 'Turnaround', end: 'Ending' }
  const base = map[m[1].toLowerCase()] ?? label.replace(/\d+$/, '').trim()
  return m[2] ? `${base} ${m[2]}` : base
}

/* ---------------- chords over lyric lines ---------------- */

/**
 * Spread a section's bars over its lyric lines when no chord has been placed
 * on the words: more bars than lines → each line takes a run of bars (the
 * early lines take the extra one); more lines than bars → one bar per line,
 * cycling (a repeated progression). An estimate until "Place chords" pins them.
 */
export function spreadBars<T>(bars: T[], lines: number): T[][] {
  if (lines <= 0) return []
  const n = bars.length
  if (!n) return Array.from({ length: lines }, () => [])
  if (lines >= n) return Array.from({ length: lines }, (_, i) => [bars[i % n]])
  const out: T[][] = []
  for (let i = 0; i < lines; i++) out.push(bars.slice(Math.round((i * n) / lines), Math.round(((i + 1) * n) / lines)))
  return out
}
