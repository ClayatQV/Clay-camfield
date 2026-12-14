import { describe, expect, it } from 'vitest'
import { crosscheckUser, heardSummary } from './prompts'

const bar = (i: number, chords: string[], confidence: number) => ({ start: i * 2, end: i * 2 + 2, chords, confidence })

describe('heardSummary', () => {
  it('folds runs of the same chord into one line with times and the match', () => {
    const bars = [bar(0, ['C'], 0.9), bar(1, ['C'], 0.8), bar(2, ['F'], 0.95), bar(3, ['G', 'C'], 0.5)]
    expect(heardSummary(bars).split('\n')).toEqual(['bars 1–2: C (0:00–0:04, matched 85%)', 'bar 3: F (0:04–0:06, matched 95%)', 'bar 4: G C (0:06–0:08, matched 50%, LOW)'])
  })
  it('says when nothing was heard', () => {
    expect(heardSummary([])).toBe('(nothing heard)')
  })
})

describe('crosscheckUser', () => {
  it('lays out the song, the hearing, the chart and the lyric sections', () => {
    const u = crosscheckUser({
      title: 'Stand by Me',
      artist: 'Ben E. King',
      key: 'A',
      tempo: 118,
      heard: { key: 'A', tempo: 118.4, meter: 4, seconds: 178, confidence: 0.84, bars: [bar(0, ['A'], 0.9)] },
      sections: [
        { label: 'Part 1', bars: '| A | % |', lyrics: '', note: '' },
        { label: 'V1', bars: '', lyrics: 'When the night has come', note: '' },
      ],
      form: ['Part 1'],
      notes: null,
    })
    expect(u).toContain('SONG: Stand by Me — Ben E. King')
    expect(u).toContain("CHART KEY (the band's key): A")
    expect(u).toContain('key A, 118 bpm, 4/4, 2:58 long, 84% of each bar matched')
    expect(u).toContain('[Part 1] | A | % |')
    expect(u).toContain('LYRIC SECTIONS:\n[V1]\nWhen the night has come')
    expect(u).toMatch(/Cross-check the chart\.$/)
  })
  it('says plainly when the app has not listened yet', () => {
    const u = crosscheckUser({ title: 'X', sections: [], form: [] })
    expect(u).toContain('HEARD ON THE RECORDING: nothing')
    expect(u).toContain("CHART KEY: the recording's")
  })
})
