/**
 * Folding a cross-check into a song: the checked sections carry the bars, the
 * lyric sections they name keep their words, nothing the player wrote is
 * lost, and every doubt stays on the song so the sheet can flag its bar.
 */
import type { CrossCheckResult } from '../../api/_lib/schemas'
import type { CrossCheckNote, Doubt, GigSection, GigSong } from '../store/store'

const norm = (s: string) => s.trim().toLowerCase()
/** Notes the app wrote itself; they go stale once the chart has been checked. */
const AUTO_NOTE = /^(Heard from the recording|Coach's draft)/

export function mergeCrossCheck(song: GigSong, cc: CrossCheckResult, at: string, makeId: (i: number) => string = (i) => `cc${i}`): GigSong {
  const used = new Set<string>()
  const take = (label: string | null | undefined, needLyrics: boolean): GigSection | undefined => {
    if (!label) return undefined
    const l = norm(label)
    const hit = song.sections.find((s) => !used.has(s.id) && norm(s.label) === l && (!needLyrics || s.lyrics.trim()))
    if (hit) used.add(hit.id)
    return hit
  }
  const sections: GigSection[] = cc.sections.map((cs, i) => {
    // The lyric section it names first; failing that, a section with the same label (keeps its id, words and note).
    const from = take(cs.lyricsFrom, true) ?? take(cs.label, false)
    return {
      id: from?.id ?? makeId(i),
      label: cs.label,
      bars: cs.bars,
      repeat: from?.repeat ?? null,
      lyrics: from?.lyrics ?? '',
      note: cs.note?.trim() || from?.note || '',
    }
  })
  // Anything with words or a note that the check did not place is kept, without bars, so nothing the player typed disappears.
  for (const s of song.sections) if (!used.has(s.id) && (s.lyrics.trim() || s.note.trim())) sections.push({ ...s, bars: '' })
  const note: CrossCheckNote = {
    at,
    mode: cc.web.mode,
    searches: cc.web.searches,
    confidence: cc.confidence,
    summary: cc.summary,
    sources: cc.sources.map((s) => ({ title: s.title, url: s.url, used: s.used })),
    doubts: cc.doubts.map((d) => ({ section: d.section, bar: d.bar, heard: d.heard, published: d.published, chosen: d.chosen, why: d.why })),
  }
  return {
    ...song,
    sections,
    key: cc.key || song.key,
    tempo: cc.tempo ?? song.tempo,
    feel: cc.feel ?? song.feel,
    form: cc.form.length ? cc.form : song.form,
    tips: cc.tips.length ? cc.tips : song.tips,
    notes: AUTO_NOTE.test(song.notes) ? '' : song.notes,
    crosscheck: note,
  }
}

/** Doubts by section label (lower-cased) and 1-based bar, for the sheet's flags. */
export function doubtMap(doubts: Doubt[] | undefined | null): Map<string, Map<number, Doubt>> {
  const m = new Map<string, Map<number, Doubt>>()
  for (const d of doubts ?? []) {
    const key = norm(d.section)
    if (!m.has(key)) m.set(key, new Map())
    m.get(key)!.set(d.bar, d)
  }
  return m
}

/** One line for a tooltip or a list: "heard C, charts say Am7, chose 6-7: listen for the bass at 1:12". */
export function doubtText(d: Doubt): string {
  const parts = [d.heard ? `heard ${d.heard}` : 'nothing heard', d.published ? `sources say ${d.published}` : 'no source covers it', `chose ${d.chosen}`]
  return `${parts.join(', ')}${d.why ? `: ${d.why}` : ''}`
}
