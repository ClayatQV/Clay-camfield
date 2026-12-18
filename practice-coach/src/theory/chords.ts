/**
 * Chord spelling from a symbol. A quality is a formula in degree tokens, so
 * each tone keeps its letter: B°7 = B D F A♭ (the ♭♭7 of B is A♭), C♯°7 = C♯ E G B♭.
 */
import { degreeLabel, degreeToken, mod12, noteAtDegree, noteName, parseNote, simplify, type Note, type Prefer } from './notes.js'

export type ChordKind = 'maj' | 'min' | 'dom' | 'dim' | 'halfdim' | 'aug' | 'sus' | 'other'
export type ChordTone = { degree: string; note: Note; semitones: number }
export type Chord = {
  symbol: string
  root: Note
  /** the quality as written after the root, normalized ("7", "m7", "°7", "maj7"…) */
  quality: string
  kind: ChordKind
  formula: string[]
  tones: ChordTone[]
  /** semitones above the root, mod 12, of every tone */
  pcs: number[]
  bass: Note | null
}

/** Formulas by normalized quality. Order matters for `kind` only where noted. */
const FORMULAS: Record<string, string> = {
  '': '1 3 5',
  m: '1 b3 5',
  dim: '1 b3 b5',
  aug: '1 3 #5',
  sus4: '1 4 5',
  sus2: '1 2 5',
  '5': '1 5',
  '6': '1 3 5 6',
  m6: '1 b3 5 6',
  '69': '1 3 5 6 9',
  m69: '1 b3 5 6 9',
  add9: '1 3 5 9',
  madd9: '1 b3 5 9',
  '7': '1 3 5 b7',
  maj7: '1 3 5 7',
  m7: '1 b3 5 b7',
  mMaj7: '1 b3 5 7',
  m7b5: '1 b3 b5 b7',
  dim7: '1 b3 b5 bb7',
  '7sus4': '1 4 5 b7',
  '7sus2': '1 2 5 b7',
  '9': '1 3 5 b7 9',
  maj9: '1 3 5 7 9',
  m9: '1 b3 5 b7 9',
  mMaj9: '1 b3 5 7 9',
  '9sus4': '1 4 5 b7 9',
  '11': '1 5 b7 9 11',
  m11: '1 b3 5 b7 9 11',
  '13': '1 3 5 b7 9 13',
  m13: '1 b3 5 b7 9 11 13',
  maj13: '1 3 5 7 9 13',
  '7b9': '1 3 5 b7 b9',
  '7#9': '1 3 5 b7 #9',
  '7#11': '1 3 5 b7 #11',
  '7b13': '1 3 b7 b13',
  '13b9': '1 3 b7 b9 13',
  '7b9b13': '1 3 b7 b9 b13',
  '7#9b13': '1 3 b7 #9 b13',
  '7alt': '1 3 b7 b9 #9 #11 b13',
  '7#5': '1 3 #5 b7',
  '7b5': '1 3 b5 b7',
  '7#5#9': '1 3 #5 b7 #9',
  '7#5b9': '1 3 #5 b7 b9',
  'maj7#11': '1 3 5 7 #11',
  'maj7#5': '1 3 #5 7',
  'maj9#11': '1 3 5 7 9 #11',
}

const ALIASES: Record<string, string> = {
  maj: '',
  M: '',
  major: '',
  min: 'm',
  mi: 'm',
  '-': 'm',
  minor: 'm',
  '°': 'dim',
  o: 'dim',
  '+': 'aug',
  sus: 'sus4',
  M7: 'maj7',
  ma7: 'maj7',
  Δ7: 'maj7',
  Δ: 'maj7',
  maj7s11: 'maj7#11',
  maj7s5: 'maj7#5',
  mi7: 'm7',
  min7: 'm7',
  '-7': 'm7',
  mmaj7: 'mMaj7',
  mM7: 'mMaj7',
  'm(maj7)': 'mMaj7',
  'min(maj7)': 'mMaj7',
  '-7b5': 'm7b5',
  ø7: 'm7b5',
  ø: 'm7b5',
  'half-dim': 'm7b5',
  '°7': 'dim7',
  o7: 'dim7',
  dom7: '7',
  '7sus': '7sus4',
  alt: '7alt',
  '7s9': '7#9',
  '7s11': '7#11',
  '7s5': '7#5',
  '9s11': 'maj9#11',
  '6/9': '69',
  'm6/9': 'm69',
}

