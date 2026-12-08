import { describe, expect, it } from 'vitest'
import { barChord, barsText, buildChart, chordName, estimateKey, findDownbeats, findSections, parseLabel, tempoCheck } from './bars'
import type { ChordSegment } from './chordModel'

const seg = (start: number, end: number, label: string): ChordSegment => ({ start, end, label, confidence: 0.9 })

describe('chord labels', () => {
  it('reads the model vocabulary', () => {
    expect(parseLabel('F#:min7')).toEqual({ pc: 6, quality: 'min7' })
    expect(parseLabel('G')).toEqual({ pc: 7, quality: 'maj' })
    expect(parseLabel('N')).toBeNull()
    expect(parseLabel('X')).toBeNull()
  })
  it("spells chords the way Clay writes them, flats in flat keys", () => {
    expect(chordName({ pc: 10, quality: 'min7' }, 'F')).toBe('Bb-7')
    expect(chordName({ pc: 10, quality: 'maj7' }, 'E')).toBe('A#Δ')
    expect(chordName({ pc: 7, quality: '7' }, 'C')).toBe('G7')
    expect(chordName({ pc: 2, quality: 'hdim7' }, 'C')).toBe('Dø')
  })
})

describe('key', () => {
  it('hears a I–vi–IV–V song in its key', () => {
    const segs = [seg(0, 2, 'G'), seg(2, 4, 'E:min'), seg(4, 6, 'C'), seg(6, 8, 'D:7'), seg(8, 10, 'G')]
    expect(estimateKey(segs).key).toBe('G')
  })
  it('prefers the relative minor when the song sits on it', () => {
    const segs = [seg(0, 4, 'A:min'), seg(4, 6, 'F'), seg(6, 8, 'G'), seg(8, 10, 'E:7'), seg(10, 14, 'A:min')]
    expect(estimateKey(segs).key).toBe('Am')
  })
  it('spells flat keys with flats', () => {
    const segs = [seg(0, 4, 'A#'), seg(4, 6, 'D#'), seg(6, 8, 'F:7'), seg(8, 10, 'A#')]
    expect(estimateKey(segs).key).toBe('Bb')
  })
})

describe('downbeats and bars', () => {
  // 120 bpm, beats every 0.5 s; chords change every 4 beats starting at beat 2 (phase 2)
  const beats = Array.from({ length: 64 }, (_, i) => i * 0.5)
  const segs: ChordSegment[] = []
  const prog = ['C', 'A:min', 'F', 'G:7']
  for (let bar = 0; bar < 15; bar++) segs.push(seg(1 + bar * 2, 1 + (bar + 1) * 2, prog[bar % 4]))
  it('finds the beat that chords change on', () => {
    const d = findDownbeats(beats, segs)
    expect(d.meter).toBe(4)
    expect(d.phase).toBe(2)
  })
  it('names one chord per bar, two when it splits in the middle', () => {
    expect(barChord(segs, 1, 3, 'C')).toEqual({ chords: ['C'], confidence: 1 })
    const split = [seg(0, 1, 'C'), seg(1, 2, 'G:7')]
    expect(barChord(split, 0, 2, 'C').chords).toEqual(['C', 'G7'])
    // a quick passing chord does not split the bar
    const passing = [seg(0, 1.7, 'C'), seg(1.7, 2, 'G:7')]
    expect(barChord(passing, 0, 2, 'C').chords).toEqual(['C'])
    expect(barChord([seg(0, 2, 'N')], 0, 2, 'C').chords).toEqual(['N.C.'])
    // flicker between a triad and its colours is one chord; a colour wins only when it holds most of the bar
    expect(barChord([seg(0, 0.8, 'C'), seg(0.8, 1.4, 'C:maj7'), seg(1.4, 2, 'C:maj6')], 0, 2, 'C').chords).toEqual(['C'])
    expect(barChord([seg(0, 0.4, 'C'), seg(0.4, 2, 'C:maj7')], 0, 2, 'C').chords).toEqual(['CΔ'])
  })
  it('builds the whole chart', () => {
    const chart = buildChart(segs, beats, 120)
    expect(chart.key).toBe('C')
    expect(chart.tempo).toBe(120)
    expect(chart.bars[0].chords).toEqual(['C'])
    expect(chart.bars[1].chords).toEqual(['A-'])
    expect(chart.bars.length).toBeGreaterThanOrEqual(14)
    expect(chart.confidence).toBeGreaterThan(0.9)
  })
})

