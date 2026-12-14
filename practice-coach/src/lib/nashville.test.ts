import { describe, expect, it } from 'vitest'
import { convertChords, degreeOf, parseBars, parseLyricLine, parseToken, renderToken, spreadBars, transposeKey } from './nashville'

const r = (tok: string, key: string, mode: 'numbers' | 'names') => renderToken(parseToken(tok), key, mode)

describe('nashville tokens', () => {
  it('parses degrees with qualities, accidentals and bass notes', () => {
    expect(parseToken('6-7')).toMatchObject({ kind: 'deg', deg: { acc: '', num: 6 }, quality: '-7' })
    expect(parseToken('b6Δ')).toMatchObject({ kind: 'deg', deg: { acc: 'b', num: 6 }, quality: 'Δ' })
    expect(parseToken('1/3')).toMatchObject({ kind: 'deg', deg: { num: 1 }, bass: { num: 3 } })
    expect(parseToken('57(#9)')).toMatchObject({ kind: 'deg', deg: { num: 5 }, quality: '7(#9)' })
    expect(parseToken('%')).toMatchObject({ kind: 'repeat' })
    expect(parseToken('lick')).toMatchObject({ kind: 'text' })
    expect(parseToken('Bridge')).toMatchObject({ kind: 'text' })
  })
  it('parses names and normalises common spellings', () => {
    expect(parseToken('D-7')).toMatchObject({ kind: 'name', root: 'D', quality: '-7' })
    expect(parseToken('Cmaj7')).toMatchObject({ kind: 'name', root: 'C', quality: 'Δ' })
    expect(parseToken('Bm7b5')).toMatchObject({ kind: 'name', root: 'B', quality: 'ø' })
    expect(parseToken('Ebdim7')).toMatchObject({ kind: 'name', root: 'Eb', quality: '°7' })
  })
  it('renders numbers as names in a key, and names as numbers', () => {
    expect(r('1', 'G', 'names')).toBe('G')
    expect(r('6-7', 'F', 'names')).toBe('D-7')
    expect(r('b6Δ', 'E', 'names')).toBe('CΔ')
    expect(r('4/1', 'G', 'names')).toBe('C/G')
    expect(r('57(#9)', 'C', 'names')).toBe('G7(#9)')
    expect(r('2-7', 'Bb', 'names')).toBe('C-7')
    expect(r('Bø', 'C', 'numbers')).toBe('7ø')
    expect(r('A7b9', 'C', 'numbers')).toBe('67b9')
    expect(r('Eb', 'C', 'numbers')).toBe('b3')
    expect(r('F#', 'C', 'numbers')).toBe('#4')
    expect(degreeOf('Bb', 'C')).toEqual({ acc: 'b', num: 7 })
  })
  it('parses bars with repeats and % marks', () => {
    const bars = parseBars('| 1 | % | 4 | 5 :||')
    expect(bars).toHaveLength(4)
    expect(bars[1].tokens[0].kind).toBe('repeat')
    expect(bars[3].repeatEnd).toBe(true)
    const split = parseBars('1 2-7 | 4 5 :||')
    expect(split[0].tokens.map((t) => t.raw)).toEqual(['1', '2-7'])
    expect(parseBars('||: 1Δ | 6-7 | 2-7 | 57 :||')[0].repeatStart).toBe(true)
  })
  it('parses lyrics with chords in brackets', () => {
    const segs = parseLyricLine("[1]Sittin' in the [4]morning sun")
    expect(segs).toHaveLength(2)
    expect(segs[0].chord?.raw).toBe('1')
    expect(segs[1].text).toBe('morning sun')
    expect(parseLyricLine('no chords')).toEqual([{ chord: null, text: 'no chords' }])
  })
  it('converts chords in text and transposes keys', () => {
    expect(convertChords("[1]Sittin' [47]on", 'G', 'names')).toBe("[G]Sittin' [C7]on")
    expect(transposeKey('G', 2)).toBe('A')
    expect(transposeKey('Cm', 3)).toBe('Ebm')
    expect(transposeKey('F', -1)).toBe('E')
  })
})

describe('spreadBars', () => {
  it('splits more bars than lines into runs, early lines taking the extra', () => {
    expect(spreadBars([1, 2, 3, 4, 5, 6, 7, 8], 4)).toEqual([[1, 2], [3, 4], [5, 6], [7, 8]])
    expect(spreadBars([1, 2, 3, 4, 5], 2)).toEqual([[1, 2, 3], [4, 5]])
    expect(spreadBars([1, 2, 3, 4, 5, 6, 7], 3)).toEqual([[1, 2], [3, 4, 5], [6, 7]])
  })
  it('cycles one bar per line when there are more lines than bars', () => {
    expect(spreadBars([1, 2, 3, 4], 6)).toEqual([[1], [2], [3], [4], [1], [2]])
    expect(spreadBars([1, 2], 2)).toEqual([[1], [2]])
  })
  it('handles empty input', () => {
    expect(spreadBars([], 3)).toEqual([[], [], []])
    expect(spreadBars([1], 0)).toEqual([])
  })
})
