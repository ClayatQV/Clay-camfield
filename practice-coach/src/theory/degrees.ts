/**
 * What a note is over a chord, by name: degreeOf("B", "D7") = "13",
 * degreeOf("G", "Dm7") = "11", degreeOf("A♭", "G7") = "♭9". Chord tones use
 * the chord's own spelling; other notes are named the way players name them
 * over that kind of chord.
 */
import { chordToneLabel, parseChord, type Chord } from './chords.ts'
import { mod12, parseNote } from './notes.ts'

const TENSIONS: Record<Chord['kind'] | 'default', Record<number, string>> = {
  dom: { 1: '♭9', 2: '9', 3: '♯9', 5: '11', 6: '♯11', 8: '♭13', 9: '13', 11: '7' },
  maj: { 1: '♭9', 2: '9', 3: '♯9', 5: '11', 6: '♯11', 8: '♯5', 9: '13', 10: '♭7', 11: '7' },
  min: { 1: '♭9', 2: '9', 4: '3', 5: '11', 6: '♭5', 8: '♭13', 9: '13', 10: '♭7', 11: '7' },
  halfdim: { 1: '♭9', 2: '9', 4: '3', 5: '11', 7: '5', 8: '♭13', 9: '13', 11: '7' },
  dim: { 1: '♭9', 2: '9', 4: '3', 5: '11', 7: '5', 8: '♭13', 10: '♭7', 11: '7' },
  aug: { 1: '♭9', 2: '9', 3: '♯9', 5: '11', 6: '♯11', 7: '5', 9: '13', 10: '♭7' },
  sus: { 1: '♭9', 2: '9', 3: '♯9', 4: '3', 6: '♯11', 8: '♭13', 9: '13', 11: '7' },
  other: {},
  default: { 1: '♭9', 2: '9', 3: '♯9', 4: '3', 5: '11', 6: '♯11', 7: '5', 8: '♭13', 9: '13', 10: '♭7', 11: '7' },
}

export type Degree = { label: string; chordTone: boolean; semitones: number }

export function degreeOfPc(pc: number, chord: Chord): Degree {
  const semis = mod12(pc - chord.root.pc)
  const own = chordToneLabel(chord, pc)
  if (own) return { label: own, chordTone: true, semitones: semis }
  const table = TENSIONS[chord.kind]
  const label = table[semis] ?? TENSIONS.default[semis] ?? String(semis)
  return { label, chordTone: false, semitones: semis }
}

/** "13", "♭9", "3"…; null when the note or the chord does not parse. */
export function degreeOf(note: string, chordSymbol: string): string | null {
  const n = parseNote(note)
  const c = parseChord(chordSymbol)
  if (!n || !c) return null
  return degreeOfPc(n.pc, c).label
}
