import { describe, expect, it } from 'vitest'
import { cleanConceptWrite, cleanProgression } from './concept.js'
import type { ConceptWrite } from './schemas.js'

describe('cleanProgression', () => {
  it('tidies chord symbols one bar per pipe, two chords a bar at most', () => {
    expect(cleanProgression(' C6 |C#dim7| Dm7  G7 ')).toBe('C6 | C#dim7 | Dm7 G7')
    expect(cleanProgression('F | F♯dim7 | C/G | A7')).toBe('F | F#dim7 | C/G | A7')
  })
  it('rejects prose, empty forms and over-long forms', () => {
    expect(cleanProgression('play the blues')).toBeNull()
    expect(cleanProgression('| |')).toBeNull()
    expect(cleanProgression(Array(17).fill('C7').join(' | '))).toBeNull()
    expect(cleanProgression('C7 | Dm7 G7 C7')).toBeNull()
    expect(cleanProgression(null)).toBeNull()
  })
})

const full: ConceptWrite = {
  title: ' Diminished ',
  group: 'theory',
  head: { line: 'Four notes a minor third apart.', bullets: ['stacked minor thirds', '', 'resolves a half step'] },
  shapes: [
    { label: 'G#°7 arpeggio, 4th position', lab: 'mode=arpeggios&root=Ab&type=dim7&pos=4&pat=ud', note: null },
    { label: 'bogus', lab: 'mode=nothing&root=Q', note: 'x' },
  ],
  uses: [
    { title: '♯iv° between IV and I', genre: 'soul', progression: 'F | F#dim7 | C/G | A7', bpm: 90, what: 'the Ray Charles move', lab: null },
    { title: 'not a progression', genre: null, progression: 'walk it down', bpm: 500, what: '', lab: null },
  ],
  cases: [
    { title: 'Minor Swing', artist: 'Django Reinhardt', where: 'E7 bars', what: 'runs the °7 up the neck', how: 'transcription', genre: 'gypsy jazz' },
    { title: 'minor swing', artist: 'DJANGO REINHARDT', where: 'again', what: 'dup', how: null, genre: null },
  ],
  backing: [
    { form: '12-bar blues in G', progression: 'G7 | C7 | G7 | G7 | C7 | C7 | G7 | G7 | D7 | C7 | G7 | D7', bpm: 100, task: 'one °7 run in every V bar' },
    { form: 'broken', progression: 'swing it', bpm: null, task: '' },
  ],
}

describe('cleanConceptWrite', () => {
  it('keeps only valid presets, progressions and unique recordings', () => {
    const out = cleanConceptWrite(full, { title: 'Diminished', layers: ['head', 'shapes', 'uses', 'cases', 'backing'] })
    expect(out.title).toBe('Diminished')
    expect(out.head?.bullets).toEqual(['stacked minor thirds', 'resolves a half step'])
    expect(out.shapes).toHaveLength(1)
    expect(out.uses).toHaveLength(1)
    expect(out.uses?.[0].bpm).toBe(90)
    expect(out.cases).toHaveLength(1)
    expect(out.backing).toHaveLength(1)
  })
  it('returns null for layers not asked for', () => {
    const out = cleanConceptWrite(full, { title: 'Diminished', layers: ['cases'] })
    expect(out.head).toBeNull()
    expect(out.shapes).toBeNull()
    expect(out.cases).toHaveLength(1)
  })
  it('falls back to the requested title when the coach gives none', () => {
    expect(cleanConceptWrite({ ...full, title: '  ' }, { title: 'Tritone substitution', layers: ['head'] }).title).toBe('Tritone substitution')
  })
})
