import { describe, expect, it } from 'vitest'
import { analyze, jobsOf, levelOf, signature, summarize, validate } from './licks.js'

const VI = [
  { symbol: 'G7', start: 0, beats: 4 },
  { symbol: 'Cmaj7', start: 4, beats: 4 },
]
// B°7 arpeggio up from B (string 3 fret 4) through A♭, resolving to C's 3rd (E) on beat 1 of bar 2.
const good = {
  chords: VI,
  notes: [
    { string: 3, fret: 4, start: 0, duration: 1 }, // B
    { string: 3, fret: 7, start: 1, duration: 1 }, // D
    { string: 2, fret: 6, start: 2, duration: 1 }, // F
    { string: 1, fret: 4, start: 3, duration: 1 }, // A♭ (♭9)
    { string: 1, fret: 0 + 0, start: 4, duration: 4 }, // E (open) = 3rd of Cmaj7
  ],
}

describe('lick validation (the gate)', () => {
  it('passes a B°7 line that lands on the 3rd of Cmaj7', () => {
    const v = validate(good)
    expect(v.ok, JSON.stringify(v.checks)).toBe(true)
    expect(v.checks.find((c) => c.name === 'lands on the target')!.detail).toBe('lands on E = 3 of Cmaj7 on beat 1')
    expect(v.checks.find((c) => c.name === '♭9 present')!.ok).toBe(true)
  })
  it('fails a note over the V7 that is outside the half-whole scale', () => {
    const bad = { ...good, notes: good.notes.map((n, i) => (i === 1 ? { ...n, fret: 6 } : n)) } // C♯? string 3 fret 6 = C♯ … in HW (♯11). Use fret 5 = C (11): outside
    const worse = { ...good, notes: good.notes.map((n, i) => (i === 1 ? { ...n, fret: 5 } : n)) }
    expect(validate(bad).checks.find((c) => c.name === 'notes fit the chords')!.ok).toBe(true)
    const v = validate(worse)
    expect(v.ok).toBe(false)
    expect(v.checks.find((c) => c.name === 'notes fit the chords')!.detail).toMatch(/C over G7 at beat 1/)
  })
  it('fails when no ♭9 sounds over the dominant', () => {
    const noFlat9 = { ...good, notes: good.notes.map((n, i) => (i === 3 ? { ...n, fret: 3 } : n)) } // G
    const v = validate(noFlat9)
    expect(v.checks.find((c) => c.name === '♭9 present')!.ok).toBe(false)
  })
  it('fails a landing on a weak beat or a non-chord tone', () => {
    const weak = { ...good, notes: [...good.notes.slice(0, 4), { string: 1, fret: 0, start: 5, duration: 3 }] }
    expect(validate(weak).checks.find((c) => c.name === 'lands on the target')!.detail).toMatch(/beat 2, not a strong beat/)
    const wrong = { ...good, notes: good.notes.map((n, i) => (i === 4 ? { ...n, fret: 1 } : n)) } // F over Cmaj7
    expect(validate(wrong).checks.find((c) => c.name === 'lands on the target')!.detail).toMatch(/F, not a chord tone/)
  })
  it('allows a short chromatic approach note over the I chord, not a long one', () => {
    const fixed = {
      chords: VI,
      notes: [
        { string: 3, fret: 4, start: 0, duration: 1 }, // B
        { string: 3, fret: 7, start: 1, duration: 1 }, // D
        { string: 1, fret: 4, start: 2, duration: 1 }, // A♭
        { string: 1, fret: 3, start: 3, duration: 1 }, // G
        { string: 1, fret: 0, start: 4, duration: 1 }, // E (3rd) on beat 1
        { string: 2, fret: 6, start: 5, duration: 0.5 }, // F → approach
        { string: 2, fret: 7, start: 5.5, duration: 0.5 }, // F♯ → approach by half step to G
        { string: 2, fret: 8, start: 6, duration: 2 }, // G (5th)
      ],
    }
    const v = validate(fixed)
    expect(v.ok, JSON.stringify(v.checks)).toBe(true)
    const long = { ...fixed, notes: fixed.notes.map((n, i) => (i === 6 ? { ...n, duration: 0.5 } : i === 5 ? { ...n, start: 5, duration: 0.5 } : n)) }
    expect(validate(long).ok).toBe(true)
    const held = { ...fixed, notes: fixed.notes.map((n, i) => (i === 6 ? { ...n, start: 5.5, duration: 1.5 } : i === 7 ? { ...n, start: 7, duration: 1 } : n)) }
    expect(validate(held).checks.find((c) => c.name === 'notes fit the chords')!.detail).toMatch(/F♯ over Cmaj7/)
    expect(validate({ ...fixed, notes: [] }).ok).toBe(false)
  })
  it('fails unplayable spans and rhythm that does not add up', () => {
    const wide = { ...good, notes: good.notes.map((n, i) => (i === 2 ? { string: 2, fret: 13, start: 2, duration: 1 } : n)) }
    expect(validate(wide).checks.find((c) => c.name === 'playable')!.detail).toMatch(/fret span/)
    const over = { ...good, notes: good.notes.map((n, i) => (i === 0 ? { ...n, duration: 2 } : n)) }
    expect(validate(over).checks.find((c) => c.name === 'rhythm adds up')!.detail).toMatch(/overlap/)
    expect(validate({ chords: [{ symbol: 'Q7', start: 0, beats: 4 }], notes: good.notes }).ok).toBe(false)
  })
  it('counts a bend by its sounding pitch', () => {
    const bent = { ...good, notes: good.notes.map((n, i) => (i === 3 ? { string: 1, fret: 3, start: 3, duration: 1, bend: 1 } : n)) } // G bent to A♭
    const v = validate(bent)
    expect(v.ok, JSON.stringify(v.checks)).toBe(true)
    expect(analyze(bent)[3]).toMatchObject({ note: 'A♭', degree: '♭9', chordTone: false })
  })
})

describe('lick analysis', () => {
  it('names every note by degree over the chord under it', () => {
    expect(analyze(good).map((f) => `${f.note}:${f.degree}`)).toEqual(['B:3', 'D:5', 'F:♭7', 'A♭:♭9', 'E:3'])
    expect(summarize(good)).toBe('A♭ = ♭9 of G7 · lands on E = 3 of Cmaj7')
  })
  it('computes jobs, level and a signature', () => {
    expect(jobsOf(good)).toEqual(['V–I', 'ascending', 'ends phrase'])
    expect(jobsOf({ chords: [{ symbol: 'Dm7', start: 0, beats: 2 }, { symbol: 'G7', start: 2, beats: 2 }, { symbol: 'Cmaj7', start: 4, beats: 4 }], notes: good.notes })).toContain('ii–V')
    expect(jobsOf({ chords: [{ symbol: 'G7', start: 0, beats: 4 }, { symbol: 'G7', start: 4, beats: 4 }], notes: good.notes })).toContain('static')
    expect(levelOf(good)).toBe(1)
    expect(signature(good)).toBe('59,62,65,68,64')
  })
})
