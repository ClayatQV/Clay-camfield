import { describe, expect, it } from 'vitest'
import { normalize } from './store'

const song = {
  id: 's1',
  title: 'Stand by Me',
  key: 'A',
  sections: [{ id: 'v', label: 'V', bars: '| 1 | 4 |', lyrics: 'la', note: '' }],
  heard: { at: '2026-12-08T00:00:00Z', source: 'tab', key: 'A', tempo: 118.3, meter: 4, confidence: 0.84, beatConfidence: 4.1, seconds: 178, bars: [{ start: 0, end: 2, chords: ['A'], confidence: 0.9 }, { start: 2, end: 4, chords: ['F#m'], confidence: 0.6 }] },
  crosscheck: { at: '2026-12-14T00:00:00Z', mode: 'web', searches: 3, confidence: 'high', summary: 'All agree.', sources: [{ title: 'Chordie', url: 'https://www.chordie.com/x', used: 'agrees' }], doubts: [{ section: 'V', bar: 2, heard: 'F#m', published: 'F#m7', chosen: '6-7', why: 'listen' }] },
}

describe('normalize keeps the listener and cross-check records', () => {
  it('round-trips heard bars and the cross-check note', () => {
    const d = normalize({ gig: { songs: { s1: song }, setlists: {}, order: [] } })
    const s = d.gig.songs.s1
    expect(s.heard).toMatchObject({ source: 'tab', key: 'A', tempo: 118.3, meter: 4, seconds: 178 })
    expect(s.heard?.bars).toHaveLength(2)
    expect(s.crosscheck).toMatchObject({ mode: 'web', searches: 3, confidence: 'high', summary: 'All agree.' })
    expect(s.crosscheck?.doubts[0]).toEqual({ section: 'V', bar: 2, heard: 'F#m', published: 'F#m7', chosen: '6-7', why: 'listen' })
    expect(s.crosscheck?.sources[0].url).toBe('https://www.chordie.com/x')
  })
  it('drops a hearing with no bars and a check with no summary', () => {
    const d = normalize({ gig: { songs: { s1: { ...song, heard: { key: 'A', bars: [] }, crosscheck: { doubts: [] } } }, setlists: {}, order: [] } })
    expect(d.gig.songs.s1.heard).toBeUndefined()
    expect(d.gig.songs.s1.crosscheck).toBeNull()
  })
})

describe('normalize keeps the chime setting and the counted-time log', () => {
  it('reads the chime switch, off unless true', () => {
    expect(normalize({ settings: { chime: true } }).settings.chime).toBe(true)
    expect(normalize({ settings: {} }).settings.chime).toBe(false)
    expect(normalize({ settings: { chime: 'yes' } }).settings.chime).toBe(false)
  })
  it('keeps whole seconds per key and a bounded correction, drops bad days', () => {
    const d = normalize({ timeLog: { '2026-12-15': { auto: { lab: 61.4, 'lesson:x': 0, bad: -3 }, adjust: '5' }, nope: { auto: { lab: 9 } }, '2026-12-14': { auto: {}, adjust: 0 } } })
    expect(d.timeLog).toEqual({ '2026-12-15': { auto: { lab: 61 }, adjust: 5 } })
  })
})

describe('lesson progress (v0.2)', () => {
  it('keeps done and skipped steps it knows, drops the rest and junk slugs', () => {
    const d = normalize({
      lesson: {
        diminished: { done: ['rule', 'fingers', 'bogus', 'rule'], skipped: ['record'], hiddenMoments: ['abc123', 7] },
        'Bad Slug!': { done: ['rule'], skipped: [] },
        junk: 'not progress',
      },
    })
    expect(d.lesson.diminished).toEqual({ done: ['rule', 'fingers'], skipped: ['record'], hiddenMoments: ['abc123'] })
    expect(d.lesson['Bad Slug!']).toBeUndefined()
    expect(d.lesson.junk).toBeUndefined()
  })
})
