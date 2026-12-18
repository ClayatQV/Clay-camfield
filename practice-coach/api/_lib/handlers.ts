/**
 * The three AI routes as plain functions (input → output), so Vercel
 * functions and the local Vite dev server run the same code.
 */
import { AiError, ask, askWeb } from './claude.js'
import { cleanLabQuery } from './lab-vocab.js'
import { BLOCK_BUDGET, chartSystem, chartUser, crosscheckSystem, crosscheckUser, earSystem, earUser, planDraftSystem, planDraftUser, recheckSystem, recheckUser, reviewSystem, reviewUser, songsSystem, songsUser, interviewSystem, interviewUser, moduleSystem, moduleUser, modulesSystem, modulesUser, resultsSystem, resultsUser } from './prompts.js'
import {
  EarGuideSchema,
  type EarGuide,
  type EarRequest,
  SongsResponseSchema,
  type SongsRequest,
  type SongsResponse,
  ReviewSchema,
  type Review,
  type ReviewRequest,
  RecheckResponseSchema,
  type RecheckRequest,
  type RecheckResponse,
  ChartSchema,
  type Chart,
  type ChartRequest,
  CrossCheckSchema,
  type CrossCheckRequest,
  type CrossCheckResult,
  InterviewResponseSchema,
  ModuleSchema,
  ModulesSchema,
  ResultCoreSchema,
  type AiModule,
  type AiResultCore,
  type ModulesRequest,
  type InterviewRequest,
  type InterviewResponse,
  type ModuleRequest,
  type ResultsRequest,
  PlanDraftSchema,
  type PlanDraft,
  type PlanDraftRequest,
} from './schemas.js'

export async function interview(req: InterviewRequest): Promise<InterviewResponse> {
  const out = await ask({
    system: interviewSystem(),
    user: interviewUser(req),
    schema: InterviewResponseSchema,
    effort: 'low',
    maxTokens: 4000,
  })
  // Hard stops the model must not exceed.
  const budget = BLOCK_BUDGET[req.block].screens
  const room = Math.max(0, budget - req.blockAsked)
  if (out.screens.length > room) out.screens = out.screens.slice(0, room)
  if (room === 0 && !out.blockDone) {
    out.blockDone = true
    out.summary = out.summary ?? 'That’s this block. Continue when you’re ready.'
  }
  // Never hand the app an unanswerable screen.
  out.screens = out.screens.filter((s) => {
    if (['one', 'multi', 'quiz', 'rank', 'grid'].includes(s.kind) && !(s.options && s.options.length >= 2)) return false
    if (s.kind === 'quiz' && !s.options!.some((o) => o.id === s.correct)) return false
    return true
  })
  const used = new Set(req.turns.map((t) => t.screen.id))
  out.screens = out.screens.map((s, i) => (used.has(s.id) ? { ...s, id: `${s.id}-${req.turns.length + i}` } : s))
  if (!out.screens.length && !out.blockDone) {
    out.blockDone = true
    out.summary = out.summary ?? 'That’s this block.'
  }
  return out
}

