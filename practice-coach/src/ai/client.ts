/**
 * Talks to the app's own server functions (/api/*), which talk to Claude.
 * The passcode lives in the store; every AI request sends it.
 */
import type { AiModule, AiResultCore, EarGuide, EarRequest, InterviewRequest, InterviewResponse, ModuleRequest, ModulesRequest, ResultsRequest, SongsRequest, SongsResponse, VideoHit, VideoSearchRequest, Review, ReviewRequest, RecheckRequest, RecheckResponse, Chart, ChartRequest, CrossCheckRequest, CrossCheckResult, PlaylistRead, PlaylistRequest, LyricsRequest, LyricsResult, SongSearchRequest, SongSearchHit, PlanDraft, PlanDraftRequest, ConceptRequest, ConceptWrite } from '../../api/_lib/schemas'
import { getData } from '../store/store'

export class AiClientError extends Error {
  status: number
  retryable: boolean
  constructor(status: number, message: string, retryable = false) {
    super(message)
    this.status = status
    this.retryable = retryable
  }
}

const base = () => (import.meta.env.BASE_URL === './' ? '' : import.meta.env.BASE_URL.replace(/\/$/, ''))

/** One automatic retry on a retryable failure (busy AI, dropped connection, a structured answer that failed to parse). All AI routes are stateless, so a retry is safe. */
async function call<T>(path: string, body: unknown, passcode?: string, retry = true): Promise<T> {
  try {
    return await once<T>(path, body, passcode)
  } catch (e) {
    if (retry && e instanceof AiClientError && e.retryable && path !== 'auth') {
      await new Promise((r) => setTimeout(r, 1500))
      return once<T>(path, body, passcode)
    }
    throw e
  }
}

async function once<T>(path: string, body: unknown, passcode?: string): Promise<T> {
  const code = passcode ?? getData().ai.passcode
  let res: Response
  try {
    res = await fetch(`${base()}/api/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-passcode': code },
      body: JSON.stringify(body ?? {}),
    })
  } catch {
    throw new AiClientError(0, 'No connection. The AI coach needs the internet.', true)
  }
  let data: { error?: string; retryable?: boolean } & Record<string, unknown> = {}
  try {
    data = await res.json()
  } catch {
    /* non-JSON error page */
  }
  if (!res.ok) throw new AiClientError(res.status, data.error ?? `Server error (${res.status}).`, data.retryable ?? res.status >= 500)
  return data as T
}

export type Health = {
  ok: boolean
  ai: boolean
  passcode: boolean
  /** Short commit of the deployment that answered (null off Vercel). */
  build?: string | null
  key?: 'ok' | 'invalid' | 'unreachable' | 'missing'
  detail?: string | null
  checkedAt?: string
}

/** Is there a server with the AI configured behind this site? Cached per page load. */
let healthPromise: Promise<Health | null> | null = null
export function health(force = false): Promise<Health | null> {
  if (!healthPromise || force) {
    healthPromise = fetch(`${base()}/api/health`, { cache: 'no-store' })
      .then(async (r) => (r.ok ? ((await r.json()) as Health) : null))
      .catch(() => null)
  }
  return healthPromise
}

export const verifyPasscode = (code: string) => call<{ ok: boolean }>('auth', {}, code)
export const nextScreens = (req: InterviewRequest) => call<InterviewResponse>('interview', req)
export const getResults = (req: ResultsRequest) => call<AiResultCore>('results', req)
export const getModules = (req: ModulesRequest) => call<{ modules: AiModule[] }>('modules', req)
export const writeModule = (req: ModuleRequest) => call<AiModule>('module', req)
export const getEarGuide = (req: EarRequest) => call<EarGuide>('ear', req)
export const getSongs = (req: SongsRequest) => call<SongsResponse>('songs', req)
export const getReview = (req: ReviewRequest) => call<Review>('review', req)
export const getRecheck = (req: RecheckRequest) => call<RecheckResponse>('recheck', req)
export const getChart = (req: ChartRequest) => call<Chart>('chart', req)
/** The cross-check reads the web and can run minutes, so it is never retried on its own; the player presses the button again. */
export const getCrossCheck = (req: CrossCheckRequest) => call<CrossCheckResult>('crosscheck', req, undefined, false)
export const readPlaylistLink = (req: PlaylistRequest) => call<PlaylistRead>('playlist', req)
export const findLyricsFor = (req: LyricsRequest) => call<LyricsResult>('lyrics', req)
export const searchSongs = (req: SongSearchRequest) => call<{ hits: SongSearchHit[] }>('songsearch', req)
export const draftPlan = (req: PlanDraftRequest) => call<PlanDraft>('plan-draft', req)
export const searchVideos = (req: VideoSearchRequest) => call<{ results: VideoHit[]; source: 'api' | 'page' }>('video-search', req)
/** The coach writes the layers of a concept page (30–60 s); the page shows the wait, so no automatic retry on top. */
export const writeConceptPage = (req: ConceptRequest) => call<ConceptWrite>('concept', req, undefined, false)
