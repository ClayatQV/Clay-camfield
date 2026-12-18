import { describe, expect, it } from 'vitest'
import { chordNotes, chordToneLabel, isChordTone, parseChord, prettySymbol } from './chords.js'
import { degreeOf } from './degrees.js'
import { dim7Equivalents, dim7Family, dim7Map, diminishedFor, dominantsFor, halfWholeFor, isRootless7b9, wholeHalfTwin } from './diminished.js'
import { fretSpan, midiAt, noteAt, playability, positionsOf, positionsOfMidi, rhythmAddsUp } from './fretboard.js'
import { intervalBetween, noteAtDegree, noteName, parseNote, samePcs, simplify, spell, spellOn, transposeNote } from './notes.js'
import { inScale, sameNotes, scale, scaleDegree, scaleNotes } from './scales.js'
import { allKeys, transposeChord, transposeProgression } from './transpose.js'

const n = (s: string) => parseNote(s)!
const names = (c: ReturnType<typeof parseChord>) => chordNotes(c!, true).join(' ')

describe('notes and intervals', () => {
  it('parses and prints with enharmonics kept', () => {
    expect(noteName(n('Ab'))).toBe('A♭')
    expect(noteName(n('G#'))).toBe('G♯')
    expect(n('Ab').pc).toBe(n('G#').pc)
    expect(noteName(n('Cb'))).toBe('C♭')
    expect(n('Cb').pc).toBe(11)
    expect(noteName(n('E#'))).toBe('E♯')
    expect(parseNote('H')).toBeNull()
    expect(parseNote('Cbbb')).toBeNull()
  })
  it('spells pitch classes plainly, or on a letter', () => {
    expect(noteName(spell(8))).toBe('A♭')
    expect(noteName(spell(8, 'sharp'))).toBe('G♯')
    expect(noteName(spellOn(11, 'C')!)).toBe('C♭')
    expect(spellOn(6, 'C')).toBeNull()
    expect(noteName(simplify(n('Cb')))).toBe('B')
    expect(noteName(simplify(n('E#')))).toBe('F')
    expect(noteName(simplify(spellOn(2, 'E')!))).toBe('D') // E𝄫 → D
    expect(noteName(simplify(n('Ab')))).toBe('A♭')
  })
  it('names intervals by letter and semitone', () => {
    expect(intervalBetween(n('C'), n('E')).name).toBe('M3')
    expect(intervalBetween(n('C'), n('Eb')).name).toBe('m3')
    expect(intervalBetween(n('C'), n('F#')).name).toBe('A4')
    expect(intervalBetween(n('C'), n('Gb')).name).toBe('d5')
    expect(intervalBetween(n('B'), n('Ab')).name).toBe('d7')
    expect(intervalBetween(n('G'), n('F')).name).toBe('m7')
    expect(intervalBetween(n('D'), n('B')).name).toBe('M6')
  })
  it('spells degrees above a root and transposes by letter', () => {
    expect(noteName(noteAtDegree(n('B'), 'bb7')!)).toBe('A♭')
    expect(noteName(noteAtDegree(n('G'), 'b9')!)).toBe('A♭')
    expect(noteName(noteAtDegree(n('G'), '#11')!)).toBe('C♯')
    expect(noteName(noteAtDegree(n('C#'), 'b3')!)).toBe('E')
    expect(noteName(transposeNote(n('G'), 3, 2)!)).toBe('B♭')
    expect(samePcs([0, 4, 7], [7, 12, 16])).toBe(true)
  })
})

