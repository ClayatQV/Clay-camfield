/**
 * Lick validation and analysis (v0.2 §3). A lick is tab notes over chords;
 * these checks are the gate: a lick that fails is regenerated or dropped,
 * never shown. Pure, shared by the generator script and the server.
 */
import { isChordTone, parseChord, type Chord } from './chords.ts'
import { degreeOfPc } from './degrees.ts'
import { midiAt, playability, rhythmAddsUp } from './fretboard.ts'
import { mod12, noteName, spell, type Prefer } from './notes.ts'
import { inScale, scale } from './scales.ts'

export type LickChordIn = { symbol: string; start: number; beats: number }
export type LickNoteIn = { string: number; fret: number; start: number; duration: number; bend?: number }
export type LickIn = { chords: LickChordIn[]; notes: LickNoteIn[] }

export type Check = { name: string; ok: boolean; detail: string }
export type Validation = { ok: boolean; checks: Check[] }
export type NoteFact = { start: number; note: string; chord: string; degree: string; chordTone: boolean }

const STRONG = (beatInBar: number) => beatInBar === 0 || beatInBar === 2

/** The chord sounding at a beat, or null outside the frame. */
export function chordAt(chords: LickChordIn[], beat: number): LickChordIn | null {
  return chords.find((c) => beat >= c.start - 1e-6 && beat < c.start + c.beats - 1e-6) ?? null
}

export const totalBeats = (chords: LickChordIn[]) => chords.reduce((s, c) => Math.max(s, c.start + c.beats), 0)

/** Sounding pitch of a note (fret plus any bend). */
export const soundingMidi = (n: LickNoteIn) => midiAt(n) + Math.round(n.bend ?? 0)

/** A spelling preference from the chord under the note. */
function preferFor(c: Chord): Prefer {
  return c.root.acc > 0 ? 'sharp' : 'flat'
}

/** The name of a pitch class over a chord: a chord tone by its own spelling, a tension by its label (♯11 → F♯, ♭9 → A♭). */
function nameOver(pc: number, c: Chord): string {
  const own = c.tones.find((t) => mod12(t.semitones) === mod12(pc - c.root.pc))
  if (own) return noteName(own.note)
  const label = degreeOfPc(pc, c).label
  return noteName(spell(pc, label.includes('♯') ? 'sharp' : label.includes('♭') ? 'flat' : preferFor(c)))
}

/** What every note is over the chord under it, computed. */
export function analyze(lick: LickIn): NoteFact[] {
  const out: NoteFact[] = []
  for (const n of [...lick.notes].sort((a, b) => a.start - b.start)) {
    const under = chordAt(lick.chords, n.start)
    const c = under ? parseChord(under.symbol) : null
    const pc = mod12(soundingMidi(n))
    if (!c) {
      out.push({ start: n.start, note: noteName(spell(pc)), chord: under?.symbol ?? '—', degree: '?', chordTone: false })
      continue
    }
    const d = degreeOfPc(pc, c)
    out.push({ start: n.start, note: nameOver(pc, c), chord: under!.symbol, degree: d.label, chordTone: d.chordTone })
  }
  return out
}

/**
 * The four gates from the brief, plus the frame and duplicate checks:
 *  1. over a V7 every note is a chord tone or in that dominant's half-whole scale, and a ♭9 is present;
 *  2. the line lands on a chord tone of the target chord on a strong beat;
 *  3. fret span ≤ 5 in position, playable range, no impossible string jumps;
 *  4. rhythm adds up to the bars.
 * Over a non-dominant chord a note may be a chord tone, a note of C major (the
 * lesson's key) or a short approach note (≤ half a beat) that resolves by half
 * step to a chord tone on the next note.
 */
