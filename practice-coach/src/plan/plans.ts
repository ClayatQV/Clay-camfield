/**
 * The plan model (Dec 15 redesign, docs/plans/plan-editor.md): a plan is a
 * list the player owns. Weeks are containers with no dates; a week holds
 * items; an item is one thing to open in the app (a concept page, a lesson,
 * a song, a Lab preset, an album, a routine of parts, a note). Nothing here is
 * derived from a starter at read time: starters are copied in, so every field
 * belongs to the player and is theirs to change.
 */
import { LESSONS } from '../content/lessons'
import { addDays, diffDays, type DayKey } from '../lib/dates'
import type { AppData, TimeLog } from '../store/store'
import { conceptBySlug } from '../content/conceptMap'

export type PlanSource = 'starter' | 'typed' | 'assessment' | 'custom' | 'migrated'
export type PlanStatus = 'active' | 'paused' | 'done'
export type ItemKind = 'concept' | 'lesson' | 'song' | 'lick' | 'lab' | 'listen' | 'routine' | 'note'
export const ITEM_KINDS: ItemKind[] = ['concept', 'lesson', 'song', 'lick', 'lab', 'listen', 'routine', 'note']
export const KIND_NAMES: Record<ItemKind, string> = { concept: 'Concept', lesson: 'Lesson', song: 'Song', lick: 'Lick', lab: 'Lab', listen: 'Listen', routine: 'Routine', note: 'Note' }

/**
 * One step of a routine, edited like an item. `ref` says what the exercise
 * page shows under the timer (a Lab preset, a song, a lesson…) and is also
 * where its counted minutes land. Part ids are unique across all plans, since
 * the time log keys exercise pages by them (`exercise:<partId>`).
 */
export type Part = {
  id: string
  title: string
  /** one line: what to do */
  sub?: string
  minutes: number
  ref: string | null
  /** chords to loop while doing it, one bar per "|" */
  vamp?: string | null
  vampBpm?: number | null
}

export type Item = {
  id: string
  kind: ItemKind
  /**
   * What the item opens, as a page reference the time log can match:
   * `lesson:<id>`, `gig:<songId>`, `lab:<query>`, `song:<title>|<artist>`,
   * `ear:<title>|<artist>`, `concept:<slug>`, or null (nothing to open).
   */
  ref: string | null
  title: string
  sub?: string
  minutes?: number
  done: boolean
  /** a routine's steps */
  parts?: Part[]
}

/**
 * A module (the field names still say week). Dec 18: a module IS one concept,
 * `concept` is its lesson's slug; a generated lesson has six steps (the rule,
 * under the fingers, demo lines, licks, on the record, apply it) and `items` are the module's
 * own things on top: the routine, a lesson or song to learn fully, a listen
 * pick, a done-when note. `concept` null = a module with items only.
 */
export type Week = { id: string; title: string; why: string; concept: string | null; items: Item[]; done: boolean }

export type Plan = {
  id: string
  title: string
  goal: string | null
  source: PlanSource
  startedAt: string
  weeks: Week[]
  /** index into weeks */
  current: number
  status: PlanStatus
  notes?: string
  /** days on one module before Today nudges, or null for never */
  nudgeDays: number | null
  /** the day `current` was last set, for the nudge and for "this week" minutes */
  currentSince: DayKey | null
}

/* ---------------- ids ---------------- */