describe('chords', () => {
  it('spells chords from symbols, letters kept', () => {
    expect(names(parseChord('G7'))).toBe('G B D F')
    expect(names(parseChord('B°7'))).toBe('B D F A♭')
    expect(names(parseChord('C#dim7'))).toBe('C♯ E G B♭')
    expect(names(parseChord('Dm7b5'))).toBe('D F A♭ C')
    expect(names(parseChord('Bø7'))).toBe('B D F A')
    expect(names(parseChord('A♭maj7'))).toBe('A♭ C E♭ G')
    expect(names(parseChord('G7♭9'))).toBe('G B D F A♭')
    expect(names(parseChord('D7#9'))).toBe('D F♯ A C E♯')
    expect(names(parseChord('F°7'))).toBe('F A♭ C♭ E𝄫')
    expect(chordNotes(parseChord('F°7')!).join(' ')).toBe('F A♭ B D')
    expect(names(parseChord('Ebm7/Db'))).toBe('E♭ G♭ B♭ D♭')
    expect(parseChord('Ebm7/Db')!.bass!.pc).toBe(1)
    expect(parseChord('X7')).toBeNull()
    expect(parseChord('Gxyz')).toBeNull()
  })
  it('knows the chord kind and its own tone names', () => {
    expect(parseChord('G7')!.kind).toBe('dom')
    expect(parseChord('G13')!.kind).toBe('dom')
    expect(parseChord('Dm7')!.kind).toBe('min')
    expect(parseChord('Cmaj7')!.kind).toBe('maj')
    expect(parseChord('C6')!.kind).toBe('maj')
    expect(parseChord('B°7')!.kind).toBe('dim')
    expect(parseChord('Bm7b5')!.kind).toBe('halfdim')
    expect(parseChord('G7sus4')!.kind).toBe('sus')
    const g7 = parseChord('G7')!
    expect(chordToneLabel(g7, n('F').pc)).toBe('♭7')
    expect(chordToneLabel(g7, n('B').pc)).toBe('3')
    expect(chordToneLabel(g7, n('Ab').pc)).toBeNull()
    expect(isChordTone(g7, n('D').pc)).toBe(true)
    expect(chordToneLabel(parseChord('B°7')!, n('Ab').pc)).toBe('°7')
  })
  it('prints symbols the way the player reads them', () => {
    expect(prettySymbol('Bb7')).toBe('B♭7')
    expect(prettySymbol('C#dim7')).toBe('C♯°7')
    expect(prettySymbol('Dm7b5')).toBe('Dø7')
    expect(prettySymbol('G7b9')).toBe('G7♭9')
    expect(prettySymbol('Fmaj7/A')).toBe('Fmaj7/A')
  })
})

describe('degreeOf (required cases)', () => {
  it('B over D7 = 13', () => expect(degreeOf('B', 'D7')).toBe('13'))
  it('G over Dm7 = 11', () => expect(degreeOf('G', 'Dm7')).toBe('11'))
  it('names tensions and chord tones over a dominant', () => {
    expect(degreeOf('A♭', 'G7')).toBe('♭9')
    expect(degreeOf('Ab', 'G7')).toBe('♭9')
    expect(degreeOf('A#', 'G7')).toBe('♯9')
    expect(degreeOf('C#', 'G7')).toBe('♯11')
    expect(degreeOf('Eb', 'G7')).toBe('♭13')
    expect(degreeOf('E', 'G7')).toBe('13')
    expect(degreeOf('F', 'G7')).toBe('♭7')
    expect(degreeOf('B', 'G7')).toBe('3')
    expect(degreeOf('G', 'G7')).toBe('1')
    expect(degreeOf('F#', 'G7')).toBe('7')
    expect(degreeOf('E', 'Cmaj7')).toBe('3')
    expect(degreeOf('Bb', 'Cmaj7')).toBe('♭7')
    expect(degreeOf('F', 'Cmaj7')).toBe('11')
    expect(degreeOf('F#', 'Cmaj7')).toBe('♯11')
    expect(degreeOf('Ab', 'Dm7')).toBe('♭5')
    expect(degreeOf('B', 'Dm7')).toBe('13')
    expect(degreeOf('Ab', 'B°7')).toBe('°7')
    expect(degreeOf('A', 'B°7')).toBe('♭7')
    expect(degreeOf('Q', 'G7')).toBeNull()
  })
})

