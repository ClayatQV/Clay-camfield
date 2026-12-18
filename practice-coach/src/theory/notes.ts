/**
 * Notes, pitch classes and intervals, with enharmonics. Pure functions; the
 * source of truth for every musical fact the app shows (v0.2 audit).
 *
 * A Note is a letter plus an accidental count (-2 double flat … +2 double
 * sharp), so spelling is kept: A♭ and G♯ are different notes with the same
 * pitch class. Text in and out uses ♭/♯; ASCII b/# is accepted on input.
 */
export type Letter = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'
export type Note = { letter: Letter; acc: number; pc: number }
export type Prefer = 'sharp' | 'flat'

export const LETTERS: Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const LETTER_PC: Record<Letter, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

export const mod12 = (n: number) => ((n % 12) + 12) % 12

export function makeNote(letter: Letter, acc: number): Note {
  return { letter, acc, pc: mod12(LETTER_PC[letter] + acc) }
}

/** "A♭", "Ab", "C##", "F𝄫" → Note; null when it is not a note. */
export function parseNote(text: string): Note | null {
  const m = text.trim().match(/^([A-Ga-g])([#♯b♭𝄪𝄫]*)$/)
  if (!m) return null
  const letter = m[1].toUpperCase() as Letter
  let acc = 0
  for (const ch of m[2]) {
    if (ch === '#' || ch === '♯') acc += 1
    else if (ch === 'b' || ch === '♭') acc -= 1
    else if (ch === '𝄪') acc += 2
    else if (ch === '𝄫') acc -= 2
  }
  if (Math.abs(acc) > 2) return null
  return makeNote(letter, acc)
}

export function accidental(acc: number, ascii = false): string {
  if (acc === 0) return ''
  if (ascii) return acc > 0 ? '#'.repeat(acc) : 'b'.repeat(-acc)
  if (acc === 2) return '𝄪'
  if (acc === -2) return '𝄫'
  return acc > 0 ? '♯' : '♭'
}

export const noteName = (n: Note, ascii = false) => n.letter + accidental(n.acc, ascii)

/** The plainest spelling of a pitch class: naturals, else one sharp or one flat. */
export function spell(pc: number, prefer: Prefer = 'flat'): Note {
  const p = mod12(pc)
  const nat = LETTERS.find((l) => LETTER_PC[l] === p)
  if (nat) return makeNote(nat, 0)
  if (prefer === 'flat') {
    const l = LETTERS.find((x) => LETTER_PC[x] === mod12(p + 1))!
    return makeNote(l, -1)
  }
  const l = LETTERS.find((x) => LETTER_PC[x] === mod12(p - 1))!
  return makeNote(l, 1)
}

/** Spell a pitch class on a given letter (B on letter C is C♭); null when it needs more than two accidentals. */
export function spellOn(pc: number, letter: Letter): Note | null {
  let acc = mod12(pc) - LETTER_PC[letter]
  if (acc > 6) acc -= 12
  if (acc < -6) acc += 12
  return Math.abs(acc) <= 2 ? makeNote(letter, acc) : null
}

/**
 * The spelling guitarists read: double accidentals and C♭ F♭ B♯ E♯ respelled
 * to the nearest plain name (E𝄫 → D, C♭ → B). Keeps everything else as is.
 */
export function simplify(n: Note, prefer: Prefer = 'flat'): Note {
  const odd = Math.abs(n.acc) > 1 || (n.acc !== 0 && ['C', 'F'].includes(n.letter) && n.acc < 0) || (n.acc !== 0 && ['B', 'E'].includes(n.letter) && n.acc > 0)
  return odd ? spell(n.pc, prefer) : n
}

export const letterIndex = (l: Letter) => LETTERS.indexOf(l)
export const letterAt = (i: number) => LETTERS[((i % 7) + 7) % 7]

/** Move a note by `semitones` keeping the spelling logic: `steps` letters up (or down), accidental adjusted. */
export function transposeNote(n: Note, semitones: number, steps: number): Note | null {
  return spellOn(n.pc + semitones, letterAt(letterIndex(n.letter) + steps))
}

/**
 * Interval from `a` up to `b` named by letters and semitones: "m3", "A4", "d5",
 * "M7", "P8"… Compound intervals fold to simple names plus the octave count.
 */
export type Interval = { steps: number; semitones: number; name: string }
const SIMPLE: Record<number, { base: number; perfect: boolean }> = {
  0: { base: 0, perfect: true },
  1: { base: 2, perfect: false },
  2: { base: 4, perfect: false },
  3: { base: 5, perfect: true },
  4: { base: 7, perfect: true },
  5: { base: 9, perfect: false },
  6: { base: 11, perfect: false },
}
export function intervalName(steps: number, semitones: number): string {
  const s = ((steps % 7) + 7) % 7
  const { base, perfect } = SIMPLE[s]
  let diff = mod12(semitones) - base
  if (diff > 6) diff -= 12
  if (diff < -6) diff += 12
  const number = s + 1 + 7 * Math.floor(semitones / 12)
  let q: string
  if (perfect) q = diff === 0 ? 'P' : diff > 0 ? 'A'.repeat(diff) : 'd'.repeat(-diff)
  else q = diff === 0 ? 'M' : diff === -1 ? 'm' : diff > 0 ? 'A'.repeat(diff) : 'd'.repeat(-diff - 1)
  return q + number
}
export function intervalBetween(a: Note, b: Note): Interval {
  const steps = (letterIndex(b.letter) - letterIndex(a.letter) + 7) % 7
  const semitones = mod12(b.pc - a.pc)
  return { steps, semitones, name: intervalName(steps, semitones) }
}

/**
 * A degree token as written in chord and scale formulas: "1", "b3", "#11",
 * "bb7". Returns its semitones above the root and how many letters up it sits.
 */
export function degreeToken(tok: string): { semitones: number; steps: number; acc: number; number: number } | null {
  const m = tok.match(/^([#b♯♭]*)(\d{1,2})$/)
  if (!m) return null
  const number = Number(m[2])
  if (number < 1 || number > 15) return null
  const acc = [...m[1]].reduce((a, ch) => a + (ch === '#' || ch === '♯' ? 1 : -1), 0)
  const steps = number - 1
  const base = SIMPLE[steps % 7].base + 12 * Math.floor(steps / 7)
  return { semitones: base + acc, steps, acc, number }
}

/** Spell a degree token above a root note: "b7" above B is A. "bb7" above B is A♭. */
export function noteAtDegree(root: Note, tok: string): Note | null {
  const d = degreeToken(tok)
  if (!d) return null
  return spellOn(root.pc + d.semitones, letterAt(letterIndex(root.letter) + d.steps))
}

/** Pitch-class set equality. */
export const samePcs = (a: Iterable<number>, b: Iterable<number>) => {
  const A = new Set([...a].map(mod12))
  const B = new Set([...b].map(mod12))
  return A.size === B.size && [...A].every((x) => B.has(x))
}

export const degreeLabel = (tok: string) => tok.replace(/b/g, '♭').replace(/#/g, '♯')
