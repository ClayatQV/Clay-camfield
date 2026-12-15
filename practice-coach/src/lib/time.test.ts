import { describe, expect, it } from 'vitest'
import type { Session, TimeLog } from '../store/store'
import { activeSeconds, dayLines, dayMinutes, IDLE_MS, labelFor, practiceKey, practicedDays } from './time'

const M = 60_000

describe('practiceKey: which pages count', () => {
  it('maps learning pages and ignores lists and settings', () => {
    expect(practiceKey('/practice/exercise/triads')).toBe('exercise:triads')
    expect(practiceKey('/practice')).toBeNull()
    expect(practiceKey('/lessons/joe-pass-satin-doll')).toBe('lesson:joe-pass-satin-doll')
    expect(practiceKey('/lessons')).toBeNull()
    expect(practiceKey('/lab')).toBe('lab')
    expect(practiceKey('/gig/song/abc')).toBe('gig:abc')
    expect(practiceKey('/gig/perform/song/abc')).toBe('perform')
    expect(practiceKey('/gig')).toBeNull()
    expect(practiceKey('/song')).toBe('song')
    expect(practiceKey('/ear')).toBe('ear')
    expect(practiceKey('/settings')).toBeNull()
    expect(practiceKey('/progress')).toBeNull()
    expect(practiceKey('/')).toBeNull()
  })
})

describe('activeSeconds: five quiet minutes and it stops', () => {
  it('counts a whole visit when touched often', () => {
    const touches = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((m) => m * M)
    expect(activeSeconds(touches, 0, 10 * M)).toBe(600)
  })
  it('counts only five minutes of a long untouched stretch', () => {
    expect(activeSeconds([], 0, 20 * M)).toBe(300)
  })
  it('a three-minute pause counts, a twenty-minute one counts five', () => {
    // touch at 3 min (pause of 3 counts fully), then nothing until 23 min, then a touch, then 2 more minutes
    expect(activeSeconds([3 * M, 23 * M], 0, 25 * M)).toBe(3 * 60 + 5 * 60 + 2 * 60)
  })
  it('ignores touches outside the visit and respects a custom idle', () => {
    expect(activeSeconds([-M, 30 * M], 0, 10 * M)).toBe(300)
    expect(activeSeconds([], 0, 10 * M, 2 * M)).toBe(120)
    expect(IDLE_MS).toBe(5 * M)
  })
})

const day = '2026-12-15' as const
const session = (minutes: number, date = day): Session => ({ id: 'x', date, minutes, parts: { triads: true, arps: false, concept: false, application: false }, lengthMode: 30, finishedAt: `${date}T20:00:00Z` })
const data = { gig: { songs: { g1: { title: 'Stand by Me' } }, setlists: {}, order: [] } } as unknown as Parameters<typeof dayLines>[3]

describe('dayMinutes: counted time plus what a session adds, never twice', () => {
  it('adds counted pages together', () => {
    const log: TimeLog = { [day]: { auto: { 'lesson:joe-pass-satin-doll': 22 * 60, lab: 12 * 60 }, adjust: 0 } }
    expect(dayMinutes(log, [], day)).toBe(34)
  })
  it('a logged session counts only beyond the exercise pages it was timed on', () => {
    const log: TimeLog = { [day]: { auto: { 'exercise:triads': 20 * 60, 'lesson:x': 10 * 60 }, adjust: 0 } }
    expect(dayMinutes(log, [session(30)], day)).toBe(40)
    expect(dayMinutes(log, [session(15)], day)).toBe(30)
  })
  it('applies the correction and never goes below zero', () => {
    const log: TimeLog = { [day]: { auto: { lab: 10 * 60 }, adjust: -5 } }
    expect(dayMinutes(log, [], day)).toBe(5)
    expect(dayMinutes({ [day]: { auto: { lab: 60 }, adjust: -30 } }, [], day)).toBe(0)
  })
  it('a day with only a session is the session', () => {
    expect(dayMinutes({}, [session(25)], day)).toBe(25)
  })
})

describe('dayLines and labels', () => {
  it('names pages, biggest first, with the session extra and the correction', () => {
    const log: TimeLog = { [day]: { auto: { 'exercise:triads': 5 * 60, 'gig:g1': 15 * 60, 'lesson:joe-pass-satin-doll': 9 * 60 }, adjust: 3 } }
    const lines = dayLines(log, [session(12)], day, data)
    expect(lines.map((l) => [l.label, l.minutes])).toEqual([
      ['Stand by Me', 15],
      ['Satin Doll (solo guitar)', 9],
      ['Logged session', 7],
      ['Chords', 5],
      ['Your correction', 3],
    ])
  })
  it('falls back to plain labels', () => {
    expect(labelFor('lesson:nope', data)).toBe('Lesson')
    expect(labelFor('gig:nope', data)).toBe('Gig song')
    expect(labelFor('lab', data)).toBe('Fretboard Lab')
    expect(labelFor('exercise:arps', data)).toBe('Arpeggios')
  })
})

describe('practicedDays: a session or ten counted minutes', () => {
  it('counts both kinds of day and not a short one', () => {
    const log: TimeLog = {
      '2026-12-13': { auto: { lab: 3 * 60 }, adjust: 0 },
      '2026-12-14': { auto: { 'lesson:a': 11 * 60 }, adjust: 0 },
    }
    const days = practicedDays(log, [session(20, '2026-12-12')])
    expect([...days].sort()).toEqual(['2026-12-12', '2026-12-14'])
  })
})