let counter = 0
export function uid(prefix = 'i'): string {
  counter = (counter + 1) % 1296
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36).padStart(2, '0')}${Math.random().toString(36).slice(2, 5)}`
}

/* ---------------- refs ---------------- */

export type Ref = { kind: 'lesson' | 'gig' | 'lab' | 'song' | 'ear' | 'concept'; id: string }

export function parseRef(ref: string | null | undefined): Ref | null {
  if (!ref) return null
  const i = ref.indexOf(':')
  if (i <= 0) return null
  const kind = ref.slice(0, i)
  const id = ref.slice(i + 1)
  if (!id) return null
  if (kind === 'lesson' || kind === 'gig' || kind === 'lab' || kind === 'song' || kind === 'ear' || kind === 'concept') return { kind, id }
  return null
}

export const songRef = (title: string, artist: string) => `song:${title.trim()}|${artist.trim()}`
export const earRef = (title: string, artist: string) => `ear:${title.trim()}|${artist.trim()}`
export const labRef = (query: string) => `lab:${query.replace(/^\?/, '')}`
export const conceptRef = (slug: string) => `concept:${slug}`

export function splitSong(id: string): { title: string; artist: string } {
  const [title, artist = ''] = id.split('|')
  return { title: title.trim(), artist: artist.trim() }
}

/**
 * Where a ref opens, as an in-app route. Generic pages (the Lab, a song, a
 * learn-by-ear piece) get `pi=<itemId>` so their minutes count on the item;
 * pages that are already one thing (a lesson, a gig song, a concept) are
 * matched by their own key.
 */
export function refHref(ref: string | null | undefined, itemId?: string): string | null {
  const r = parseRef(ref)
  if (!r) return null
  const pi = itemId ? `pi=${encodeURIComponent(itemId)}` : ''
  switch (r.kind) {
    case 'lesson':
      return `/lessons/${encodeURIComponent(r.id)}`
    case 'gig':
      return `/gig/song/${r.id}`
    case 'concept':
      return `/concept/${encodeURIComponent(r.id)}`
    case 'lab':
      return `/lab?${r.id}${pi ? '&' + pi : ''}`
    case 'song':
    case 'ear': {
      const s = splitSong(r.id)
      const q = new URLSearchParams({ title: s.title, artist: s.artist })
      return `/${r.kind}?${q}${pi ? '&' + pi : ''}`
    }
  }
}

/** The page an item opens: its routine page for a routine, else its ref. */
export function itemHref(item: Item): string | null {
  if (item.kind === 'routine') return `/practice/routine/${item.id}`
  return refHref(item.ref, item.id)
}

/** A one-line description of where a ref goes, for row sub lines and editors. */
export function refLabel(ref: string | null | undefined, data?: Pick<AppData, 'gig'>): string {
  const r = parseRef(ref)
  if (!r) return 'Nothing to open'
  switch (r.kind) {
    case 'lesson':
      return `Library · ${LESSONS.find((l) => l.id === r.id)?.title ?? r.id}`
    case 'gig':
      return `Gig · ${data?.gig.songs[r.id]?.title ?? 'song'}`
    case 'lab':
      return `Fretboard Lab · ${labSummary(r.id)}`
    case 'song':
      return `Song page · ${splitSong(r.id).title}`
    case 'ear':
      return `Learn by ear · ${splitSong(r.id).title}`
    case 'concept':
      return `Concept · ${conceptBySlug(r.id)?.title ?? unslug(r.id)}`
  }
}

const NICE: Record<string, string> = {
  close3: 'triads', open3: 'open triads', shell37: 'shells', shell73: 'shells', close4: 'close', drop2: 'drop 2', drop3: 'drop 3', drop24: 'drop 2&4',
  c4: 'cycle of 4ths', c5: 'cycle of 5ths', chrom: 'chromatic', '251': 'ii–V–I', m251: 'minor ii–V–i', static: '',
  majpent: 'major pentatonic', minpent: 'minor pentatonic', lyddom: 'Lydian dominant', hwdim: 'half-whole dim', whdim: 'whole-half dim', bebdom: 'bebop dominant',
  majblues: 'major blues', maj: 'major', min: 'minor', dim7: '°7', '7b9': '7♭9', '7s9': '7♯9', melmin: 'melodic minor', harmin: 'harmonic minor', whole: 'whole tone',
}
const MODE_NAMES: Record<string, string> = { chords: 'Chords', arpeggios: 'Arpeggios', scales: 'Scales', technique: 'Technique' }

/** "Arpeggios · E °7 · fret 7" from a Lab query. */
export function labSummary(query: string): string {
  const q = new URLSearchParams(query)
  const nice = (v: string | null) => (v ? (NICE[v] ?? v.replace(/b(?=\d|$)/g, '♭')) : null)
  return [
    MODE_NAMES[q.get('mode') ?? ''] ?? q.get('mode'),
    [q.get('root')?.replace('b', '♭'), nice(q.get('type') ?? q.get('scale'))].filter(Boolean).join(' '),
    nice(q.get('voicing')),
    nice(q.get('move')),
    q.get('ex'),
    q.get('pos') ? `fret ${q.get('pos')}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
