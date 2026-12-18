/**
 * Local-first store. One JSON object in localStorage, every access wrapped in
 * try/catch. React reads it through useData() (useSyncExternalStore).
 *
 * Later, a backend can replace load/save without touching the screens.
 */
import { useSyncExternalStore } from 'react'
import type { LessonStatus, Moment, PartId } from '../content/types'
import { isValidKey, todayKey, type DayKey } from '../lib/dates'
import type { Answers } from '../assessment/types'
import type { AssessmentResult } from '../assessment/scoring'
import type { GeneratedPlan } from '../plan/model'
import type { Item, Part, Plan, Week } from '../plan/plans'
import { deriveWeekConcept } from '../plan/plans'
import { migrateOldPlans } from '../plan/migrate'
import type { AiModule, AiResult, AiScreen, BlockId, ConceptLayer, ConceptWrite, EarGuide, Proposal } from '../../api/_lib/schemas'
import { CONCEPT_LAYERS } from '../../api/_lib/schemas'
import { moduleFromBlock } from '../plan/moduleFromBlock'

export const STORAGE_KEY = 'practice-coach'
export const LAB_STORAGE_KEY = 'fretboard-lab'
export const DATA_VERSION = 1

export type LengthMode = 30 | 60
export type Theme = 'system' | 'light' | 'dark'

export type Session = {
  id: string
  date: DayKey
  minutes: number
  parts: Record<PartId, boolean>
  note?: string
  lengthMode: LengthMode
  block?: number
  week?: number
  /** The routine the session ran (Dec 15 plans): its item id and title at the time. */
  routineId?: string
  routine?: string
  /** Short part labels at the time ("Triads (G–B–E)"), for history and sharing. */
  partLabels?: string[]
  /** Seconds on each part's clock (for stats). Missing on sessions logged before v0.2. */
  partSeconds?: Record<PartId, number>
  /** Per part: what it was, minutes actually spent, tempo reached (v0.6). */
  partDetails?: { part: PartId; label: string; minutes: number; tempo: number | null }[]
  finishedAt: string
}

/* ---------------- gig tab ---------------- */

export type GigSection = {
  id: string
  label: string
  /** bars in chart notation: "| 1 | % | 4 | 5 :||" (numbers or names) */
  bars: string
  repeat: number | null
  /** lyrics with chords in [brackets] */
  lyrics: string
  note: string
}
export type GigVideoKind = 'original' | 'chords' | 'tutorial' | 'backing'
export type GigSong = {
  id: string
  title: string
  artist: string
  key: string
  tempo: number | null
  feel: string
  sections: GigSection[]
  /** the roadmap: section labels in played order */
  form: string[]
  notes: string
  tips: string[]
  videos: Partial<Record<GigVideoKind, { id: string; title: string | null }>>
  layout: { columns: 1 | 2; font: number; chords: 'none' | 'numbers' | 'names' }
  learned: boolean
  /** What the app heard when it listened to the recording (v0.9): the bar timeline the chart came from. */
  heard?: HeardChart
  /** length of the record in seconds (from the playlist, Deezer, the lyrics database or the listener), for setlist timing */
  seconds?: number | null
  /** The last cross-check of this chart against published charts and other versions (v0.10). */
  crosscheck?: CrossCheckNote | null
  updatedAt: string
}
/** One bar the cross-check could not settle: what the listener heard, what the sources say, what the chart now says. */
export type Doubt = { section: string; bar: number; heard: string | null; published: string | null; chosen: string; why: string }
export type CrossCheckNote = {
  at: string
  /** web: published pages were read; memory: the web tools were unavailable and the coach checked from memory */
  mode: 'web' | 'memory'
  searches: number
  confidence: 'high' | 'medium' | 'low'
  summary: string
  sources: { title: string; url: string; used: string }[]
  doubts: Doubt[]
}
export type HeardChart = {
  at: string
  source: 'file' | 'tab'
  key: string
  tempo: number
  meter: 3 | 4
  /** mean share of each bar its chord covered, 0..1 */
  confidence: number
  /** beat-tracker confidence as reported (0–5.3; above 3.5 is solid) */
  beatConfidence: number
  seconds: number
  bars: { start: number; end: number; chords: string[]; confidence: number }[]
}
export type Setlist = { id: string; name: string; items: { songId: string; cut: boolean }[]; createdAt: string }
export type GigState = { songs: Record<string, GigSong>; setlists: Record<string, Setlist>; order: string[] }

/** A weekly review from the coach, with the player's decisions on its proposals. */
export type CoachReview = { id: string; at: string; note: string; proposals: (Proposal & { status: 'open' | 'accepted' | 'vetoed' })[] }
export type Recheck = { at: string; moduleId: string; results: { skill: string; question: string; passed: boolean; level: number | null }[] }
export type CoachState = { memory: string | null; lastReviewAt: string | null; reviews: CoachReview[]; tempoTargets: Record<string, number>; rechecks: Recheck[] }

/** One line of the activity log. */
export type AppEvent = { t: string; type: string; page?: string } & Record<string, unknown>

export type Settings = {
  planStart: DayKey
  /** Pinned block/week. null = computed from planStart. */
  override: { block: number; week: number } | null
  sessionLength: LengthMode
  /** A custom session length in minutes (null = the plan's own length). */
  sessionMinutes: number | null
  /** Practice page: one part at a time (true) or the list of four (false, default). */
  guided: boolean
  /** Record page, timer, Lab, loop and video activity on this device (default on). */
  activityLog: boolean
  theme: Theme
  ladderPasses: number
  /** Play a two-note chime the moment a part reaches its minutes (default off; Clay found it noisy). */
  chime: boolean
}