export function validate(lick: LickIn, opts: { key?: string } = {}): Validation {
  const checks: Check[] = []
  const chords = lick.chords.map((c) => ({ ...c, chord: parseChord(c.symbol) }))
  const bad = chords.filter((c) => !c.chord)
  if (bad.length) checks.push({ name: 'frame', ok: false, detail: `unknown chord ${bad.map((c) => c.symbol).join(', ')}` })
  else checks.push({ name: 'frame', ok: true, detail: chords.map((c) => c.symbol).join(' → ') })
  if (!lick.notes.length) checks.push({ name: 'notes', ok: false, detail: 'no notes' })
  const total = totalBeats(lick.chords)
  const bars = Math.max(1, Math.round(total / 4))
  const notes = [...lick.notes].sort((a, b) => a.start - b.start)
  const keyScale = scale(opts.key ?? 'C', 'ionian')!

  // 1. over every dominant: half-whole or chord tone; a ♭9 somewhere over a dominant
  const outside: string[] = []
  let flatNine = false
  let sawDominant = false
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i]
    const under = chordAt(lick.chords, n.start)
    const c = under ? parseChord(under.symbol) : null
    if (!c) {
      outside.push(`beat ${n.start}: no chord under it`)
      continue
    }
    const pcs = [mod12(midiAt(n))]
    if (n.bend) pcs.push(mod12(soundingMidi(n)))
    for (const pc of pcs) {
      const name = nameOver(pc, c)
      if (c.kind === 'dom') {
        sawDominant = true
        const hw = scale(c.root, 'hwdim')!
        if (!isChordTone(c, pc) && !inScale(hw, pc)) outside.push(`${name} over ${c.symbol} at beat ${n.start} is not a chord tone or in its half-whole scale`)
        if (mod12(pc - c.root.pc) === 1) flatNine = true
      } else {
        const ok = isChordTone(c, pc) || inScale(keyScale, pc)
        if (!ok) {
          const next = notes[i + 1]
          const nextUnder = next ? chordAt(lick.chords, next.start) : null
          const nextChord = nextUnder ? parseChord(nextUnder.symbol) : null
          const resolves = !!next && !!nextChord && n.duration <= 0.5 && Math.abs(soundingMidi(next) - soundingMidi(n)) === 1 && isChordTone(nextChord, mod12(soundingMidi(next)))
          if (!resolves) outside.push(`${name} over ${c.symbol} at beat ${n.start} is outside the chord and the key, and is not a short approach note`)
        }
      }
    }
  }
  checks.push({ name: 'notes fit the chords', ok: outside.length === 0, detail: outside.length ? outside.join('; ') : 'every note is a chord tone, in the half-whole scale over its V7, or an approach note' })
  checks.push({ name: '♭9 present', ok: !sawDominant || flatNine, detail: !sawDominant ? 'no dominant in the frame' : flatNine ? 'a ♭9 sounds over a V7' : 'no ♭9 over any V7' })

  // 2. lands on a chord tone of the target on a strong beat
  const last = chords[chords.length - 1]
  if (last?.chord) {
    const target = last.chord
    const inTarget = notes.filter((n) => n.start >= last.start - 1e-6)
    const first = inTarget[0]
    if (!first) checks.push({ name: 'lands on the target', ok: false, detail: `nothing sounds over ${last.symbol}` })
    else {
      const beatInBar = (first.start - last.start) % 4
      const pc = mod12(soundingMidi(first))
      const tone = isChordTone(target, pc)
      const strong = STRONG(beatInBar) || (first.start === last.start)
      const name = nameOver(pc, target)
      checks.push({
        name: 'lands on the target',
        ok: tone && strong,
        detail: tone && strong ? `lands on ${name} = ${degreeOfPc(pc, target).label} of ${last.symbol} on beat ${beatInBar + 1}` : !tone ? `first note over ${last.symbol} is ${name}, not a chord tone` : `lands on beat ${beatInBar + 1}, not a strong beat`,
      })
    }
    // the final note of the lick must also be a chord tone of what is under it
    const fin = notes[notes.length - 1]
    if (fin) {
      const under = chordAt(lick.chords, fin.start)
      const c = under ? parseChord(under.symbol) : null
      const pc = mod12(soundingMidi(fin))
      const ok = !!c && isChordTone(c, pc)
      checks.push({ name: 'ends on a chord tone', ok, detail: c ? `${nameOver(pc, c)} over ${c.symbol}` : 'no chord under the last note' })
    }
  }

  // 3. playable
  const p = playability(lick.notes, { maxSpan: 5, maxFret: 17, maxStringJump: 3 })
  checks.push({ name: 'playable', ok: p.ok, detail: p.ok ? `span ${p.span}` : p.problems.join('; ') })

  // 4. rhythm
  const r = rhythmAddsUp(lick.notes, bars)
  checks.push({ name: 'rhythm adds up', ok: r.ok, detail: r.ok ? `${bars} bar${bars === 1 ? '' : 's'}` : r.problems.join('; ') })

  return { ok: checks.every((c) => c.ok), checks }
}

