import { describe, expect, it } from 'vitest'
import channels from '../channels.json'
import found from './moments-diminished.json'

/** The committed moments must stay honest: creator text only, real time ranges, trusted channels. */
describe('generated moments (diminished)', () => {
  const moments = found.moments
  it('has between 5 and 10 moments from the trusted channels, each with a real range', () => {
    expect(moments.length).toBeGreaterThanOrEqual(5)
    expect(moments.length).toBeLessThanOrEqual(10)
    const trusted = new Set(channels.channels.map((c) => c.channelId).filter(Boolean))
    for (const m of moments) {
      expect(trusted.has(m.channelId)).toBe(true)
      expect(m.end).toBeGreaterThan(m.start)
      expect(m.status).toBe('found')
      expect(m.youtubeId).toMatch(/^[\w-]{11}$/)
    }
  })
  it('ids are unique and the claim is creator text, never the app’s', () => {
    expect(new Set(moments.map((m) => m.id)).size).toBe(moments.length)
    for (const m of moments) {
      expect(m.claim.length).toBeGreaterThan(2)
      expect(m.claim + m.chapterTitle).not.toMatch(/\btaps?\b/i)
      // a claim is the chapter title or a run of the creator's text that the finder verified; it never names notes the creator did not
      expect(m.tags.length).toBeGreaterThan(0)
      expect(m.tags[0]).toMatch(/^(direct|related)$/)
    }
  })
})