/** Today's in-progress session, so a reload or a locked phone loses nothing. */
export type Draft = {
  date: DayKey
  lengthMode: LengthMode
  /** The routine item this session runs (null for sessions started before the Dec 15 plans). */
  routineId: string | null
  /** Accumulated seconds per part, not counting the running stretch. */
  elapsed: Record<PartId, number>
  running: PartId | null
  /** epoch ms when `running` started */
  startedAt: number | null
  done: Record<PartId, boolean>
  note: string
  /** tempo reached per part today (from the Lab click or typed) */
  tempo?: Partial<Record<PartId, number>>
}

export type LabMode = 'chords' | 'arpeggios' | 'scales' | 'technique'
export const LAB_MODES: LabMode[] = ['chords', 'arpeggios', 'scales', 'technique']
/** Active seconds in Fretboard Lab, per day and mode. */
export type LabTime = Record<DayKey, Partial<Record<LabMode, number>>>

/**
 * Practice time the app counted on its own (v0.11): active seconds per learning
 * page (see lib/activeTime.ts for the keys and the idle rule), plus the
 * player's correction for the day in minutes.
 */
export type DayTime = { auto: Record<string, number>; adjust: number }
export type TimeLog = Record<DayKey, DayTime>

export type LessonState = { status: LessonStatus; youtubeId?: string; decidedAt?: string }

export type AssessmentDraft = { answers: Answers; order: string[]; startedAt: string }

export type AssessmentState = {
  draft: AssessmentDraft | null
  /** newest last */
  results: AssessmentResult[]
  dismissedPrompt: boolean
}

/** What was active before the last plan replacement, so it can be restored. */
export type PreviousPlan = { plan: GeneratedPlan | null; planStart: DayKey; override: Settings['override'] }

/* ---------------- AI coach ---------------- */

export type AiTurn = { screen: AiScreen; answer: unknown }

export type AiInterview = {
  startedAt: string
  block: BlockId
  turns: AiTurn[]
  /** fetched screens not yet answered */
  queue: AiScreen[]
  /** screens answered in the current block */
  blockAsked: number
  notes: string | null
  summaries: Partial<Record<BlockId, string>>
  corrections: Partial<Record<BlockId, string>>
  /** a block summary waiting for "looks right" / a correction */
  pendingSummary: string | null
  done: boolean
}

export type AiState = {
  passcode: string
  interview: AiInterview | null
  result: AiResult | null
  resultAt: string | null
  /** the curriculum as the player is shaping it on the Build page */
  build: { modules: AiModule[]; minutes: number; days: number; rejected: Record<string, string[]> } | null
}

/** A piece the player is learning by ear: the video they chose, the sections they marked, the coach's guide. */
export type EarPiece = {
  title: string
  artist: string
  youtubeId: string | null
  about: string
  sections: Moment[]
  guide: EarGuide | null
  guideAt: string | null
}

/** A song the player is learning from a transcription video found in-app. */
export type SongVideo = {
  title: string
  artist: string
  youtubeId: string | null
  videoTitle: string | null
  channel: string | null
  /** video ids the player said weren't good */
  rejected: string[]
  sections: Moment[]
  chosenAt: string | null
}

/** A concept page the coach wrote (Dec 18): the layers as returned, when each was written, and the layers the player folded away. */
export type ConceptPage = ConceptWrite & {
  slug: string
  writtenAt: Partial<Record<ConceptLayer, string>>
  hidden: ConceptLayer[]
}

export type AppData = {
  version: number
  settings: Settings
  sessions: Session[]
  lessonState: Record<string, LessonState>
  /** "done when" checks, key = `b{block}:{index}` */
  doneWhen: Record<string, boolean>
  /** Custom moments per lesson (replaces the defaults when present). */
  moments: Record<string, Moment[]>
  /** Learn-by-ear pieces, keyed by earKey(title, artist). */
  ear: Record<string, EarPiece>
  /** Songs with a chosen transcription video, keyed by songKey(title, artist). */
  songs: Record<string, SongVideo>
  /** Concept pages the coach has written, keyed by slug (Dec 18). */
  concepts: Record<string, ConceptPage>
  /** The activity log (capped; see lib/events.ts). */
  events: AppEvent[]
  coach: CoachState
  gig: GigState
  draft: Draft | null
  labTime: LabTime
  timeLog: TimeLog
  assessment: AssessmentState
  /** The plans the player owns (Dec 15): one active, the rest paused or done. */
  plans: Plan[]
  activePlanId: string | null
  /** A plan being drafted (typed goal, a starter, a concept) before it starts. */
  planDraft: Plan | null
  /** The pre-Dec-15 plan slices, kept for the one-time migration and the song pages' module lookups. null = Clay's original hand-built plan. */
  plan: GeneratedPlan | null
  previousPlan: PreviousPlan | null
  ai: AiState
}

export const emptyParts = (): Record<PartId, boolean> => ({})
export const zeroElapsed = (): Record<PartId, number> => ({})

