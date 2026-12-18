/**
 * Transposition to all twelve keys. Roots are spelled the way the Fretboard
 * Lab names them (C D♭ D E♭ E F F♯ G A♭ A B♭ B) so a transposed chord or
 * progression opens in the Lab unchanged.
 */
import { parseChord } from './chords.js'
import { mod12, noteName, parseNote, spell, type Note, type Prefer } from './notes.js'

export const KEY_ROOTS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'] as const
export const keyRoot = (pc: number): Note => parseNote(KEY_ROOTS[mod12(pc)])!

/** A note moved by semitones, spelled plainly (flats unless the key root is sharp). */
export function transposePc(note: Note, semitones: number, prefer: Prefer = 'flat'): Note {
  return spell(note.pc + semitones, prefer)
}

/** "G7" + 3 → "B♭7"; "C♯°7" + 1 → "D°7". The quality text is kept as written. Unknown symbols come back unchanged. */
export function transposeChord(symbol: string, semitones: number, prefer?: Prefer): string {
  const c = parseChord(symbol)
  const m = symbol.trim().match(/^[A-Ga-g][#♯b♭]?([^/]*)(?:\/.*)?$/)
  if (!c || !m) return symbol
  const root = keyRoot(c.root.pc + semitones)
  const p: Prefer = prefer ?? (root.acc > 0 ? 'sharp' : 'flat')
  const bass = c.bass ? '/' + noteName(spell(c.bass.pc + semitones, p)) : ''
  return noteName(root) + m[1] + bass
}

/** Every chord symbol in a progression text ("Dm7 G7 | Cmaj7") moved by semitones; bars and spacing kept. */
export function transposeProgression(text: string, semitones: number): string {
  return text.replace(/[A-G][#♯b♭]?[^\s|/]*(?:\/[A-G][#♯b♭]?)?/g, (sym) => (parseChord(sym) ? transposeChord(sym, semitones) : sym))
}

/** The same thing in all twelve keys, starting from the given one, up by semitones. */
export function allKeys<T>(fn: (semitones: number, root: Note) => T, fromPc = 0): T[] {
  return Array.from({ length: 12 }, (_, i) => fn(i, keyRoot(fromPc + i)))
}