export const unslug = (s: string) => s.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

/* ---------------- lookups ---------------- */

export function activePlanOf(data: Pick<AppData, 'plans' | 'activePlanId'>): Plan | null {
  return data.plans.find((p) => p.id === data.activePlanId && p.status === 'active') ?? null
}

export function currentWeek(plan: Plan | null): Week | null {
  if (!plan || !plan.weeks.length) return null
  return plan.weeks[Math.min(plan.weeks.length - 1, Math.max(0, plan.current))]
}

export type PartHit = { plan: Plan; week: Week; item: Item; part: Part; index: number }

/** A routine part by id, searching every plan (the draft too, so a draft's routine can be tried). */
export function findPart(data: Pick<AppData, 'plans' | 'planDraft'>, partId: string): PartHit | null {
  for (const plan of [...(data.plans ?? []), ...(data.planDraft ? [data.planDraft] : [])]) {
    for (const week of plan.weeks) {
      for (const item of week.items) {
        const index = item.parts?.findIndex((p) => p.id === partId) ?? -1
        if (index >= 0) return { plan, week, item, part: item.parts![index], index }
      }
    }
  }
  return null
}

export type ItemHit = { plan: Plan; week: Week; item: Item }

export function findItem(data: Pick<AppData, 'plans' | 'planDraft'>, itemId: string): ItemHit | null {
  for (const plan of [...(data.plans ?? []), ...(data.planDraft ? [data.planDraft] : [])]) {
    for (const week of plan.weeks) {
      const item = week.items.find((i) => i.id === itemId)
      if (item) return { plan, week, item }
    }
  }
  return null
}

/* ---------------- counted time on items ---------------- */

/** The time-log keys whose seconds belong to this item. */
export function itemKeys(item: Item): string[] {
  const keys = [`item:${item.id}`]
  const own = (ref: string | null | undefined) => {
    const r = parseRef(ref)
    if (r && (r.kind === 'lesson' || r.kind === 'gig' || r.kind === 'concept')) keys.push(`${r.kind}:${r.id}`)
  }
  own(item.ref)
  for (const p of item.parts ?? []) {
    keys.push(`exercise:${p.id}`)
    own(p.ref)
  }
  return [...new Set(keys)]
}

/** Whole minutes counted on an item over the given days. */
export function itemMinutes(log: TimeLog, item: Item, days: DayKey[]): number {
  const keys = itemKeys(item)
  let secs = 0
  for (const d of days) {
    const row = log[d]
    if (!row) continue
    for (const k of keys) secs += row.auto[k] ?? 0
  }
  return Math.round(secs / 60)
}

/** Days from `from` up to and including `to` (both local day keys), capped at 400. */
export function daysBetween(from: DayKey, to: DayKey): DayKey[] {
  const n = Math.max(0, diffDays(from, to))
  return Array.from({ length: Math.min(n, 400) + 1 }, (_, i) => addDays(from, i))
}

/** The days "this week" covers: since the current week was set, else the last seven days. */
export function weekDays(plan: Plan | null, today: DayKey): DayKey[] {
  const from = plan?.currentSince && diffDays(plan.currentSince, today) >= 0 ? plan.currentSince : addDays(today, -6)
  return daysBetween(from, today)
}

/** Minutes a routine item's parts add up to. */
export const routineMinutes = (item: Item) => (item.parts ?? []).reduce((s, p) => s + p.minutes, 0)

/** The four parts rescaled to a session length, keeping each part's share (the old scaleParts, on parts). */
export function scaleRoutine(parts: Part[], minutes: number): Part[] {
  const total = parts.reduce((s, p) => s + p.minutes, 0) || 1
  let used = 0
  return parts.map((p, i) => {
    const last = i === parts.length - 1
    const m = last ? Math.max(1, minutes - used) : Math.max(1, Math.round((p.minutes / total) * minutes))
    used += m
    return { ...p, minutes: m }
  })
}

/* ---------------- building ---------------- */

export function makeItem(kind: ItemKind, title: string, ref: string | null = null, extra: Partial<Item> = {}): Item {
  return { id: uid('i'), kind, ref, title: title.trim(), done: false, ...extra }
}