export function defaultData(): AppData {
  return {
    version: DATA_VERSION,
    settings: {
      planStart: todayKey(),
      override: null,
      sessionLength: 30,
      sessionMinutes: null,
      guided: false,
      activityLog: true,
      theme: 'system',
      ladderPasses: 4,
      chime: false,
    },
    sessions: [],
    lessonState: {},
    doneWhen: {},
    moments: {},
    ear: {},
    songs: {},
    concepts: {},
    events: [],
    coach: { memory: null, lastReviewAt: null, reviews: [], tempoTargets: {}, rechecks: [] },
    gig: { songs: {}, setlists: {}, order: [] },
    draft: null,
    labTime: {},
    timeLog: {},
    assessment: { draft: null, results: [], dismissedPrompt: false },
    plans: [],
    activePlanId: null,
    planDraft: null,
    plan: null,
    previousPlan: null,
    ai: { passcode: '', interview: null, result: null, resultAt: null, build: null },
  }
}

/* ---------------- validation / migration ---------------- */

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

const txt = (v: unknown, max = 400): string => (typeof v === 'string' ? v.slice(0, max) : '')
const strOrNull = (v: unknown, max = 400): string | null => (typeof v === 'string' && v.trim() ? v.slice(0, max) : null)
const intOrNull = (v: unknown, lo: number, hi: number): number | null => (Number.isInteger(Number(v)) && Number(v) >= lo && Number(v) <= hi ? Number(v) : null)
const list = <T>(v: unknown, f: (x: Record<string, unknown>) => T | null, max: number): T[] => (Array.isArray(v) ? v.filter(isObj).map(f).filter((x): x is T => x !== null).slice(0, max) : [])
const GROUPS = ['theory', 'harmony', 'rhythm', 'melody', 'solos', 'technique', 'fretboard', 'ear', 'repertoire', 'players'] as const

/** A stored concept page; drops anything that is not the shape the page renders. */
export function normConcept(slug: string, v: unknown): ConceptPage | null {
  if (!isObj(v) || !slug) return null
  const group = (GROUPS as readonly string[]).includes(String(v.group)) ? (v.group as ConceptPage['group']) : 'theory'
  const head = isObj(v.head) && typeof v.head.line === 'string' ? { line: txt(v.head.line), bullets: Array.isArray(v.head.bullets) ? v.head.bullets.filter((b): b is string => typeof b === 'string').slice(0, 8) : [] } : null
  const shapes = v.shapes == null ? null : list(v.shapes, (x) => (txt(x.label) && txt(x.lab) ? { label: txt(x.label, 100), lab: txt(x.lab, 300), note: strOrNull(x.note, 200) } : null), 6)
  const uses = v.uses == null ? null : list(v.uses, (x) => (txt(x.title) && txt(x.progression) ? { title: txt(x.title, 100), genre: strOrNull(x.genre, 40), progression: txt(x.progression, 300), bpm: intOrNull(x.bpm, 40, 200), what: txt(x.what, 300), lab: strOrNull(x.lab, 300) } : null), 6)
  const cases = v.cases == null ? null : list(v.cases, (x) => (txt(x.title) ? { title: txt(x.title, 120), artist: txt(x.artist, 120), where: txt(x.where, 160), what: txt(x.what, 300), how: x.how === 'transcription' ? ('transcription' as const) : x.how === 'ear' ? ('ear' as const) : null, genre: strOrNull(x.genre, 40) } : null), 8)
  const backing = v.backing == null ? null : list(v.backing, (x) => (txt(x.form) && txt(x.progression) ? { form: txt(x.form, 80), progression: txt(x.progression, 400), bpm: intOrNull(x.bpm, 40, 200), task: txt(x.task, 240) } : null), 3)
  const writtenAt: ConceptPage['writtenAt'] = {}
  if (isObj(v.writtenAt)) for (const k of CONCEPT_LAYERS) if (typeof v.writtenAt[k] === 'string') writtenAt[k] = v.writtenAt[k] as string
  const hidden = Array.isArray(v.hidden) ? (v.hidden.filter((k): k is ConceptLayer => (CONCEPT_LAYERS as readonly string[]).includes(String(k))) as ConceptLayer[]) : []
  return { slug, title: txt(v.title, 120) || slug, group, head, shapes, uses, cases, backing, writtenAt, hidden }
}

const PART_KEY = /^[A-Za-z0-9_-]{1,60}$/
function normParts(v: unknown): Record<PartId, boolean> {
  const out = emptyParts()
  if (isObj(v)) for (const [p, x] of Object.entries(v)) if (PART_KEY.test(p) && x) out[p] = true
  return out
}
function normSeconds(v: unknown): Record<PartId, number> {
  const out = zeroElapsed()
  if (isObj(v)) for (const [p, x] of Object.entries(v)) if (PART_KEY.test(p) && Number(x) > 0) out[p] = Math.max(0, Number(x))
  return out
}