describe('scales', () => {
  it('spells the major modes and melodic/harmonic families by letter', () => {
    expect(scaleNotes(scale('C', 'ionian')!).join(' ')).toBe('C D E F G A B')
    expect(scaleNotes(scale('D', 'dorian')!).join(' ')).toBe('D E F G A B C')
    expect(scaleNotes(scale('F', 'lydian')!).join(' ')).toBe('F G A B C D E')
    expect(scaleNotes(scale('A', 'melmin')!).join(' ')).toBe('A B C D E F♯ G♯')
    expect(scaleNotes(scale('G', 'altered')!).join(' ')).toBe('G A♭ B♭ C♭ D♭ E♭ F')
    expect(scaleNotes(scale('A', 'harmin')!).join(' ')).toBe('A B C D E F G♯')
    expect(scaleNotes(scale('C', 'harmaj')!).join(' ')).toBe('C D E F G A♭ B')
    expect(scaleNotes(scale('C', 'whole')!).join(' ')).toBe('C D E F♯ G♯ B♭')
    expect(scale('C', 'nope')).toBeNull()
  })
  it('half-whole and whole-half, respelled without double accidentals', () => {
    const g = scale('G', 'hwdim')!
    expect(scaleNotes(g).join(' ')).toBe('G A♭ B♭ B C♯ D E F')
    expect(scaleDegree(g, n('Ab').pc)).toBe('♭2')
    expect(inScale(g, n('Ab').pc)).toBe(true)
    expect(inScale(g, n('A').pc)).toBe(false)
    const ab = scale('Ab', 'whdim')!
    expect(scaleNotes(ab).every((x) => !/𝄫|𝄪/.test(x))).toBe(true)
    expect(ab.notes.length).toBe(8)
  })
  it('the G half-whole scale has the same notes as A♭ whole-half (required)', () => {
    expect(sameNotes(scale('G', 'hwdim')!, scale('Ab', 'whdim')!)).toBe(true)
    expect(sameNotes(scale('G', 'hwdim')!, scale('G', 'whdim')!)).toBe(false)
  })
})

describe('diminished', () => {
  it('G7 → B°7 and the family of four', () => {
    const b = diminishedFor('G7')!
    expect(noteName(b.root)).toBe('B')
    expect(names(b)).toBe('B D F A♭')
    expect(dim7Equivalents(b).map((c) => noteName(c.root))).toEqual(['B', 'D', 'F', 'A♭'])
    expect(noteName(diminishedFor('A7')!.root)).toBe('C♯')
    expect(noteName(diminishedFor('D7')!.root)).toBe('F♯')
    expect(noteName(diminishedFor('D♭7')!.root)).toBe('F')
    expect(noteName(diminishedFor('G13')!.root)).toBe('B')
    expect(diminishedFor('Dm7')).toBeNull()
    expect(diminishedFor('Cmaj7')).toBeNull()
  })
  it('G7♭9 without its root = B°7 = A♭°7 = D°7 = F°7 (required)', () => {
    for (const sym of ['B°7', 'Ab°7', 'D°7', 'F°7']) expect(isRootless7b9(parseChord(sym)!, 'G7'), sym).toBe(true)
    expect(isRootless7b9(parseChord('C°7')!, 'G7')).toBe(false)
    const b = parseChord('B°7')!
    for (const sym of ['A♭°7', 'D°7', 'F°7']) expect(samePcs(b.tones.map((t) => t.note.pc), parseChord(sym)!.tones.map((t) => t.note.pc)), sym).toBe(true)
  })
  it('C♯°7 = rootless A7♭9 (required)', () => {
    expect(isRootless7b9(parseChord('C♯°7')!, 'A7')).toBe(true)
    expect(dominantsFor(parseChord('C#°7')!).map((c) => c.symbol)).toEqual(['A7♭9', 'C7♭9', 'E♭7♭9', 'F♯7♭9'])
    expect(dominantsFor(parseChord('B°7')!).map((c) => c.symbol)).toEqual(['G7♭9', 'B♭7♭9', 'D♭7♭9', 'E7♭9'])
  })
  it('only three °7 chords exist', () => {
    const fams = new Set(['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'].map((r) => dim7Family(parseChord(r + '°7')!)!.symbol))
    expect([...fams].sort()).toEqual(['C°7', 'C♯°7', 'D°7'])
  })
  it('half-whole over a dominant and its whole-half twin', () => {
    expect(scaleNotes(halfWholeFor('G7')!).join(' ')).toBe('G A♭ B♭ B C♯ D E F')
    expect(noteName(wholeHalfTwin('G7')!.root)).toBe('A♭')
    expect(sameNotes(halfWholeFor('G7')!, wholeHalfTwin('G7')!)).toBe(true)
    // the °7 and the ♭9 both live in the half-whole scale
    const hw = halfWholeFor('G7')!
    for (const t of diminishedFor('G7')!.tones) expect(inScale(hw, t.note.pc)).toBe(true)
  })
  it('maps every V7 of Satin Doll’s A section to its °7', () => {
    const a = 'Dm7 G7 | Dm7 G7 | Em7 A7 | Em7 A7 | Am7 D7 | A♭m7 D♭7 | Cmaj7 | Cmaj7'
    const m = dim7Map(a)
    expect(m.map((x) => `${x.over}→${x.play}`)).toEqual(['G7→B°7', 'G7→B°7', 'A7→C♯°7', 'A7→C♯°7', 'D7→F♯°7', 'D♭7→F°7'])
    expect(m[5].notes).toBe('F A♭ B D')
  })
})

