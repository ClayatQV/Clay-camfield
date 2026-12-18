/**
 * The Diminished module's facts, computed: the °7 that sits on the 3rd of any
 * V7 is that V7♭9 without its root; only three °7 chords exist; the half-whole
 * scale over a dominant equals the whole-half scale a half step above.
 */
import { chordNotes, parseChord, type Chord } from './chords.ts'
import { noteName, samePcs } from './notes.ts'

const KEY_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']
import { scale, type Scale } from './scales.ts'

/** G7 → B°7 (B D F A♭). Any dominant-kind symbol works ("G7", "G9", "G7♭9", "G13"). Null for a non-dominant. */
export function diminishedFor(dominant: string): Chord | null {
  const c = parseChord(dominant)
  if (!c || c.kind !== 'dom') return null
  const third = c.tones.find((t) => t.degree === '3')
  if (!third) return null
  return parseChord(noteName(third.note) + '°7')
}

/** The four spellings of one °7 sound: B°7 = D°7 = F°7 = A♭°7. Starts from the given one. */
export function dim7Equivalents(dim7: Chord): Chord[] {
  return dim7.tones.map((t) => parseChord(noteName(t.note) + '°7')!)
}

/** The dominant 7♭9 chords a °7 stands in for: B°7 = rootless G7♭9, B♭7♭9, D♭7♭9, E7♭9 (each tone is the 3rd of one). */
export function dominantsFor(dim7: Chord): Chord[] {
  return dim7.tones.map((t) => parseChord(KEY_NAMES[(t.note.pc - 4 + 12) % 12] + '7♭9')!)
}

/** Does this °7 equal that dominant's 7♭9 without its root? */
export function isRootless7b9(dim7: Chord, dominant: string): boolean {
  const d = parseChord(dominant)
  if (!d || d.kind !== 'dom') return false
  const sevenFlatNine = parseChord(noteName(d.root) + '7b9')!
  const rootless = sevenFlatNine.tones.filter((t) => t.degree !== '1').map((t) => t.note.pc)
  return samePcs(rootless, dim7.tones.map((t) => t.note.pc))
}

/** The half-whole scale over a dominant (G7 → G half-whole), the scale that holds its °7 and ♭9. */
export function halfWholeFor(dominant: string): Scale | null {
  const c = parseChord(dominant)
  if (!c || c.kind !== 'dom') return null
  return scale(c.root, 'hwdim')
}

/** The whole-half scale a half step above a dominant has the same notes as its half-whole: G half-whole = A♭ whole-half. */
export function wholeHalfTwin(dominant: string): Scale | null {
  const hw = halfWholeFor(dominant)
  if (!hw) return null
  const up = KEY_NAMES[(hw.root.pc + 1) % 12]
  return scale(up, 'whdim')
}

/** The three °7 families by pitch-class set, named from C, C♯ and D. */
export const DIM7_FAMILIES = ['C°7', 'C♯°7', 'D°7'].map((s) => parseChord(s)!)
export function dim7Family(chord: Chord): Chord | null {
  return DIM7_FAMILIES.find((f) => samePcs(f.tones.map((t) => t.note.pc), chord.tones.map((t) => t.note.pc))) ?? null
}

/** For every V7 in a progression, the °7 to play: "Dm7 G7 | Em7 A7" → [{ over: 'G7', play: 'B°7', notes: 'B D F A♭' }, …]. */
export function dim7Map(progression: string): { over: string; play: string; notes: string }[] {
  const out: { over: string; play: string; notes: string }[] = []
  for (const sym of progression.split(/[\s|]+/).filter(Boolean)) {
    const d = diminishedFor(sym)
    if (d) out.push({ over: sym, play: noteName(d.root) + '°7', notes: chordNotes(d).join(' ') })
  }
  return out
}