function normSession(v: unknown): Session | null {
  if (!isObj(v) || !isValidKey(v.date)) return null
  const minutes = Math.max(0, Math.round(Number(v.minutes) || 0))
  return {
    id: typeof v.id === 'string' ? v.id : `${v.date}-${Math.random().toString(36).slice(2, 8)}`,
    date: v.date,
    minutes,
    parts: normParts(v.parts),
    note: typeof v.note === 'string' && v.note ? v.note : undefined,
    lengthMode: v.lengthMode === 60 ? 60 : 30,
    block: typeof v.block === 'number' ? v.block : undefined,
    week: typeof v.week === 'number' ? v.week : undefined,
    routineId: typeof v.routineId === 'string' ? v.routineId : undefined,
    routine: typeof v.routine === 'string' ? v.routine : undefined,
    partLabels: Array.isArray(v.partLabels) ? v.partLabels.filter((x): x is string => typeof x === 'string') : undefined,
    partSeconds: isObj(v.partSeconds) ? (Object.fromEntries(Object.entries(normSeconds(v.partSeconds)).map(([p, n]) => [p, Math.round(n)])) as Record<PartId, number>) : undefined,
    partDetails: Array.isArray(v.partDetails)
      ? v.partDetails
          .filter((x) => isObj(x) && typeof x.part === 'string' && PART_KEY.test(x.part) && typeof x.label === 'string')
          .map((x) => {
            const r = x as Record<string, unknown>
            return { part: r.part as PartId, label: String(r.label), minutes: Math.max(0, Math.round(Number(r.minutes) || 0)), tempo: Number(r.tempo) >= 30 ? Math.round(Number(r.tempo)) : null }
          })
      : undefined,
    finishedAt: typeof v.finishedAt === 'string' ? v.finishedAt : new Date().toISOString(),
  }
}

/** The listener's bar timeline, if the saved song has one (it is what the cross-check reads). */
function normHeard(raw: unknown): HeardChart | undefined {
  if (!isObj(raw) || !Array.isArray(raw.bars) || typeof raw.key !== 'string') return undefined
  const bars = raw.bars
    .filter((b): b is Record<string, unknown> => isObj(b) && Number.isFinite(Number(b.start)) && Number.isFinite(Number(b.end)) && Array.isArray(b.chords))
    .map((b) => ({ start: Number(b.start), end: Number(b.end), chords: (b.chords as unknown[]).filter((c): c is string => typeof c === 'string'), confidence: Math.min(1, Math.max(0, Number(b.confidence) || 0)) }))
  if (!bars.length) return undefined
  return {
    at: typeof raw.at === 'string' ? raw.at : new Date(0).toISOString(),
    source: raw.source === 'tab' ? 'tab' : 'file',
    key: raw.key,
    tempo: Number(raw.tempo) > 0 ? Number(raw.tempo) : 120,
    meter: Number(raw.meter) === 3 ? 3 : 4,
    confidence: Math.min(1, Math.max(0, Number(raw.confidence) || 0)),
    beatConfidence: Number(raw.beatConfidence) || 0,
    seconds: Number(raw.seconds) > 0 ? Number(raw.seconds) : bars[bars.length - 1].end,
    bars,
  }
}
function normCrossCheck(raw: unknown): CrossCheckNote | null {
  if (!isObj(raw) || typeof raw.summary !== 'string') return null
  const conf = raw.confidence === 'high' || raw.confidence === 'low' ? raw.confidence : 'medium'
  return {
    at: typeof raw.at === 'string' ? raw.at : new Date(0).toISOString(),
    mode: raw.mode === 'memory' ? 'memory' : 'web',
    searches: Math.max(0, Math.round(Number(raw.searches) || 0)),
    confidence: conf,
    summary: raw.summary,
    sources: Array.isArray(raw.sources) ? raw.sources.filter((x): x is Record<string, unknown> => isObj(x) && typeof x.url === 'string').map((x) => ({ title: String(x.title ?? x.url), url: String(x.url), used: typeof x.used === 'string' ? x.used : '' })) : [],
    doubts: Array.isArray(raw.doubts)
      ? raw.doubts
          .filter((x): x is Record<string, unknown> => isObj(x) && typeof x.section === 'string' && Number(x.bar) >= 1)
          .map((x) => ({ section: String(x.section), bar: Math.round(Number(x.bar)), heard: typeof x.heard === 'string' ? x.heard : null, published: typeof x.published === 'string' ? x.published : null, chosen: String(x.chosen ?? ''), why: String(x.why ?? '') }))
      : [],
  }
}