describe('sections', () => {
  const bar = (c: string, i: number) => ({ start: i * 2, end: i * 2 + 2, chords: [c], confidence: 1 })
  it('spots a repeating 8-bar form and the tag at the end', () => {
    const A = ['C', 'C', 'F', 'G', 'C', 'C', 'F', 'G']
    const B = ['A-', 'A-', 'F', 'F', 'G', 'G', 'C', 'C']
    const seq = [...A, ...A, ...B, ...A, ...B, ...A, 'C', 'C']
    const { sections, form } = findSections(seq.map(bar))
    expect(form).toEqual(['Part 1', 'Part 1', 'Part 2', 'Part 1', 'Part 2', 'Part 1', 'Ending'])
    expect(sections.map((s) => s.label)).toEqual(['Part 1', 'Part 2', 'Ending'])
    expect(sections[0].bars).toBe('| C | % | F | G | C | % | F | G |')
  })
  it('treats a triad and its colours as the same section', () => {
    const A = ['C', 'CΔ', 'F', 'G7', 'C', 'C6', 'F', 'G']
    const A2 = ['C', 'C', 'F', 'G', 'C', 'C', 'FΔ', 'G7']
    const { form, sections } = findSections([...A, ...A2, ...A, ...A2].map(bar))
    expect(sections).toHaveLength(1)
    expect(form.every((f) => f === 'Part 1')).toBe(true)
  })
  it('writes repeat marks and keeps N.C. explicit', () => {
    expect(barsText([bar('C', 0), bar('C', 1), bar('N.C.', 2), bar('N.C.', 3), bar('F G7', 4)])).toBe('| C | % | N.C. | N.C. | F G7 |')
  })
})

describe('tempo check', () => {
  it('keeps a tempo the chords agree with', () => {
    // 96 bpm (0.625 s), chords every 2 beats
    const segs = Array.from({ length: 20 }, (_, i) => seg(i * 1.25, (i + 1) * 1.25, i % 2 ? 'C' : 'G'))
    const r = tempoCheck(segs, 96)
    expect(r.ratio).toBe(1)
    expect(r.bpm).toBe(96)
  })
  it('corrects a tracker that locked onto 4/3 of the pulse', () => {
    // real pulse 92 bpm (0.652 s); chords last 2, 3, 2, 1 beats; the tracker said 123
    const beat = 60 / 92
    const lens = [2, 3, 2, 1, 2, 2, 4, 2, 3, 1, 2, 2]
    const segs: ChordSegment[] = []
    let t = 0
    lens.forEach((n, i) => {
      segs.push(seg(t, t + n * beat, ['C', 'F', 'G:7', 'A:min'][i % 4]))
      t += n * beat
    })
    const r = tempoCheck(segs, 123)
    expect(r.ratio).toBeCloseTo(3 / 4)
    expect(Math.round(r.bpm)).toBe(92)
  })
  it('leaves a free-timed recording alone when no pulse fits well', () => {
    const lens = [1.3, 1.3, 0.37, 0.56, 0.65, 1.2, 0.46, 1.39, 1.94, 0.46, 1.48, 1.76, 1.57, 1.57, 1.39, 1.67, 1.48, 1.3, 1.85, 1.39, 1.67, 1.2]
    const segs: ChordSegment[] = []
    let t = 0
    lens.forEach((n, i) => {
      segs.push(seg(t, t + n, ['C', 'F', 'G:7', 'A:min'][i % 4]))
      t += n
    })
    expect(tempoCheck(segs, 123).ratio).toBe(1)
  })
})