describe('transposition', () => {
  it('moves chords and progressions to any key with Lab spellings', () => {
    expect(transposeChord('G7', 3)).toBe('B♭7')
    expect(transposeChord('G7', 11)).toBe('F♯7')
    expect(transposeChord('C♯°7', 1)).toBe('D°7')
    expect(transposeChord('Fmaj7/A', 2)).toBe('Gmaj7/B')
    expect(transposeChord('nonsense', 2)).toBe('nonsense')
    expect(transposeProgression('Dm7 G7 | Cmaj7', 2)).toBe('Em7 A7 | Dmaj7')
    expect(transposeProgression('Dm7 G7 | Cmaj7', 5)).toBe('Gm7 C7 | Fmaj7')
    expect(allKeys((_, r) => noteName(r), 7)).toEqual(['G', 'A♭', 'A', 'B♭', 'B', 'C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯'])
    expect(allKeys((i) => transposeChord('G7', i), 7).map((s) => diminishedFor(s)!.root.pc)).toEqual(allKeys((i) => (11 + i) % 12))
  })
})

describe('fretboard', () => {
  it('maps string and fret to pitch and back', () => {
    expect(midiAt({ string: 6, fret: 0 })).toBe(40)
    expect(noteName(noteAt({ string: 1, fret: 0 }))).toBe('E')
    expect(noteName(noteAt({ string: 2, fret: 1 }))).toBe('C')
    expect(noteName(noteAt({ string: 5, fret: 2 }))).toBe('B')
    expect(positionsOf(n('B').pc, 0, 5)).toEqual([{ string: 5, fret: 2 }, { string: 3, fret: 4 }, { string: 2, fret: 0 }])
    expect(positionsOfMidi(60)).toEqual([{ string: 6, fret: 20 }, { string: 5, fret: 15 }, { string: 4, fret: 10 }, { string: 3, fret: 5 }, { string: 2, fret: 1 }])
  })
  it('checks span and playability', () => {
    expect(fretSpan([{ string: 5, fret: 2 }, { string: 4, fret: 5 }, { string: 3, fret: 0 }])).toBe(3)
    const fine = [
      { string: 5, fret: 2, start: 0, duration: 1 },
      { string: 4, fret: 3, start: 1, duration: 1 },
      { string: 3, fret: 2, start: 2, duration: 1 },
      { string: 2, fret: 1, start: 3, duration: 1 },
    ]
    expect(playability(fine)).toEqual({ ok: true, problems: [], span: 2 })
    expect(playability([{ string: 6, fret: 1, start: 0, duration: 1 }, { string: 6, fret: 8, start: 1, duration: 1 }]).problems[0]).toMatch(/fret span 7/)
    expect(playability([{ string: 6, fret: 5, start: 0, duration: 1 }, { string: 1, fret: 5, start: 1, duration: 1 }]).problems[0]).toMatch(/string jump/)
    expect(playability([{ string: 3, fret: 5, start: 0, duration: 1 }, { string: 3, fret: 7, start: 0, duration: 1 }]).problems[0]).toMatch(/two notes on string 3/)
    expect(playability([{ string: 3, fret: 22, start: 0, duration: 1 }]).problems[0]).toMatch(/fret 22/)
  })
  it('checks that rhythm adds up to the bar', () => {
    expect(rhythmAddsUp([{ start: 0, duration: 1 }, { start: 1, duration: 1 }, { start: 2, duration: 2 }], 1).ok).toBe(true)
    expect(rhythmAddsUp([{ start: 0, duration: 1 }, { start: 3.5, duration: 0.5 }], 1).ok).toBe(true) // rests are fine
    expect(rhythmAddsUp([{ start: 0, duration: 2 }, { start: 1, duration: 1 }], 1).problems[0]).toMatch(/overlap/)
    expect(rhythmAddsUp([{ start: 3, duration: 2 }], 1).problems[0]).toMatch(/runs past/)
    expect(rhythmAddsUp([{ start: 4, duration: 1 }], 1).problems[0]).toMatch(/outside/)
  })
})