/** Accepts anything (old versions, hand-edited files) and returns valid AppData. */
export function normalize(raw: unknown): AppData {
  const d = defaultData()
  if (!isObj(raw)) return d
  const s = isObj(raw.settings) ? raw.settings : {}
  const ov = isObj(s.override) ? s.override : null
  d.settings = {
    planStart: isValidKey(s.planStart) ? s.planStart : d.settings.planStart,
    override:
      ov && Number(ov.block) >= 1 && Number(ov.week) >= 1 ? { block: Math.round(Number(ov.block)), week: Math.round(Number(ov.week)) } : null,
    sessionLength: s.sessionLength === 60 ? 60 : 30,
    sessionMinutes: Number(s.sessionMinutes) >= 5 ? Math.min(720, Math.round(Number(s.sessionMinutes))) : null,
    guided: s.guided === true,
    activityLog: s.activityLog !== false,
    theme: s.theme === 'light' || s.theme === 'dark' ? s.theme : 'system',
    ladderPasses: Math.min(20, Math.max(1, Math.round(Number(s.ladderPasses) || 4))),
    chime: s.chime === true,
  }
  if (Array.isArray(raw.sessions)) {
    d.sessions = raw.sessions.map(normSession).filter((x): x is Session => !!x)
    d.sessions.sort((a, b) => (a.finishedAt < b.finishedAt ? -1 : 1))
  }
  if (isObj(raw.lessonState)) {
    for (const [id, v] of Object.entries(raw.lessonState)) {
      if (isObj(v) && (v.status === 'approved' || v.status === 'candidate' || v.status === 'rejected')) {
        d.lessonState[id] = {
          status: v.status,
          youtubeId: typeof v.youtubeId === 'string' ? v.youtubeId : undefined,
          decidedAt: typeof v.decidedAt === 'string' ? v.decidedAt : undefined,
        }
      }
    }
  }
  if (isObj(raw.doneWhen)) for (const [k, v] of Object.entries(raw.doneWhen)) if (v) d.doneWhen[k] = true
  if (isObj(raw.ear)) {
    for (const [k, v] of Object.entries(raw.ear)) {
      if (!isObj(v) || typeof v.title !== 'string') continue
      d.ear[k] = {
        title: v.title,
        artist: typeof v.artist === 'string' ? v.artist : '',
        youtubeId: typeof v.youtubeId === 'string' && v.youtubeId ? v.youtubeId : null,
        about: typeof v.about === 'string' ? v.about : '',
        sections: Array.isArray(v.sections)
          ? (v.sections.filter((m) => isObj(m) && typeof m.label === 'string' && Number.isFinite(Number(m.a)) && Number.isFinite(Number(m.b))) as unknown as Moment[])
          : [],
        guide: isObj(v.guide) && isObj(v.guide.underlying) && Array.isArray(v.guide.sections) ? (v.guide as unknown as EarGuide) : null,
        guideAt: typeof v.guideAt === 'string' ? v.guideAt : null,
      }
    }
  }
  if (isObj(raw.concepts)) {
    for (const [slug, v] of Object.entries(raw.concepts)) {
      const c = normConcept(slug, v)
      if (c) d.concepts[slug] = c
    }
  }
  if (isObj(raw.gig)) {
    const g = raw.gig
    if (isObj(g.songs)) {
      for (const [id, v] of Object.entries(g.songs)) {
        if (!isObj(v) || typeof v.title !== 'string') continue
        const lay = isObj(v.layout) ? v.layout : {}
        d.gig.songs[id] = {
          id,
          title: v.title,
          artist: typeof v.artist === 'string' ? v.artist : '',
          key: typeof v.key === 'string' ? v.key : 'C',
          tempo: Number(v.tempo) > 0 ? Math.round(Number(v.tempo)) : null,
          feel: typeof v.feel === 'string' ? v.feel : '',
          sections: Array.isArray(v.sections)
            ? v.sections
                .filter((s) => isObj(s) && typeof s.label === 'string')
                .map((s, i) => {
                  const r = s as Record<string, unknown>
                  return { id: typeof r.id === 'string' ? r.id : `s${i}`, label: String(r.label), bars: typeof r.bars === 'string' ? r.bars : '', repeat: Number(r.repeat) > 1 ? Math.round(Number(r.repeat)) : null, lyrics: typeof r.lyrics === 'string' ? r.lyrics : '', note: typeof r.note === 'string' ? r.note : '' }
                })
            : [],
          form: Array.isArray(v.form) ? v.form.filter((x): x is string => typeof x === 'string') : [],
          notes: typeof v.notes === 'string' ? v.notes : '',
          tips: Array.isArray(v.tips) ? v.tips.filter((x): x is string => typeof x === 'string') : [],
          videos: isObj(v.videos) ? (Object.fromEntries(Object.entries(v.videos).filter(([, x]) => isObj(x) && typeof x.id === 'string')) as GigSong['videos']) : {},
          layout: { columns: lay.columns === 2 ? 2 : 1, font: Math.min(28, Math.max(10, Number(lay.font) || 15)), chords: lay.chords === 'numbers' || lay.chords === 'names' ? lay.chords : 'none' },
          learned: !!v.learned,
          seconds: Number(v.seconds) > 0 ? Math.round(Number(v.seconds)) : null,
          heard: normHeard(v.heard),
          crosscheck: normCrossCheck(v.crosscheck),
          updatedAt: typeof v.updatedAt === 'string' ? v.updatedAt : new Date(0).toISOString(),
        }
      }
    }
    if (isObj(g.setlists)) {
      for (const [id, v] of Object.entries(g.setlists)) {
        if (!isObj(v) || typeof v.name !== 'string') continue
        d.gig.setlists[id] = {
          id,
          name: v.name,
          items: Array.isArray(v.items) ? v.items.filter((x) => isObj(x) && typeof x.songId === 'string' && d.gig.songs[x.songId as string]).map((x) => ({ songId: String((x as Record<string, unknown>).songId), cut: !!(x as Record<string, unknown>).cut })) : [],
          createdAt: typeof v.createdAt === 'string' ? v.createdAt : new Date(0).toISOString(),
        }
      }
    }
    d.gig.order = Array.isArray(g.order) ? g.order.filter((x): x is string => typeof x === 'string' && !!d.gig.setlists[x]) : Object.keys(d.gig.setlists)
    for (const id of Object.keys(d.gig.setlists)) if (!d.gig.order.includes(id)) d.gig.order.push(id)
  }
  if (isObj(raw.coach)) {
    const c = raw.coach
    d.coach = {
      memory: typeof c.memory === 'string' && c.memory ? c.memory : null,
      lastReviewAt: typeof c.lastReviewAt === 'string' ? c.lastReviewAt : null,
      reviews: Array.isArray(c.reviews)
        ? (c.reviews.filter((r) => isObj(r) && typeof r.id === 'string' && typeof r.note === 'string' && Array.isArray(r.proposals)) as unknown as CoachReview[]).slice(-12)
        : [],
      tempoTargets: isObj(c.tempoTargets) ? Object.fromEntries(Object.entries(c.tempoTargets).filter(([, v]) => Number(v) >= 30).map(([k, v]) => [k, Math.round(Number(v))])) : {},
      rechecks: Array.isArray(c.rechecks) ? (c.rechecks.filter((r) => isObj(r) && typeof r.moduleId === 'string' && Array.isArray(r.results)) as unknown as Recheck[]).slice(-40) : [],
    }
  }
  if (Array.isArray(raw.events)) {
    d.events = raw.events.filter((e): e is AppEvent => isObj(e) && typeof e.t === 'string' && typeof e.type === 'string').slice(-3000)
  }
  if (isObj(raw.songs)) {
    for (const [k, v] of Object.entries(raw.songs)) {
      if (!isObj(v) || typeof v.title !== 'string') continue
      d.songs[k] = {
        title: v.title,
        artist: typeof v.artist === 'string' ? v.artist : '',
        youtubeId: typeof v.youtubeId === 'string' && v.youtubeId ? v.youtubeId : null,
        videoTitle: typeof v.videoTitle === 'string' ? v.videoTitle : null,
        channel: typeof v.channel === 'string' ? v.channel : null,
        rejected: Array.isArray(v.rejected) ? v.rejected.filter((x): x is string => typeof x === 'string') : [],
        sections: Array.isArray(v.sections)
          ? (v.sections.filter((m) => isObj(m) && typeof m.label === 'string' && Number.isFinite(Number(m.a)) && Number.isFinite(Number(m.b))) as unknown as Moment[])
          : [],
        chosenAt: typeof v.chosenAt === 'string' ? v.chosenAt : null,
      }
    }
  }
  if (isObj(raw.moments)) {
    for (const [id, list] of Object.entries(raw.moments)) {
      if (!Array.isArray(list)) continue
      d.moments[id] = list
        .filter(isObj)
        .map((m) => ({ label: String(m.label ?? 'Loop'), a: Number(m.a) || 0, b: Number(m.b) || 0 }))
        .filter((m) => m.b > m.a)
    }
  }
  if (isObj(raw.labTime)) {
    for (const [day, modes] of Object.entries(raw.labTime)) {
      if (!isValidKey(day) || !isObj(modes)) continue
      const row: Partial<Record<LabMode, number>> = {}
      for (const m of LAB_MODES) {
        const n = Math.round(Number(modes[m]) || 0)
        if (n > 0) row[m] = n
      }
      if (Object.keys(row).length) d.labTime[day] = row
    }
  }
  if (isObj(raw.timeLog)) {
    for (const [day, v] of Object.entries(raw.timeLog)) {
      if (!isValidKey(day) || !isObj(v)) continue
      const auto: Record<string, number> = {}
      if (isObj(v.auto)) {
        for (const [k, n] of Object.entries(v.auto)) {
          const secs = Math.round(Number(n) || 0)
          if (k && secs > 0) auto[k] = secs
        }
      }
      const adjust = Math.max(-1440, Math.min(1440, Math.round(Number(v.adjust) || 0)))
      if (Object.keys(auto).length || adjust !== 0) d.timeLog[day] = { auto, adjust }
    }
  }
  if (isObj(raw.assessment)) {
    const a = raw.assessment
    const dr = isObj(a.draft) ? a.draft : null
    d.assessment = {
      draft:
        dr && isObj(dr.answers) && Array.isArray(dr.order)
          ? { answers: dr.answers as Answers, order: dr.order.filter((x): x is string => typeof x === 'string'), startedAt: String(dr.startedAt ?? '') }
          : null,
      results: Array.isArray(a.results)
        ? (a.results.filter((r) => isObj(r) && typeof r.id === 'string' && isObj(r.skills) && Array.isArray(r.genres)) as unknown as AssessmentResult[])
        : [],
      dismissedPrompt: !!a.dismissedPrompt,
    }
  }
  if (isObj(raw.plan) && Array.isArray(raw.plan.blocks) && raw.plan.blocks.length) {
    d.plan = raw.plan as unknown as GeneratedPlan
    // Plans made before v0.5.5 don't carry their modules; rebuild them from the blocks so songs and genre can still be changed.
    if (d.plan.resultId === 'ai-result' && !Array.isArray(d.plan.modules)) {
      const modules = d.plan.blocks.map(moduleFromBlock).filter((m): m is AiModule => !!m)
      if (modules.length) d.plan = { ...d.plan, modules, sessionMinutes: d.plan.sessionMinutes ?? d.plan.blocks[0]?.weekParts?.[0]?.reduce((t, p) => t + (p.minutes?.[60] ?? 0), 0) }
    }
  }
  if (isObj(raw.previousPlan) && isValidKey(raw.previousPlan.planStart)) {
    const pp = raw.previousPlan
    d.previousPlan = {
      plan: isObj(pp.plan) && Array.isArray(pp.plan.blocks) ? (pp.plan as unknown as GeneratedPlan) : null,
      planStart: pp.planStart as DayKey,
      override: isObj(pp.override) ? { block: Number(pp.override.block) || 1, week: Number(pp.override.week) || 1 } : null,
    }
  }
  if (isObj(raw.ai)) {
    const a = raw.ai
    const iv = isObj(a.interview) ? a.interview : null
    const BLOCKS = ['skills', 'taste', 'vision']
    d.ai = {
      passcode: typeof a.passcode === 'string' ? a.passcode : '',
      interview:
        iv && Array.isArray(iv.turns) && BLOCKS.includes(iv.block as string)
          ? {
              startedAt: String(iv.startedAt ?? ''),
              block: iv.block as BlockId,
              turns: iv.turns.filter((t): t is AiTurn => isObj(t) && isObj(t.screen) && typeof t.screen.id === 'string'),
              queue: Array.isArray(iv.queue) ? (iv.queue.filter((s) => isObj(s) && typeof s.id === 'string') as AiScreen[]) : [],
              blockAsked: Math.max(0, Number(iv.blockAsked) || 0),
              notes: typeof iv.notes === 'string' ? iv.notes : null,
              summaries: isObj(iv.summaries) ? (iv.summaries as AiInterview['summaries']) : {},
              corrections: isObj(iv.corrections) ? (iv.corrections as AiInterview['corrections']) : {},
              pendingSummary: typeof iv.pendingSummary === 'string' ? iv.pendingSummary : null,
              done: !!iv.done,
            }
          : null,
      result: isObj(a.result) && isObj(a.result.profile) && Array.isArray(a.result.modules) ? (a.result as unknown as AiResult) : null,
      resultAt: typeof a.resultAt === 'string' ? a.resultAt : null,
      build:
        isObj(a.build) && Array.isArray(a.build.modules)
          ? {
              modules: (a.build.modules as AiModule[]).map((m) => ({ ...m, emphasis: m.emphasis ?? null, listening: Array.isArray(m.listening) ? m.listening : [], listen: Array.isArray(m.listen) ? m.listen : [] })),
              minutes: Number(a.build.minutes) || 30,
              days: Number(a.build.days) || 5,
              rejected: isObj(a.build.rejected)
                ? Object.fromEntries(Object.entries(a.build.rejected).map(([k, v]) => [k, Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []]))
                : {},
            }
          : null,
    }
  }
  if (isObj(raw.draft) && isValidKey(raw.draft.date)) {
    const r = raw.draft
    const el = normSeconds(r.elapsed)
    const running = typeof r.running === 'string' && PART_KEY.test(r.running) ? r.running : null
    d.draft = {
      date: r.date as DayKey,
      lengthMode: r.lengthMode === 60 ? 60 : 30,
      routineId: typeof r.routineId === 'string' ? r.routineId : null,
      elapsed: el,
      running,
      startedAt: running && Number(r.startedAt) > 0 ? Number(r.startedAt) : null,
      done: normParts(r.done),
      note: typeof r.note === 'string' ? r.note : '',
      tempo: isObj(r.tempo) ? (Object.fromEntries(Object.entries(r.tempo).filter(([p, n]) => PART_KEY.test(p) && Number(n) >= 30).map(([p, n]) => [p, Math.round(Number(n))])) as Partial<Record<PartId, number>>) : undefined,
    }
  }
  // Plans (Dec 15). Saved data from before has none: the running plan and the restorable one migrate into paused plans, once.
  if (Array.isArray(raw.plans)) {
    d.plans = raw.plans.map(normPlan).filter((p): p is Plan => !!p)
    d.activePlanId = typeof raw.activePlanId === 'string' && d.plans.some((p) => p.id === raw.activePlanId) ? raw.activePlanId : null
    // One active plan at a time; the id names it, every other "active" plan is paused.
    d.plans = d.plans.map((p) => (p.status === 'active' && p.id !== d.activePlanId ? { ...p, status: 'paused' } : p))
    if (d.activePlanId) d.plans = d.plans.map((p) => (p.id === d.activePlanId ? { ...p, status: 'active' } : p))
  } else {
    d.plans = migrateOldPlans(d, todayKey())
    d.activePlanId = null
  }
  d.planDraft = normPlan(raw.planDraft)
  return d
}

