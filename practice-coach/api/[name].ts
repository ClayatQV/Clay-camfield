/**
 * One serverless function for every /api/<name> route. Vercel's Hobby plan
 * allows 12 functions per deployment and we passed that, so the routes are
 * dispatched here by the last path segment instead of one file each.
 */
import { keyCheck } from './_lib/claude.js'
import { chart, crosscheck, ear, interview, module as writeModule, modules, planDraft, recheck, results, review, songs } from './_lib/handlers.js'
import { json, readBody, route } from './_lib/http.js'
import { generateLicks, LickGenRequestSchema } from './_lib/licks.js'
import { findMoments, MomentError, MomentRequestSchema } from './_lib/moments.js'
import { findLyrics, searchSongs } from './_lib/lyrics.js'
import { readPlaylist } from './_lib/playlist.js'
import {
  ChartRequestSchema,
  CrossCheckRequestSchema,
  EarRequestSchema,
  InterviewRequestSchema,
  LyricsRequestSchema,
  ModuleRequestSchema,
  ModulesRequestSchema,
  PlanDraftRequestSchema,
  PlaylistRequestSchema,
  RecheckRequestSchema,
  ResultsRequestSchema,
  ReviewRequestSchema,
  SongSearchRequestSchema,
  SongsRequestSchema,
  VideoSearchRequestSchema } from './_lib/schemas.js'
import { searchVideos } from './_lib/video-search.js'

export const maxDuration = 300

type Handler = (req: Request) => Promise<Response>

// `ai` says a key is set; `key` says whether Anthropic still accepts it (checked for real, cached).
// `build` is the short commit Vercel deployed (its own VERCEL_GIT_COMMIT_SHA), so a redeploy can be
// seen landing from outside: an env-var change only reaches the app through a fresh deployment.
const health: Handler = async () =>
  json({
    ok: true,
    ai: !!process.env.ANTHROPIC_API_KEY,
    passcode: !!process.env.APP_PASSCODE,
    youtube: !!process.env.YOUTUBE_API_KEY,
    build: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    ...(await keyCheck()),
  })

const ROUTES: Record<string, Handler> = {
  health: route(health, { auth: false }),
  auth: route(async () => json({ ok: true })),
  interview: route(async (req) => {
    const body = await readBody(req, InterviewRequestSchema)
    if (!body.ok) return body.res
    return json(await interview(body.data))
  }),
  results: route(async (req) => {
    const body = await readBody(req, ResultsRequestSchema)
    if (!body.ok) return body.res
    return json(await results(body.data))
  }),
  modules: route(async (req) => {
    const body = await readBody(req, ModulesRequestSchema)
    if (!body.ok) return body.res
    return json({ modules: await modules(body.data) })
  }),
  module: route(async (req) => {
    const body = await readBody(req, ModuleRequestSchema)
    if (!body.ok) return body.res
    return json(await writeModule(body.data))
  }),
  songs: route(async (req) => {
    const body = await readBody(req, SongsRequestSchema)
    if (!body.ok) return body.res
    return json(await songs(body.data))
  }),
  ear: route(async (req) => {
    const body = await readBody(req, EarRequestSchema)
    if (!body.ok) return body.res
    return json(await ear(body.data))
  }),
  'video-search': route(async (req) => {
    const body = await readBody(req, VideoSearchRequestSchema)
    if (!body.ok) return body.res
    try {
      return json(await searchVideos(body.data.q, body.data.exclude ?? []))
    } catch (e) {
      return json({ error: `Video search failed (${e instanceof Error ? e.message : 'unknown'}). Paste a link instead.`, retryable: true }, 502)
    }
  }),
  review: route(async (req) => {
    const body = await readBody(req, ReviewRequestSchema)
    if (!body.ok) return body.res
    return json(await review(body.data))
  }),
  recheck: route(async (req) => {
    const body = await readBody(req, RecheckRequestSchema)
    if (!body.ok) return body.res
    return json(await recheck(body.data))
  }),
  chart: route(async (req) => {
    const body = await readBody(req, ChartRequestSchema)
    if (!body.ok) return body.res
    return json(await chart(body.data))
  }),
  crosscheck: route(async (req) => {
    const body = await readBody(req, CrossCheckRequestSchema)
    if (!body.ok) return body.res
    return json(await crosscheck(body.data))
  }),
  playlist: route(async (req) => {
    const body = await readBody(req, PlaylistRequestSchema)
    if (!body.ok) return body.res
    try {
      return json(await readPlaylist(body.data.url))
    } catch (e) {
      return json({ error: e instanceof Error ? e.message : 'Could not read that playlist.' }, 502)
    }
  }),
  lyrics: route(async (req) => {
    const body = await readBody(req, LyricsRequestSchema)
    if (!body.ok) return body.res
    try {
      const hit = await findLyrics(body.data.title, body.data.artist, body.data.seconds ?? null)
      if (!hit) return json({ error: 'No lyrics found for that title. Try adding the artist, or paste them.' }, 404)
      return json(hit)
    } catch (e) {
      return json({ error: `Lyrics lookup failed (${e instanceof Error ? e.message : 'unknown'}).`, retryable: true }, 502)
    }
  }),
  'plan-draft': route(async (req) => {
    const body = await readBody(req, PlanDraftRequestSchema)
    if (!body.ok) return body.res
    return json(await planDraft(body.data))
  }),
  // v0.2: the offline lick generator. Only the generate script calls it; players never do.
  'find-moments': route(async (req) => {
    const body = await readBody(req, MomentRequestSchema)
    if (!body.ok) return body.res
    try {
      return json(await findMoments(body.data))
    } catch (e) {
      if (e instanceof MomentError) return json({ error: e.message }, e.status)
      throw e
    }
  }),
  'generate-licks': route(async (req) => {
    const body = await readBody(req, LickGenRequestSchema)
    if (!body.ok) return body.res
    return json(await generateLicks(body.data))
  }),
  songsearch: route(async (req) => {
    const body = await readBody(req, SongSearchRequestSchema)
    if (!body.ok) return body.res
    try {
      return json({ hits: await searchSongs(body.data.q) })
    } catch (e) {
      return json({ error: `Song search failed (${e instanceof Error ? e.message : 'unknown'}).`, retryable: true }, 502)
    }
  }),
}

function nameOf(req: Request): string {
  const path = new URL(req.url).pathname.replace(/\/+$/, '')
  return decodeURIComponent(path.slice(path.lastIndexOf('/') + 1))
}

async function dispatch(req: Request): Promise<Response> {
  const h = ROUTES[nameOf(req)]
  return h ? h(req) : json({ error: 'No such route.' }, 404)
}

export const GET = dispatch
export const POST = dispatch
export const OPTIONS = dispatch