const norm = (q: string) => {
  const raw = q.replace(/♭/g, 'b').replace(/♯/g, '#').replace(/\(|\)/g, '').replace(/\s+/g, '').trim()
  if (raw in FORMULAS) return raw
  if (raw in ALIASES) return ALIASES[raw]
  // "m7(b5)" came in as "m7b5" already; "maj7(#11)" as "maj7#11"; minor spelled "min9", "-9"
  const minor = raw.match(/^(?:min|mi|-)(.*)$/)
  if (minor && ('m' + minor[1]) in FORMULAS) return 'm' + minor[1]
  const dimx = raw.match(/^(?:°|o)(7?)$/)
  if (dimx) return dimx[1] ? 'dim7' : 'dim'
  return raw
}

function kindOf(q: string, formula: string[]): ChordKind {
  if (q === 'dim7' || q === 'dim') return 'dim'
  if (q === 'm7b5') return 'halfdim'
  if (q === 'aug' || q === 'maj7#5') return 'aug'
  if (formula.includes('4') && !formula.includes('3')) return 'sus'
  if (formula.includes('b3')) return 'min'
  if (formula.includes('b7')) return 'dom'
  if (formula.includes('3')) return 'maj'
  return 'other'
}

/** "G7", "C♯°7", "Dm7b5", "A♭maj7/C", "Bø7" → Chord, or null. */
export function parseChord(text: string): Chord | null {
  const s = text.trim()
  const m = s.match(/^([A-Ga-g][#♯b♭]?)([^/]*)(?:\/([A-Ga-g][#♯b♭]?))?$/)
  if (!m) return null
  const root = parseNote(m[1])
  if (!root) return null
  const quality = norm(m[2] ?? '')
  const f = FORMULAS[quality]
  if (f === undefined) return null
  const formula = f.split(' ')
  const tones: ChordTone[] = []
  for (const tok of formula) {
    const note = noteAtDegree(root, tok)
    const d = degreeToken(tok)
    if (!note || !d) return null
    tones.push({ degree: tok, note, semitones: d.semitones })
  }
  const bass = m[3] ? parseNote(m[3]) : null
  return { symbol: s, root, quality, kind: kindOf(quality, formula), formula, tones, pcs: [...new Set(tones.map((t) => mod12(t.semitones)))], bass }
}

/** The chord's own name for a pitch class ("♭7", "3", "♭9"), or null when it is not a chord tone. */
export function chordToneLabel(chord: Chord, pc: number): string | null {
  const t = chord.tones.find((x) => mod12(x.semitones) === mod12(pc - chord.root.pc))
  if (!t) return null
  return t.degree === 'bb7' ? '°7' : degreeLabel(t.degree)
}

export const isChordTone = (chord: Chord, pc: number) => chord.pcs.includes(mod12(pc - chord.root.pc))

/** Spelled tones for display: "B D F A♭". Strict spelling with `strict`, else the guitarist's respelling. */
export function chordNotes(chord: Chord, strict = false, prefer?: Prefer): string[] {
  const p: Prefer = prefer ?? (chord.root.acc < 0 || chord.root.letter === 'F' ? 'flat' : chord.root.acc > 0 ? 'sharp' : 'flat')
  return chord.tones.map((t) => noteName(strict ? t.note : simplify(t.note, p)))
}

/** The symbol with ♭/♯ as the player reads it: "Bb7" → "B♭7", "C#dim7" → "C♯°7", "Dm7b5" → "Dm7♭5". */
export function prettySymbol(symbol: string): string {
  const c = parseChord(symbol)
  if (!c) return symbol
  const q = c.quality === 'dim7' ? '°7' : c.quality === 'dim' ? '°' : c.quality === 'm7b5' ? 'ø7' : c.quality === 'aug' ? '+' : degreeLabel(c.quality)
  return noteName(c.root) + q + (c.bass ? '/' + noteName(c.bass) : '')
}