const str = (v: unknown, max = 400): string => (typeof v === 'string' ? v.slice(0, max) : '')
const ITEM_KINDS = ['concept', 'lesson', 'song', 'lick', 'lab', 'listen', 'routine', 'note']
const SOURCES = ['starter', 'typed', 'assessment', 'custom', 'migrated']

function normPart(v: unknown): Part | null {
  if (!isObj(v) || typeof v.id !== 'string' || !PART_KEY.test(v.id) || typeof v.title !== 'string') return null
  return {
    id: v.id,
    title: str(v.title, 200),
    sub: typeof v.sub === 'string' && v.sub ? str(v.sub, 600) : undefined,
    minutes: Math.min(720, Math.max(1, Math.round(Number(v.minutes) || 1))),
    ref: typeof v.ref === 'string' && v.ref ? str(v.ref, 600) : null,
    vamp: typeof v.vamp === 'string' && v.vamp ? str(v.vamp, 200) : null,
    vampBpm: Number(v.vampBpm) >= 30 && Number(v.vampBpm) <= 240 ? Math.round(Number(v.vampBpm)) : null,
  }
}

function normItem(v: unknown): Item | null {
  if (!isObj(v) || typeof v.id !== 'string' || typeof v.title !== 'string' || !ITEM_KINDS.includes(v.kind as string)) return null
  const parts = Array.isArray(v.parts) ? v.parts.map(normPart).filter((p): p is Part => !!p) : undefined
  return {
    id: v.id,
    kind: v.kind as Item['kind'],
    ref: typeof v.ref === 'string' && v.ref ? str(v.ref, 600) : null,
    title: str(v.title, 200),
    sub: typeof v.sub === 'string' && v.sub ? str(v.sub, 600) : undefined,
    minutes: Number(v.minutes) > 0 ? Math.min(720, Math.round(Number(v.minutes))) : undefined,
    done: !!v.done,
    parts: v.kind === 'routine' ? (parts ?? []) : parts?.length ? parts : undefined,
  }
}