export function makePart(title: string, minutes: number, ref: string | null = null, extra: Partial<Part> = {}): Part {
  return { id: uid('p'), title: title.trim(), minutes: Math.max(1, Math.round(minutes)), ref, ...extra }
}

export function makeWeek(title: string, why: string, items: Item[] = [], concept: string | null = null): Week {
  return { id: uid('w'), title: title.trim(), why: why.trim(), concept, items, done: false }
}

/** The slug of a concept item, or null. */
export function conceptSlugOf(item: Pick<Item, 'ref'>): string | null {
  const r = parseRef(item.ref)
  return r?.kind === 'concept' ? r.id : null
}

/**
 * A module written before Dec 18 (or by a starter) carries its concept as an
 * item; make it the module's concept and drop that one item, which the page
 * now covers. A module that already has a concept, or none to take, is returned as is.
 */
export function deriveWeekConcept(week: Week): Week {
  if (week.concept) return week
  const i = week.items.findIndex((it) => it.kind === 'concept' && conceptSlugOf(it))
  if (i < 0) return week
  const slug = conceptSlugOf(week.items[i])!
  return { ...week, concept: slug, items: week.items.filter((_, k) => k !== i) }
}

export const withConcepts = (plan: Plan): Plan => ({ ...plan, weeks: plan.weeks.map(deriveWeekConcept) })

/** Minutes on a module: its items plus time on its concept page (`concept:<slug>`), over the given days. */
export function weekMinutes(log: TimeLog, week: Week, days: DayKey[]): number {
  let m = week.items.reduce((s, it) => s + itemMinutes(log, it, days), 0)
  if (week.concept) {
    let secs = 0
    for (const d of days) secs += log[d]?.auto[`concept:${week.concept}`] ?? 0
    m += Math.round(secs / 60)
  }
  return m
}

export function makePlan(input: { title: string; goal?: string | null; source: PlanSource; weeks: Week[]; status?: PlanStatus; current?: number; nudgeDays?: number | null; notes?: string }, today: DayKey): Plan {
  return {
    id: uid('plan'),
    title: input.title.trim(),
    goal: input.goal?.trim() || null,
    source: input.source,
    startedAt: new Date().toISOString(),
    weeks: input.weeks,
    current: Math.min(Math.max(0, input.current ?? 0), Math.max(0, input.weeks.length - 1)),
    status: input.status ?? 'paused',
    notes: input.notes,
    nudgeDays: input.nudgeDays === undefined ? 10 : input.nudgeDays,
    currentSince: today,
  }
}

/** A fresh copy of a plan with new ids everywhere (starters are copied, never referenced). */
export function clonePlan(plan: Plan, today: DayKey, patch: Partial<Plan> = {}): Plan {
  return {
    ...plan,
    ...patch,
    id: uid('plan'),
    startedAt: new Date().toISOString(),
    currentSince: today,
    weeks: plan.weeks.map((w) => ({ ...w, id: uid('w'), items: w.items.map((i) => ({ ...i, id: uid('i'), parts: i.parts?.map((p) => ({ ...p, id: uid('p') })) })) })),
  }
}

/** The default fundamentals routine, one tap to add anywhere (Clay's old daily shape, now editable). */
export function fundamentalsRoutine(minutes = 45): Item {
  const parts = scaleRoutine(
    [
      makePart('Triads · G–B–E · cycle of 4ths', 10, labRef('mode=chords&root=C&type=maj&voicing=close3&set=GBE&move=c4&zone=mid'), { sub: 'Nearest inversion each time. Say the chord tones out loud.' }),
      makePart('maj7 arpeggios through the cycle', 10, labRef('mode=arpeggios&root=C&type=maj7&pos=5&move=c4&pat=ud'), { sub: 'With the click, two octaves where possible.' }),
      makePart('The idea of the module', 10, null, { sub: 'Open the module’s concept or lesson and work the one thing.' }),
      makePart('A song', 15, null, { sub: 'Take it to real music: melody first, then solo with only what you practised.' }),
    ],
    minutes,
  )
  return makeItem('routine', 'Fundamentals routine', null, { sub: `${minutes} min · triads, arpeggios, the idea, a song`, parts })
}
