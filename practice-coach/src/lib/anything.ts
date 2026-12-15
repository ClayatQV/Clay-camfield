/**
 * The "practice anything" box (Clay, Dec 15: a right turn on a dime). A few
 * typed words open the matching Library lesson, Gig song, concept page or Lab
 * preset; anything else opens a concept page for those words. Pure, so it can
 * be tested.
 */
import { CONCEPT_GROUPS, searchConcepts } from '../content/conceptMap'
import { LESSONS } from '../content/lessons'
import { slugify } from '../plan/plans'
import type { AppData } from '../store/store'

export type Anything = { kind: 'lesson' | 'gig' | 'concept' | 'new'; title: string; sub: string; href: string; ref: string }

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9#]+/g, ' ').trim()

export function matchAnything(q: string, data: Pick<AppData, 'gig' | 'lessonState'>, limit = 6): Anything[] {
  const words = norm(q).split(' ').filter(Boolean)
  if (!words.length) return []
  const hits: (Anything & { score: number })[] = []
  const score = (text: string, strong = 3) => {
    const t = norm(text)
    let s = 0
    for (const w of words) {
      if (t.split(' ').includes(w)) s += strong
      else if (t.includes(w)) s += 1
      else return 0
    }
    return s
  }
  for (const l of LESSONS) {
    if ((data.lessonState[l.id]?.status ?? l.status) === 'rejected') continue
    const s = Math.max(score(`${l.title} ${l.artist}`), score(l.concepts.join(' '), 2))
    if (s) hits.push({ kind: 'lesson', title: l.title, sub: `Library · ${l.artist}`, href: `/lessons/${l.id}`, ref: `lesson:${l.id}`, score: s + 1 })
  }
  for (const g of Object.values(data.gig.songs)) {
    const s = score(`${g.title} ${g.artist}`)
    if (s) hits.push({ kind: 'gig', title: g.title, sub: `Gig · ${g.artist || 'chart'}`, href: `/gig/song/${g.id}`, ref: `gig:${g.id}`, score: s + 1 })
  }
  for (const c of searchConcepts(q, limit)) {
    hits.push({ kind: 'concept', title: c.title, sub: `${CONCEPT_GROUPS.find((g) => g.id === c.group)?.label ?? 'Concept'} · ${c.sub}`, href: `/concept/${c.slug}`, ref: `concept:${c.slug}`, score: score(c.title) || 1 })
  }
  hits.sort((a, b) => b.score - a.score)
  const out: Anything[] = hits.slice(0, limit).map(({ score: _s, ...h }) => h)
  const slug = slugify(q)
  if (slug && !out.some((h) => h.kind === 'concept' && h.href === `/concept/${slug}`)) {
    out.push({ kind: 'new', title: q.trim(), sub: 'Open a page for this and work it; it counts', href: `/concept/${slug}`, ref: `concept:${slug}` })
  }
  return out
}