/** A saved plan, or null when it is not one. Unknown kinds and broken rows are dropped, never the plan. */
export function normPlan(v: unknown): Plan | null {
  if (!isObj(v) || typeof v.id !== 'string' || typeof v.title !== 'string' || !Array.isArray(v.weeks)) return null
  const weeks = v.weeks
    .filter((w): w is Record<string, unknown> => isObj(w) && typeof w.id === 'string')
    .map((w) => {
      const week: Week = {
        id: w.id as string,
        title: str(w.title, 200) || 'Module',
        why: str(w.why, 600),
        // undefined = saved before Dec 18: take the concept from its item; null = the player chose none
        concept: typeof w.concept === 'string' && w.concept ? str(w.concept, 80) : null,
        items: Array.isArray(w.items) ? w.items.map(normItem).filter((i): i is Item => !!i) : [],
        done: !!w.done,
      }
      return w.concept === undefined ? deriveWeekConcept(week) : week
    })
  const status = v.status === 'active' || v.status === 'done' ? v.status : 'paused'
  return {
    id: v.id,
    title: str(v.title, 200) || 'Plan',
    goal: typeof v.goal === 'string' && v.goal ? str(v.goal, 600) : null,
    source: SOURCES.includes(v.source as string) ? (v.source as Plan['source']) : 'custom',
    startedAt: typeof v.startedAt === 'string' ? v.startedAt : new Date(0).toISOString(),
    weeks,
    current: Math.min(Math.max(0, weeks.length - 1), Math.max(0, Math.round(Number(v.current) || 0))),
    status,
    notes: typeof v.notes === 'string' && v.notes ? str(v.notes, 2000) : undefined,
    nudgeDays: v.nudgeDays === null ? null : Number(v.nudgeDays) >= 1 ? Math.min(365, Math.round(Number(v.nudgeDays))) : 10,
    currentSince: isValidKey(v.currentSince) ? v.currentSince : null,
  }
}

