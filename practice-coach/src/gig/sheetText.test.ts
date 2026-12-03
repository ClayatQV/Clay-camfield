import { describe, expect, it } from 'vitest'
import { structureLyrics, mergeLyrics } from './lyricsAuto'
import { songToText, textToSong } from './sheetText'
import type { GigSong } from '../store/store'

const base: GigSong = { id: 's1', title: 'Dock of the Bay', artist: 'Otis Redding', key: 'G', tempo: 104, feel: '', sections: [{ id: 'a', label: 'I', bars: '| 1 | % | % | % |', repeat: null, lyrics: '', note: '' }, { id: 'b', label: 'V', bars: '| 17 | 37 | 47 | 27 :||', repeat: null, lyrics: "[1]Sittin' in the morning sun\nI'll be sittin' when the evening comes", note: '' }], form: ['I', 'V', 'C'], notes: '', tips: [], videos: {}, layout: { columns: 1, font: 15, chords: 'numbers' }, learned: false, updatedAt: '' }

describe('sheet text', () => {
  it('round-trips a song', () => {
    const text = songToText(base)
    expect(text).toContain('[Verse]'.replace('Verse', 'V'))
    expect(text).toContain('Key: G')
    const back = textToSong(text, base)
    expect(back.title).toBe('Dock of the Bay')
    expect(back.sections.map((s) => s.label)).toEqual(['I', 'V'])
    expect(back.sections[1].bars).toBe('| 17 | 37 | 47 | 27 :||')
    expect(back.sections[1].lyrics).toBe(base.sections[1].lyrics)
    expect(back.sections[1].id).toBe('b')
    expect(back.form).toEqual(['I', 'V', 'C'])
  })
  it('reads bars on the next line, repeat counts and notes', () => {
    const s = textToSong('Title: X\n\n[Chorus x2]\n| 1 | 4 |\n(note: hits on 1)\nla la', base)
    expect(s.sections[0]).toMatchObject({ label: 'Chorus', repeat: 2, bars: '| 1 | 4 |', note: 'hits on 1', lyrics: 'la la' })
  })
})

describe('lyrics structure', () => {
  it('collapses a repeated chorus and labels verses', () => {
    const plain = 'When the night has come\nAnd the land is dark\n\nSo darlin darlin stand by me\nOh stand by me\n\nIf the sky that we look upon\nShould tumble and fall\n\nSo darlin darlin stand by me\nOh stand by me\n\nSo darlin darlin stand by me\nOh stand by me'
    const r = structureLyrics(plain)
    expect(r.sections.map((s) => s.label)).toEqual(['V1', 'C', 'V2'])
    expect(r.form).toEqual(['V1', 'C', 'V2', 'C', 'C'])
  })
  it('keeps explicit headings and finds a bridge', () => {
    const plain = '[Verse 1]\na\nb\n\n[Chorus]\nc\nd\n\n[Verse 2]\ne\nf\n\n[Chorus]\nc\nd\n\ng\nh\n\n[Chorus]\nc\nd'
    const r = structureLyrics(plain)
    expect(r.sections.map((s) => s.label)).toEqual(['V1', 'C', 'V2', 'B'])
    expect(r.form).toEqual(['V1', 'C', 'V2', 'C', 'B', 'C'])
  })
  it('merges into existing chart sections by label', () => {
    const m = mergeLyrics(base.sections.map((s) => ({ ...s, lyrics: '' })), structureLyrics('one two\n\nchorus here\n\nthree four\n\nchorus here'))
    expect(m.sections.find((s) => s.label === 'V')?.lyrics).toBe('one two')
    expect(m.sections.some((s) => s.label === 'C' && s.lyrics === 'chorus here')).toBe(true)
    expect(m.form).toEqual([])
  })
})