/** A line of text for the card: the ♭9 (or the first tension) and where it lands. */
export function summarize(lick: LickIn): string {
  const facts = analyze(lick)
  const tension = facts.find((f) => !f.chordTone && f.degree === '♭9') ?? facts.find((f) => !f.chordTone)
  const last = lick.chords[lick.chords.length - 1]
  const landing = facts.find((f) => f.start >= (last?.start ?? 0) - 1e-6)
  const parts: string[] = []
  if (tension) parts.push(`${tension.note} = ${tension.degree} of ${tension.chord}`)
  if (landing) parts.push(`lands on ${landing.note} = ${landing.degree} of ${landing.chord}`)
  return parts.join(' · ')
}

export type Job = 'starts phrase' | 'ends phrase' | 'ascending' | 'descending' | 'arch' | 'ii–V' | 'V–I' | 'static'

/** Jobs computed from the frame and the contour. */
export function jobsOf(lick: LickIn): Job[] {
  const jobs: Job[] = []
  const kinds = lick.chords.map((c) => parseChord(c.symbol)?.kind)
  if (kinds.length >= 3 && kinds[0] === 'min' && kinds[1] === 'dom') jobs.push('ii–V')
  else if (kinds.length >= 2 && kinds[0] === 'dom' && kinds[kinds.length - 1] !== 'dom') jobs.push('V–I')
  else if (kinds.every((k) => k === 'dom')) jobs.push('static')
  const notes = [...lick.notes].sort((a, b) => a.start - b.start)
  if (notes.length >= 3) {
    const m = notes.map(soundingMidi)
    const peak = m.indexOf(Math.max(...m))
    const up = m[m.length - 1] - m[0]
    if (peak > 0 && peak < m.length - 1 && m[peak] - m[0] >= 5 && m[peak] - m[m.length - 1] >= 5) jobs.push('arch')
    else if (up >= 3) jobs.push('ascending')
    else if (up <= -3) jobs.push('descending')
  }
  const last = notes[notes.length - 1]
  if (last && last.duration >= 2) jobs.push('ends phrase')
  else if (last) jobs.push('starts phrase')
  return jobs
}

/** The lick's pitch sequence, for duplicate checks: "67,68,71,72". */
export const signature = (lick: LickIn) => [...lick.notes].sort((a, b) => a.start - b.start).map((n) => soundingMidi(n)).join(',')

/** 1 simple → 3 complex, from note count, span and rhythm. */
export function levelOf(lick: LickIn): 1 | 2 | 3 {
  const n = lick.notes.length
  const fast = lick.notes.filter((x) => x.duration < 0.5).length
  const span = playability(lick.notes).span
  const score = (n > 8 ? 1 : 0) + (fast > 2 ? 1 : 0) + (span > 4 ? 1 : 0) + (lick.notes.some((x) => x.bend) ? 1 : 0)
  return score >= 3 ? 3 : score >= 1 ? 2 : 1
}