/* ---------------- persistence ---------------- */

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function writeStorage(key: string, value: string | null): boolean {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

function load(): AppData {
  const raw = readStorage(STORAGE_KEY)
  if (!raw) return defaultData()
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const d = normalize(parsed)
    // Saved before the Dec 15 plans: the old plan was just migrated; write it back once.
    if (isObj(parsed) && !Array.isArray(parsed.plans) && d.plans.length) writeStorage(STORAGE_KEY, JSON.stringify(d))
    return d
  } catch {
    return defaultData()
  }
}

let data: AppData = load()
let saveOk = true
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((l) => l())
}

export function getData(): AppData {
  return data
}

/** Whether the last write to localStorage worked (private mode, full storage…). */
export function storageHealthy(): boolean {
  return saveOk
}

export function setData(next: AppData) {
  data = next
  saveOk = writeStorage(STORAGE_KEY, JSON.stringify(next))
  emit()
}

export function update(fn: (d: AppData) => AppData) {
  setData(fn(data))
}

export function updateSettings(patch: Partial<Settings>) {
  update((d) => ({ ...d, settings: { ...d.settings, ...patch } }))
}

export function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

// Keep several open tabs in sync.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      data = load()
      emit()
    }
  })
}

export function useData(): AppData {
  return useSyncExternalStore(subscribe, getData, getData)
}

/* ---------------- export / import / reset ---------------- */

export type BackupFile = {
  app: 'practice-coach'
  exportedAt: string
  data: AppData
  /** Fretboard Lab's own saved settings, so a restore brings those back too. */
  fretboardLab: unknown
}

export function buildBackup(): BackupFile {
  let lab: unknown = null
  try {
    lab = JSON.parse(readStorage(LAB_STORAGE_KEY) || 'null')
  } catch {
    lab = null
  }
  return { app: 'practice-coach', exportedAt: new Date().toISOString(), data, fretboardLab: lab }
}

export function exportFileName(): string {
  return `practice-coach-backup-${todayKey()}.json`
}

/** Returns a human summary on success; throws an Error with a readable message on failure. */
export function importBackup(text: string): string {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error("That file isn't valid JSON.")
  }
  if (!isObj(parsed)) throw new Error("That file doesn't look like a Practice Coach backup.")
  // Accept both the wrapped backup and a bare AppData object.
  const inner = parsed.app === 'practice-coach' && isObj(parsed.data) ? parsed.data : parsed
  if (!isObj(inner) || !('settings' in inner || 'sessions' in inner)) {
    throw new Error("That file doesn't look like a Practice Coach backup.")
  }
  const next = normalize(inner)
  setData(next)
  if ('fretboardLab' in parsed && parsed.fretboardLab) {
    writeStorage(LAB_STORAGE_KEY, JSON.stringify(parsed.fretboardLab))
  }
  return `Restored ${next.sessions.length} session${next.sessions.length === 1 ? '' : 's'}.`
}

export function resetAll() {
  writeStorage(LAB_STORAGE_KEY, null)
  setData(defaultData())
}

/** Store key for a song (same as earKey). */
export const songKey = (title: string, artist: string) => earKey(title, artist)

/** Store key for a learn-by-ear piece. */
export function earKey(title: string, artist: string): string {
  return `${title}|${artist}`.toLowerCase().replace(/[’'"().,!?]/g, '').replace(/\s+/g, ' ').trim()
}
