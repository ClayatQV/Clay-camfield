import { describe, expect, it } from 'vitest'
import { candidateScore, CONCEPT_KEYWORDS, parseChapters, parseDuration, verifyQuote } from './moments'

describe('moment finder: durations and chapters from creator text', () => {
  it('reads ISO durations', () => {
    expect(parseDuration('PT1H2M3S')).toBe(3723)
    expect(parseDuration('PT12M')).toBe(720)
    expect(parseDuration('PT45S')).toBe(45)
    expect(parseDuration('garbage')).toBe(0)
  })

  it('reads timestamp lines in the common shapes, in order, ending at the next chapter', () => {
    const d = `Lesson on the diminished sound.
0:00 Intro
1:05 - The rule: B°7 over G7
[3:40] Licks
Resolution (6:12)
Gear I use: https://example.com 9:99
10:00:00 bogus later`
    const ch = parseChapters(d, 600)
    expect(ch.map((c) => c.title)).toEqual(['Intro', 'The rule: B°7 over G7', 'Licks', 'Resolution'])
    expect(ch.map((c) => c.start)).toEqual([0, 65, 220, 372])
    expect(ch[0].end).toBe(65)
    expect(ch[3].end).toBe(417) // +45 s, within the video
  })

  it('needs at least two chapters and skips out-of-order stamps', () => {
    expect(parseChapters('0:00 only one', 300)).toEqual([])
    const ch = parseChapters('0:00 A\n5:00 B\n2:00 out of order\n7:00 C', 500)
    expect(ch.map((c) => c.title)).toEqual(['A', 'B', 'C'])
  })

  it('the last chapter stops at the end of a short video', () => {
    const ch = parseChapters('0:00 A\n0:30 B', 50)
    expect(ch[1].end).toBe(50)
  })
})

describe('moment finder: candidates and quotes', () => {
  const kw = CONCEPT_KEYWORDS.diminished
  it('scores the title above chapters above the description', () => {
    const title = { title: 'Diminished scale over dominants', description: '', chapters: [] }
    const chapter = { title: 'Jazz lines', description: '', chapters: [{ title: 'the half-whole trick', start: 0, end: 10 }] }
    const desc = { title: 'Jazz lines', description: 'we use a dim7 arpeggio', chapters: [] }
    const none = { title: 'Pentatonic shapes', description: 'five boxes', chapters: [] }
    expect(candidateScore(title, kw)).toBeGreaterThan(candidateScore(chapter, kw))
    expect(candidateScore(chapter, kw)).toBeGreaterThan(candidateScore(desc, kw))
    expect(candidateScore(none, kw)).toBe(0)
  })

  it('a quote must be verbatim creator text', () => {
    const v = { title: 'Diminished over G7', description: 'We play B diminished over the G7 and hear the flat nine.', chapters: [{ title: 'The ♭9 trick', start: 0, end: 10 }] }
    expect(verifyQuote('hear the flat nine', v)).toBe(true)
    expect(verifyQuote('The ♭9  trick', v)).toBe(true)
    expect(verifyQuote('play B D F Ab over G7', v)).toBe(false)
    expect(verifyQuote('', v)).toBe(false)
  })
})
