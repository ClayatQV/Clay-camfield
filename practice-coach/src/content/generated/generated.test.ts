import { describe, expect, it } from 'vitest'
import { validate } from '../../theory/licks.js'
import type { Lick } from '../types.js'
import diminished from './diminished.json'

/**
 * The committed content must pass the same gate the generator used: this is
 * what makes "every fact on screen traces to the engine" true after a merge.
 */
describe('generated Diminished content', () => {
  const all = [...(diminished.demos as Lick[]), ...(diminished.licks as Lick[])]
  it('has 3 demos and 8 to 10 licks, all checked', () => {
    expect(diminished.demos).toHaveLength(3)
    expect(diminished.licks.length).toBeGreaterThanOrEqual(8)
    expect(diminished.licks.length).toBeLessThanOrEqual(10)
    for (const l of all) expect(l.status).toBe('checked')
  })
  it('every lick passes the validators today, not just when it was written', () => {
    for (const l of all) {
      const v = validate({ chords: l.chords, notes: l.notes })
      expect(v.ok, `${l.id}: ${v.checks.filter((c) => !c.ok).map((c) => c.detail).join('; ')}`).toBe(true)
    }
  })
  it('has unique ids and titles, every style tag covered, levels in order', () => {
    expect(new Set(all.map((l) => l.id)).size).toBe(all.length)
    expect(new Set(all.map((l) => l.title.toLowerCase())).size).toBe(all.length)
    const styles = new Set(diminished.licks.map((l) => l.styleTag))
    for (const s of ['Benson', 'Wes', 'soul', 'bebop', 'blues', 'gospel', 'melody']) expect(styles.has(s), s).toBe(true)
    const levels = diminished.licks.map((l) => l.level)
    expect([...levels].sort((a, b) => a - b)).toEqual(levels)
  })
  it('every card has its computed analysis, a summary with the ♭9, and the words', () => {
    for (const l of all) {
      expect(l.analysis.length).toBe(l.notes.length)
      expect(l.summary).toMatch(/♭9 of G7/)
      expect(l.takeaway.split(' ').length).toBeLessThanOrEqual(24)
      expect(l.technique.length).toBeGreaterThan(0)
      expect(l.takeaway).not.toMatch(/\btaps?\b/i)
    }
  })
})
