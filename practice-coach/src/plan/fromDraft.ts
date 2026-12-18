/**
 * The coach's draft (api plan-draft) → a Plan of the player's own, and the
 * request that asks for one. Lesson ids and Lab presets were checked on the
 * server; song pages find their own video in-app; concepts become pages by
 * slug.
 */
import type { PlanDraft, PlanDraftItem, PlanDraftRequest } from '../../api/_lib/schemas'
import { findTranscription } from '../../api/_lib/transcriptions'
import { LESSONS } from '../content/lessons'
import type { DayKey } from '../lib/dates'
import type { AppData } from '../store/store'
import { conceptRef, conceptSlugOf, earRef, labRef, makeItem, makePart, makePlan, makeWeek, slugify, songRef, type Item, type Part, type Plan, type Week } from './plans'

function songItemRef(s: { title: string; artist: string; how: 'transcription' | 'ear' | null }): string {
  const t = findTranscription(s.title, s.artist)
  const lesson = t && LESSONS.find((l) => l.id === t.id || l.youtubeId === t.youtubeId)
  if (lesson) return `lesson:${lesson.id}`
  return s.how === 'ear' ? earRef(s.title, s.artist) : songRef(s.title, s.artist)
}

function partFrom(p: NonNullable<PlanDraftItem['parts']>[number]): Part {
  const ref = p.lab ? labRef(p.lab) : p.lesson ? `lesson:${p.lesson}` : p.song ? songItemRef(p.song) : null
  return makePart(p.title, p.minutes, ref, { sub: p.sub ?? undefined, vamp: p.vamp ?? null, vampBpm: p.vampBpm ?? null })
}

export function itemFromDraft(it: PlanDraftItem): Item | null {
  const minutes = it.minutes ?? undefined
  switch (it.kind) {
    case 'concept':
      return makeItem('concept', it.title, conceptRef(slugify(it.concept || it.title)), { sub: it.sub ?? undefined, minutes })
    case 'lab':
      return it.lab ? makeItem('lab', it.title, labRef(it.lab), { sub: it.sub ?? undefined, minutes: minutes ?? 5 }) : null
    case 'lesson':
      return it.lesson ? makeItem('lesson', it.title, `lesson:${it.lesson}`, { sub: it.sub ?? undefined, minutes }) : null
    case 'song':
      if (it.gig) return makeItem('song', it.title, `gig:${it.gig}`, { sub: it.sub ?? undefined, minutes })
      if (it.song) return makeItem('song', it.title, songItemRef(it.song), { sub: [it.song.artist, it.sub].filter(Boolean).join(' · ') || undefined, minutes })
      return makeItem('song', it.title, null, { sub: it.sub ?? undefined, minutes })
    case 'routine': {
      const parts = (it.parts ?? []).map(partFrom)
      return makeItem('routine', it.title, null, { sub: it.sub ?? `${parts.reduce((s, p) => s + p.minutes, 0)} min`, parts })
    }
    case 'lick':
    case 'listen':
    case 'note':
      return makeItem(it.kind, it.title, null, { sub: it.sub ?? undefined, minutes })
  }
}

export function weekFromDraft(w: PlanDraft['weeks'][number]): Week {
  const slug = slugify(w.concept || w.title)
  // The module is its concept; an item for that same concept would only repeat the page.
  const items = w.items.map(itemFromDraft).filter((i): i is Item => !!i && !(i.kind === 'concept' && conceptSlugOf(i) === slug))
  return makeWeek(w.title, w.why, items, slug)
}

export function planFromDraft(d: PlanDraft, source: Plan['source'], today: DayKey): Plan {
  return makePlan({ title: d.title, goal: d.goal, source, weeks: d.weeks.map(weekFromDraft), status: 'paused' }, today)
}

/** What the coach gets: the goal, the player's profile, the library and the gig list, what is already planned. */
export function draftRequest(data: AppData, goal: string, opts: { weeks?: number | null; note?: string | null; fill?: { title: string; why: string } | null } = {}): PlanDraftRequest {
  const library = LESSONS.filter((l) => (data.lessonState[l.id]?.status ?? l.status) !== 'rejected').map((l) => ({ id: l.id, title: l.title, artist: l.artist, concepts: l.concepts.slice(0, 6) }))
  const gigSongs = Object.values(data.gig.songs)
    .slice(0, 80)
    .map((g) => ({ id: g.id, title: g.title, artist: g.artist }))
  const r = data.ai.result
  const result = r ? { profile: r.profile, vision: r.vision, gaps: r.gaps, taste: { genres: r.taste.genres, inspires: r.taste.inspires } } : null
  const existing = data.plans.filter((p) => p.status !== 'done').flatMap((p) => [p.title, ...p.weeks.map((w) => w.title)]).slice(0, 60)
  return {
    goal: goal.trim().slice(0, 400),
    weeks: opts.weeks ?? null,
    note: opts.note?.trim() || null,
    sessionMinutes: data.settings.sessionMinutes ?? (data.settings.sessionLength === 60 ? 60 : 45),
    result,
    library,
    gigSongs,
    existing,
    fill: opts.fill ?? null,
  }
}
