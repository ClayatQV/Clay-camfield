import { describe, expect, it } from 'vitest'
import type { CrossCheckResult } from '../../api/_lib/schemas'
import type { GigSong } from '../store/store'
import { doubtMap, doubtText, mergeCrossCheck } from './crosscheck'

const song: GigSong = {
  id: 's1',
  title: 'Stand by Me',
  artist: 'Ben E. King',
  key: 'A',
  tempo: 118,
  feel: '',
  sections: [
    { id: 'p1', label: 'Part 1', bars: '| A | % | F#m | % | D | E | A | % |', repeat: null, lyrics: '', note: '' },
    { id: 'end', label: 'Ending', bars: '| A | % |', repeat: null, lyrics: '', note: '' },
    { id: 'v1', label: 'V1', bars: '', repeat: null, lyrics: 'When the night has come\nAnd the land is dark', note: '' },
    { id: 'c', label: 'C', bars: '', repeat: null, lyrics: 'So darlin darlin stand by me', note: 'big' },
    { id: 'v2', label: 'V2', bars: '', repeat: null, lyrics: 'If the sky that we look upon', note: '' },
  ],
  form: ['Part 1', 'Part 1', 'Ending'],
  notes: 'Heard from the recording (84% of each bar matched). Sections are numbered until the lyrics name them.',
  tips: [],
  videos: {},
  layout: { columns: 1, font: 15, chords: 'numbers' },
  learned: false,
  updatedAt: '',
}

const cc: CrossCheckResult = {
  key: 'A',
  tempo: 118,
  feel: 'straight 8ths',
  sections: [
    { label: 'V1', bars: '| 1 | % | 6-7 | % | 4 | 5 | 1 | % |', note: null, lyricsFrom: 'V1', confidence: 'high' },
    { label: 'C', bars: '| 1 | % | 6-7 | % | 4 | 5 | 1 | % |', note: 'strings in', lyricsFrom: 'C', confidence: 'high' },
    { label: 'V2', bars: '| 1 | % | 6-7 | % | 4 | 5 | 1 | % |', note: null, lyricsFrom: 'V2', confidence: 'medium' },
    { label: 'Out', bars: '| 1 | % |', note: 'fade', lyricsFrom: null, confidence: 'medium' },
  ],
  form: ['V1', 'C', 'V2', 'C', 'Out'],
  tips: ['The bass riff is the song'],
  doubts: [{ section: 'V2', bar: 3, heard: 'F#m', published: 'F#m7', chosen: '6-7', why: 'Two sources show the 7; listen for the E in the bass line at 1:40.' }],
  sources: [{ title: 'Chordie', url: 'https://www.chordie.com/x', used: 'chords agree' }],
  summary: 'The listener heard the same four chords the two charts show.',
  confidence: 'high',
  web: { searches: 3, fetches: 2, mode: 'web' },
}

describe('mergeCrossCheck', () => {
  const out = mergeCrossCheck(song, cc, '2026-12-14T10:00:00Z')
  it('puts the checked bars under the lyric sections they name, keeping ids, words and notes', () => {
    expect(out.sections.map((s) => s.label)).toEqual(['V1', 'C', 'V2', 'Out'])
    expect(out.sections[0]).toMatchObject({ id: 'v1', bars: '| 1 | % | 6-7 | % | 4 | 5 | 1 | % |', lyrics: 'When the night has come\nAnd the land is dark' })
    expect(out.sections[1]).toMatchObject({ id: 'c', note: 'strings in', lyrics: 'So darlin darlin stand by me' })
    expect(out.sections[3]).toMatchObject({ label: 'Out', lyrics: '', note: 'fade' })
  })
  it('drops the numbered listener sections, which carried no words', () => {
    expect(out.sections.some((s) => /^Part|^Ending/.test(s.label))).toBe(false)
  })
  it('keeps unplaced words rather than losing them', () => {
    const extra = { ...song, sections: [...song.sections, { id: 'x', label: 'B', bars: '', repeat: null, lyrics: 'a bridge nobody placed', note: '' }] }
    const o = mergeCrossCheck(extra, cc, 'now')
    expect(o.sections.at(-1)).toMatchObject({ id: 'x', label: 'B', lyrics: 'a bridge nobody placed', bars: '' })
  })
  it('takes key, tempo, feel, form and tips from the check and records it on the song', () => {
    expect(out).toMatchObject({ key: 'A', tempo: 118, feel: 'straight 8ths', form: ['V1', 'C', 'V2', 'C', 'Out'], tips: ['The bass riff is the song'] })
    expect(out.crosscheck).toMatchObject({ at: '2026-12-14T10:00:00Z', mode: 'web', searches: 3, confidence: 'high', sources: [{ url: 'https://www.chordie.com/x' }] })
    expect(out.crosscheck?.doubts).toHaveLength(1)
  })
  it('clears the note the app wrote after listening, but keeps the player\'s own', () => {
    expect(out.notes).toBe('')
    expect(mergeCrossCheck({ ...song, notes: 'Capo 2 live' }, cc, 'now').notes).toBe('Capo 2 live')
  })
  it('falls back to a same-label section when no lyric section is named', () => {
    const o = mergeCrossCheck(song, { ...cc, sections: [{ label: 'Part 1', bars: '| 1 | 4 |', note: null, lyricsFrom: null, confidence: 'low' }] }, 'now')
    expect(o.sections[0]).toMatchObject({ id: 'p1', label: 'Part 1', bars: '| 1 | 4 |' })
  })
})

describe('doubtMap', () => {
  it('finds a doubt by section label and bar, whatever the case', () => {
    const m = doubtMap(cc.doubts)
    expect(m.get('v2')?.get(3)?.chosen).toBe('6-7')
    expect(m.get('v1')).toBeUndefined()
    expect(doubtText(cc.doubts[0])).toBe('heard F#m, sources say F#m7, chose 6-7: Two sources show the 7; listen for the E in the bass line at 1:40.')
  })
})