function cleanModule(m: AiModule): AiModule {
  const seen = new Set<string>()
  const songs = m.application.songs.filter((s) => {
    const k = `${s.title}|${s.artist}`.toLowerCase()
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
  return {
    ...m,
    listening: (m.listening ?? []).slice(0, 2),
    listen: (m.listen ?? []).slice(0, 3),
    application: { ...m.application, songs },
    warmups: m.warmups.map((w) => ({ ...w, lab: cleanLabQuery(w.lab) })),
    concept: { ...m.concept, lab: cleanLabQuery(m.concept.lab), vamp: m.concept.vamp?.slice(0, 120) ?? null, vampBpm: m.concept.vampBpm && m.concept.vampBpm >= 40 && m.concept.vampBpm <= 200 ? m.concept.vampBpm : null },
  }
}

/** Everything except the curriculum (one call, kept under Vercel's time limit). */
export async function results(req: ResultsRequest): Promise<AiResultCore> {
  return ask({ system: resultsSystem(), user: resultsUser(req), schema: ResultCoreSchema, effort: 'medium', maxTokens: 12000, fast: true })
}

/** The curriculum, written from the core results (second call). */
export async function modules(req: ModulesRequest): Promise<AiModule[]> {
  const out = await ask({ system: modulesSystem(), user: modulesUser({ turns: req.turns, core: req.core }), schema: ModulesSchema, effort: 'medium', maxTokens: 12000, fast: true })
  return out.modules.map(cleanModule)
}

/** New songs for a module's application, in a chosen genre (the rest of the module stays). */
export async function songs(req: SongsRequest): Promise<SongsResponse> {
  const out = await ask({ system: songsSystem(), user: songsUser(req), schema: SongsResponseSchema, effort: 'medium', maxTokens: 2500, fast: true })
  const ex = new Set(req.exclude.map((t) => t.toLowerCase()))
  const seen = new Set<string>()
  const songs = out.songs.filter((s) => {
    const k = s.title.toLowerCase()
    if (ex.has(k) || seen.has(k)) return false
    seen.add(k)
    return true
  })
  return { ...out, songs }
}

/** Sites the cross-check never searches or reads: their terms forbid scraping. */
const NO_SCRAPE = ['ultimate-guitar.com']

/**
 * The cross-check: Claude searches for published charts and other versions,
 * reconciles them with what the listener heard bar by bar, names the sections
 * from the lyrics and flags every bar still in doubt. If the web tools are
 * refused for this account (a 4xx from the API, not a timeout), it checks from
 * memory instead and says so, so the player still gets a labelled answer.
 */
export async function crosscheck(req: CrossCheckRequest): Promise<CrossCheckResult> {
  const system = crosscheckSystem()
  const user = crosscheckUser(req)
  try {
    const r = await askWeb({ system, user, schema: CrossCheckSchema, effort: 'high', maxTokens: 16_000, searches: 8, fetches: 6, blocked: NO_SCRAPE })
    return { ...r.data, web: { searches: r.searches, fetches: r.fetches, mode: 'web' } }
  } catch (e) {
    if (!(e instanceof AiError) || !/^AI error \(4\d\d\)/.test(e.message)) throw e
    console.error('crosscheck: web tools refused, checking from memory:', e.message)
    const data = await ask({
      system: `${system}\nTHIS RUN: the web tools are unavailable. Check from memory only, leave sources empty, and say in the summary that no published chart could be read.`,
      user,
      schema: CrossCheckSchema,
      effort: 'medium',
      maxTokens: 8000,
    })
    return { ...data, web: { searches: 0, fetches: 0, mode: 'memory' } }
  }
}

/** A gig chart in Nashville numbers, written from memory and marked with a confidence. */
export async function chart(req: ChartRequest): Promise<Chart> {
  return ask({ system: chartSystem(), user: chartUser(req), schema: ChartSchema, effort: 'medium', maxTokens: 3000 })
}

/** Two questions with right answers when a module ends; the skill map moves on proof. */
export async function recheck(req: RecheckRequest): Promise<RecheckResponse> {
  const out = await ask({ system: recheckSystem(), user: recheckUser(req), schema: RecheckResponseSchema, effort: 'low', maxTokens: 2000 })
  const ok = out.screens.filter((s) => (s.kind === 'quiz' && s.options && s.options.length >= 2 && s.correct) || s.kind === 'yn').slice(0, 2)
  return { screens: ok }
}

/** The weekly review: observations and small proposals, each with evidence. */
export async function review(req: ReviewRequest): Promise<Review> {
  const out = await ask({ system: reviewSystem(), user: reviewUser(req), schema: ReviewSchema, effort: 'medium', maxTokens: 4000, fast: true })
  const seen = new Set<string>()
  const proposals = out.proposals
    .filter((p) => {
      if (seen.has(p.id)) return false
      seen.add(p.id)
      return true
    })
    .slice(0, 4)
    .map((p) => (p.change.warmup ? { ...p, change: { ...p.change, warmup: { ...p.change.warmup, lab: cleanLabQuery(p.change.warmup.lab) } } } : p))
  return { ...out, proposals }
}

/** A learn-it-by-ear guide for a piece with no transcription. */
export async function ear(req: EarRequest): Promise<EarGuide> {
  const out = await ask({ system: earSystem(), user: earUser(req), schema: EarGuideSchema, effort: 'medium', maxTokens: 5000, fast: true })
  return { ...out, sections: out.sections.map((s) => ({ ...s, lab: cleanLabQuery(s.lab) })) }
}

export async function module(req: ModuleRequest): Promise<AiModule> {
  const out = await ask({ system: moduleSystem(), user: moduleUser(req), schema: ModuleSchema, effort: 'medium', maxTokens: 4000, fast: true })
  return cleanModule(out)
}

/**
 * A plan draft from a typed goal, a concept or a week to fill (Dec 15 plans).
 * Lab presets are validated, lesson ids must be in the library sent, and the
 * sizes are capped; the player edits the rest.
 */
export async function planDraft(req: PlanDraftRequest): Promise<PlanDraft> {
  // Thinking counts against max_tokens and a four-module draft is 6–10k tokens of JSON by itself: 9000 cut the first live draft off mid-string.
  const out = await ask({ system: planDraftSystem(), user: planDraftUser(req), schema: PlanDraftSchema, effort: 'medium', maxTokens: 32_000, fast: true })
  const lessonIds = new Set(req.library.map((l) => l.id))
  const gigIds = new Set(req.gigSongs.map((g) => g.id))
  const vamp = (v: string | null | undefined) => (v && v.trim() ? v.trim().slice(0, 120) : null)
  const bpm = (b: number | null | undefined) => (b && b >= 40 && b <= 200 ? Math.round(b) : null)
  const weeks = (req.fill ? out.weeks.slice(0, 1) : out.weeks.slice(0, req.weeks ?? 8)).map((w) => ({
    title: w.title.trim().slice(0, 120) || 'Module',
    why: w.why.trim().slice(0, 400),
    concept: (w.concept ?? '').trim().slice(0, 60) || w.title.trim().slice(0, 60) || 'Module',
    items: w.items.slice(0, 12).map((it) => ({
      ...it,
      title: it.title.trim().slice(0, 120),
      sub: it.sub?.trim().slice(0, 300) || null,
      minutes: it.minutes && it.minutes > 0 ? Math.min(120, Math.round(it.minutes)) : null,
      concept: it.kind === 'concept' ? (it.concept ?? it.title).trim().slice(0, 60) : null,
      lab: it.kind === 'lab' ? cleanLabQuery(it.lab) : null,
      lesson: it.kind === 'lesson' && it.lesson && lessonIds.has(it.lesson) ? it.lesson : null,
      gig: it.kind === 'song' && it.gig && gigIds.has(it.gig) ? it.gig : null,
      song: it.kind === 'song' && it.song?.title ? it.song : null,
      vamp: vamp(it.vamp),
      vampBpm: bpm(it.vampBpm),
      parts:
        it.kind === 'routine'
          ? (it.parts ?? []).slice(0, 8).map((p) => ({
              ...p,
              title: p.title.trim().slice(0, 120),
              sub: p.sub?.trim().slice(0, 300) || null,
              minutes: Math.min(120, Math.max(1, Math.round(p.minutes))),
              lab: cleanLabQuery(p.lab),
              lesson: p.lesson && lessonIds.has(p.lesson) ? p.lesson : null,
              song: p.song?.title ? p.song : null,
              vamp: vamp(p.vamp),
              vampBpm: bpm(p.vampBpm),
            }))
          : null,
    })),
  }))
  return { ...out, title: out.title.trim().slice(0, 120) || req.goal.slice(0, 120), goal: out.goal.trim().slice(0, 300), weeks: weeks.length ? weeks : [{ title: req.goal.slice(0, 120), why: '', concept: req.goal.slice(0, 60), items: [] }] }
}
