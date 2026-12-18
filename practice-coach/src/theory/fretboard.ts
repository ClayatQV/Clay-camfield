/**
 * The guitar in standard tuning: string and fret to pitch and back, the
 * positions of a pitch class, fret span and playability checks for a line.
 * Strings are numbered as tabs read them: 1 = high E, 6 = low E.
 */
import { mod12, spell, type Note, type Prefer } from './notes.js'

/** MIDI number of each open string, index 1..6 (index 0 unused). */
export const OPEN_MIDI = [0, 64, 59, 55, 50, 45, 40] as const
export const STRINGS = [1, 2, 3, 4, 5, 6] as const
export type Position = { string: number; fret: number }
export type TabNote = Position & { start: number; duration: number }

export const midiAt = (p: Position) => OPEN_MIDI[p.string] + p.fret
export const pcAt = (p: Position) => mod12(midiAt(p))
export function noteAt(p: Position, prefer: Prefer = 'flat'): Note {
  return spell(midiAt(p), prefer)
}
export const octaveOf = (midi: number) => Math.floor(midi / 12) - 1

/** Every place a pitch class sits between minFret and maxFret, low string first. */
export function positionsOf(pc: number, minFret = 0, maxFret = 15): Position[] {
  const out: Position[] = []
  for (const s of [6, 5, 4, 3, 2, 1]) for (let f = minFret; f <= maxFret; f++) if (mod12(OPEN_MIDI[s] + f) === mod12(pc)) out.push({ string: s, fret: f })
  return out
}

/** Every place a MIDI pitch sits, low string first. */
export function positionsOfMidi(midi: number, maxFret = 20): Position[] {
  const out: Position[] = []
  for (const s of [6, 5, 4, 3, 2, 1]) {
    const f = midi - OPEN_MIDI[s]
    if (f >= 0 && f <= maxFret) out.push({ string: s, fret: f })
  }
  return out
}

/** Fret span of a set of positions, open strings not counted (they need no finger). */
export function fretSpan(ps: Position[]): number {
  const fretted = ps.filter((p) => p.fret > 0).map((p) => p.fret)
  return fretted.length ? Math.max(...fretted) - Math.min(...fretted) : 0
}

export type Playability = { ok: boolean; problems: string[]; span: number }

/**
 * Is a line playable in one position? Fret span at most `maxSpan` (open strings
 * free), no fret above `maxFret`, no two notes on one string at the same time,
 * and no jump of more than `maxStringJump` strings between consecutive notes.
 */
export function playability(notes: TabNote[], opts: { maxSpan?: number; maxFret?: number; maxStringJump?: number } = {}): Playability {
  const maxSpan = opts.maxSpan ?? 5
  const maxFret = opts.maxFret ?? 17
  const maxJump = opts.maxStringJump ?? 3
  const problems: string[] = []
  const span = fretSpan(notes)
  if (span > maxSpan) problems.push(`fret span ${span} (max ${maxSpan})`)
  for (const n of notes) {
    if (n.string < 1 || n.string > 6) problems.push(`string ${n.string} does not exist`)
    if (n.fret < 0 || n.fret > maxFret) problems.push(`fret ${n.fret} out of range`)
    if (n.duration <= 0) problems.push(`a note at beat ${n.start} has no length`)
  }
  const sorted = [...notes].sort((a, b) => a.start - b.start || a.string - b.string)
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1]
    const b = sorted[i]
    if (a.start === b.start && a.string === b.string) problems.push(`two notes on string ${a.string} at beat ${a.start}`)
    if (a.start !== b.start && Math.abs(a.string - b.string) > maxJump) problems.push(`string jump ${a.string}→${b.string} at beat ${b.start}`)
  }
  return { ok: problems.length === 0, problems, span }
}

/** Do the notes fill exactly `beats` per bar, no gaps and no overlaps between successive starts? */
export function rhythmAddsUp(notes: { start: number; duration: number }[], bars: number, beatsPerBar = 4): { ok: boolean; problems: string[] } {
  const problems: string[] = []
  const total = bars * beatsPerBar
  const sorted = [...notes].sort((a, b) => a.start - b.start)
  const starts = [...new Set(sorted.map((n) => n.start))]
  for (const s of starts) if (s < 0 || s >= total) problems.push(`a note starts at beat ${s}, outside ${bars} bar${bars === 1 ? '' : 's'}`)
  for (const n of sorted) if (n.start + n.duration > total + 1e-6) problems.push(`a note at beat ${n.start} runs past the end`)
  // No two successive attacks may overlap (a single-note line); rests are allowed.
  for (let i = 1; i < starts.length; i++) {
    const prev = sorted.filter((n) => n.start === starts[i - 1])
    const longest = Math.max(...prev.map((n) => n.duration))
    if (starts[i - 1] + longest > starts[i] + 1e-6) problems.push(`notes overlap at beat ${starts[i]}`)
  }
  return { ok: problems.length === 0, problems }
}
