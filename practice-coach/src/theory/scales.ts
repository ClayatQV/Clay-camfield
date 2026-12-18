/**
 * Scales as degree formulas. Ids are the Fretboard Lab's own (`api/_lib/lab-vocab.ts`
 * LAB_SCALES), so "Open in Lab" maps one to one.
 */
import { degreeLabel, mod12, noteAtDegree, noteName, parseNote, samePcs, simplify, spell, type Note, type Prefer } from './notes.ts'

export const SCALE_FORMULAS: Record<string, string> = {
  // major modes
  ionian: '1 2 3 4 5 6 7',
  dorian: '1 2 b3 4 5 6 b7',
  phrygian: '1 b2 b3 4 5 b6 b7',
  lydian: '1 2 3 #4 5 6 7',
  mixolydian: '1 2 3 4 5 6 b7',
  aeolian: '1 2 b3 4 5 b6 b7',
  locrian: '1 b2 b3 4 b5 b6 b7',
  // melodic minor and modes
  melmin: '1 2 b3 4 5 6 7',
  dorb2: '1 b2 b3 4 5 6 b7',
  lydaug: '1 2 3 #4 #5 6 7',
  lyddom: '1 2 3 #4 5 6 b7',
  mixb6: '1 2 3 4 5 b6 b7',
  loc2: '1 2 b3 4 b5 b6 b7',
  altered: '1 b2 b3 b4 b5 b6 b7',
  // harmonic minor and modes
  harmin: '1 2 b3 4 5 b6 7',
  loc6: '1 b2 b3 4 b5 6 b7',
  ion5: '1 2 3 4 #5 6 7',
  dor4: '1 2 b3 #4 5 6 b7',
  phrdom: '1 b2 3 4 5 b6 b7',
  lyd2: '1 #2 3 #4 5 6 7',
  ultraloc: '1 b2 b3 b4 b5 b6 bb7',
  // harmonic major and friends
  harmaj: '1 2 3 4 5 b6 7',
  hungmin: '1 2 b3 #4 5 b6 7',
  dblharm: '1 b2 3 4 5 b6 7',
  // symmetric
  whole: '1 2 3 #4 #5 b7',
  hwdim: '1 b2 b3 3 #4 5 6 b7',
  whdim: '1 2 b3 4 b5 b6 bb7 7',
  chrom: '1 b2 2 b3 3 4 #4 5 b6 6 b7 7',
  // pentatonic, blues, bebop
  majpent: '1 2 3 5 6',
  minpent: '1 b3 4 5 b7',
  blues: '1 b3 4 b5 5 b7',
  majblues: '1 2 b3 3 5 6',
  dompent: '1 2 3 5 b7',
  min6pent: '1 b3 4 5 6',
  bebdom: '1 2 3 4 5 6 b7 7',
  bebmaj: '1 2 3 4 5 #5 6 7',
  bebdor: '1 2 b3 3 4 5 6 b7',
}

export const SCALE_NAMES: Record<string, string> = {
  ionian: 'major', dorian: 'Dorian', phrygian: 'Phrygian', lydian: 'Lydian', mixolydian: 'Mixolydian', aeolian: 'natural minor', locrian: 'Locrian',
  melmin: 'melodic minor', dorb2: 'Dorian ♭2', lydaug: 'Lydian augmented', lyddom: 'Lydian dominant', mixb6: 'Mixolydian ♭6', loc2: 'Locrian ♮2', altered: 'altered',
  harmin: 'harmonic minor', loc6: 'Locrian ♮6', ion5: 'Ionian ♯5', dor4: 'Dorian ♯4', phrdom: 'Phrygian dominant', lyd2: 'Lydian ♯2', ultraloc: 'ultra Locrian',
  harmaj: 'harmonic major', hungmin: 'Hungarian minor', dblharm: 'double harmonic',
  whole: 'whole tone', hwdim: 'half-whole diminished', whdim: 'whole-half diminished', chrom: 'chromatic',
  majpent: 'major pentatonic', minpent: 'minor pentatonic', blues: 'blues', majblues: 'major blues', dompent: 'dominant pentatonic', min6pent: 'minor 6 pentatonic',
  bebdom: 'bebop dominant', bebmaj: 'bebop major', bebdor: 'bebop Dorian',
}

const SYMMETRIC = new Set(['whole', 'hwdim', 'whdim', 'chrom'])

export type Scale = { id: string; name: string; root: Note; formula: string[]; notes: Note[]; pcs: number[] }

/** A scale on a root. Symmetric scales are respelled so no note carries a double accidental. */
export function scale(root: Note | string, id: string): Scale | null {
  const r = typeof root === 'string' ? parseNote(root) : root
  const f = SCALE_FORMULAS[id]
  if (!r || !f) return null
  const formula = f.split(' ')
  const prefer: Prefer = r.acc < 0 || r.letter === 'F' ? 'flat' : r.acc > 0 ? 'sharp' : 'flat'
  const notes: Note[] = []
  for (const tok of formula) {
    const n = noteAtDegree(r, tok) ?? spell(r.pc + (SCALE_FORMULAS[id] ? 0 : 0), prefer)
    notes.push(SYMMETRIC.has(id) ? simplify(n, prefer) : n)
  }
  return { id, name: SCALE_NAMES[id] ?? id, root: r, formula, notes, pcs: notes.map((n) => n.pc) }
}

export const scaleNotes = (s: Scale) => s.notes.map((n) => noteName(n))
export const inScale = (s: Scale, pc: number) => s.pcs.includes(mod12(pc))
export const sameNotes = (a: Scale, b: Scale) => samePcs(a.pcs, b.pcs)
/** The scale's degree name for a pitch class ("♭9" in a half-whole), or null. */
export function scaleDegree(s: Scale, pc: number): string | null {
  const i = s.pcs.findIndex((p) => p === mod12(pc))
  return i < 0 ? null : degreeLabel(s.formula[i])
}
