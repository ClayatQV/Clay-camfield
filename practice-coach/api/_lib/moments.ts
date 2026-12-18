/**
 * Moment finder (v0.2 §4): creator moments for a concept from trusted channels.
 *
 * What it reads: titles, descriptions and the chapters written as timestamps in
 * a description, through the YouTube Data API v3 (channels.list by handle →
 * the uploads playlist → playlistItems.list → videos.list). Never search.list,
 * never a download of video, audio, frames or captions. The coach then tags
 * chapters against the concept from that text alone and may quote it; code
 * checks every quote is verbatim creator text before it is kept.
 */
import { z } from 'zod'
import { ask } from './claude.js'

export const CONCEPT_KEYWORDS: Record<string, string[]> = {
  diminished: ['diminished', 'dim7', 'dim 7', '°7', 'half-whole', 'half whole', 'half/whole', 'whole-half', 'whole half', 'b9', '♭9', 'flat 9', 'flat nine', 'flat-9', '7b9', 'symmetric'],
}

export type ChannelSeed = { handle: string; name: string; channelId: string | null; confirmed: boolean }
export type ResolvedChannel = { handle: string; name: string; channelId: string; uploads: string; title: string }
export type Chapter = { title: string; start: number; end: number }
export type VideoInfo = {
  id: string
  channelId: string
  channelTitle: string
  title: string
  description: string
  duration: number
  embeddable: boolean
  publishedAt: string
  chapters: Chapter[]
}
export type FoundMoment = {
  id: string
  conceptId: string
  youtubeId: string
  channel: string
  channelId: string
  videoTitle: string
  chapterTitle: string
  start: number
  end: number
  tags: string[]
  claim: string
  status: 'found'
}

const API = 'https://www.googleapis.com/youtube/v3'

async function api<T>(path: string, params: Record<string, string>, key: string): Promise<T> {
  const u = new URL(`${API}/${path}`)
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v)
  u.searchParams.set('key', key)
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 20000)
  try {
    const res = await fetch(u.toString(), { headers: { accept: 'application/json' }, signal: ctl.signal })
    const text = await res.text()
    if (!res.ok) {
      let reason = ''
      try {
        reason = (JSON.parse(text) as { error?: { message?: string } }).error?.message ?? ''
      } catch {
        /* keep */
      }
      throw new Error(`YouTube ${path} ${res.status}${reason ? `: ${reason.slice(0, 200)}` : ''}`)
    }
    return JSON.parse(text) as T
  } finally {
    clearTimeout(timer)
  }
}

/** ISO 8601 duration (PT1H2M3S) → seconds. */
export function parseDuration(iso: string): number {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso.trim())
  if (!m) return 0
  return (Number(m[1] ?? 0) * 24 + Number(m[2] ?? 0)) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0)
}

const toSeconds = (ts: string) => ts.split(':').map(Number).reduce((s, n) => s * 60 + n, 0)
const TS = String.raw`(?:\d{1,2}:)?\d{1,2}:\d{2}`
const LEAD = new RegExp(String.raw`^\s*[\[(]?(${TS})[\])]?\s*[-–—:|.)]?\s*(.+?)\s*$`)
const TRAIL = new RegExp(String.raw`^\s*(.+?)\s*[-–—(:|]?\s*[\[(]?(${TS})[\])]?\s*$`)

/**
 * Chapters from the timestamp lines of a description ("0:00 Intro",
 * "[1:23] The trick", "The trick - 1:23"). Needs two or more, in order; a
 * chapter ends where the next starts, the last one 45 s after its start or at
 * the end of the video. Nothing else in the description is read as a chapter.
 */
export function parseChapters(description: string, duration: number): Chapter[] {
  const found: { title: string; start: number }[] = []
  for (const raw of description.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    let m = LEAD.exec(line)
    let title: string | undefined
    let start: number | undefined
    if (m) {
      start = toSeconds(m[1])
      title = m[2]
    } else if ((m = TRAIL.exec(line))) {
      start = toSeconds(m[2])
      title = m[1]
    }
    if (title === undefined || start === undefined) continue
    title = title.replace(/^[-–—:|.)\s]+|[-–—:|(\s]+$/g, '').trim()
    if (!title || title.length > 120 || /https?:\/\//i.test(title)) continue
    if (duration > 0 && start >= duration) continue
    found.push({ title, start })
  }
  if (found.length < 2) return []
  // keep the first run that is strictly increasing from its first entry
  const run: { title: string; start: number }[] = []
  for (const f of found) {
    if (run.length && f.start <= run[run.length - 1].start) continue
    run.push(f)
  }
  if (run.length < 2) return []
  return run.map((c, i) => {
    const next = run[i + 1]?.start
    const end = next !== undefined ? next : duration > 0 ? Math.min(duration, c.start + 45) : c.start + 45
    return { title: c.title, start: c.start, end: Math.max(end, c.start + 5) }
  })
}

/** How much a video's text is about the concept: title hits weigh most, then chapters, then the description. */
export function candidateScore(v: Pick<VideoInfo, 'title' | 'description' | 'chapters'>, keywords: string[]): number {
  const has = (s: string) => keywords.filter((k) => s.toLowerCase().includes(k.toLowerCase())).length
  const chapterHits = v.chapters.reduce((n, c) => n + (has(c.title) ? 1 : 0), 0)
  return has(v.title) * 5 + chapterHits * 3 + Math.min(3, has(v.description))
}

export async function resolveChannel(seed: ChannelSeed, key: string): Promise<ResolvedChannel> {
  type Res = { items?: { id: string; snippet?: { title?: string }; contentDetails?: { relatedPlaylists?: { uploads?: string } } }[] }
  const params: Record<string, string> = seed.channelId ? { id: seed.channelId } : { forHandle: seed.handle.replace(/^@/, '') }
  const r = await api<Res>('channels', { part: 'snippet,contentDetails', ...params }, key)
  const it = r.items?.[0]
  if (!it?.id || !it.contentDetails?.relatedPlaylists?.uploads) throw new Error(`channel not found: ${seed.handle}`)
  return { handle: seed.handle, name: seed.name, channelId: it.id, uploads: it.contentDetails.relatedPlaylists.uploads, title: it.snippet?.title ?? seed.name }
}

export async function listUploads(uploads: string, key: string, max: number): Promise<string[]> {
  type Res = { items?: { contentDetails?: { videoId?: string } }[]; nextPageToken?: string }
  const ids: string[] = []
  let token: string | undefined
  while (ids.length < max) {
    const r = await api<Res>('playlistItems', { part: 'contentDetails', playlistId: uploads, maxResults: '50', ...(token ? { pageToken: token } : {}) }, key)
    for (const it of r.items ?? []) if (it.contentDetails?.videoId) ids.push(it.contentDetails.videoId)
    token = r.nextPageToken
    if (!token || !(r.items ?? []).length) break
  }
  return ids.slice(0, max)
}

export async function videoDetails(ids: string[], key: string): Promise<VideoInfo[]> {
  type Res = { items?: { id: string; snippet?: { title?: string; description?: string; channelId?: string; channelTitle?: string; publishedAt?: string }; contentDetails?: { duration?: string }; status?: { embeddable?: boolean; privacyStatus?: string } }[] }
  const out: VideoInfo[] = []
  for (let i = 0; i < ids.length; i += 50) {
    const r = await api<Res>('videos', { part: 'snippet,contentDetails,status', id: ids.slice(i, i + 50).join(',') }, key)
    for (const it of r.items ?? []) {
      const duration = parseDuration(it.contentDetails?.duration ?? '')
      const description = it.snippet?.description ?? ''
      out.push({
        id: it.id,
        channelId: it.snippet?.channelId ?? '',
        channelTitle: it.snippet?.channelTitle ?? '',
        title: it.snippet?.title ?? '',
        description,
        duration,
        embeddable: it.status?.embeddable !== false && (it.status?.privacyStatus ?? 'public') === 'public',
        publishedAt: it.snippet?.publishedAt ?? '',
        chapters: parseChapters(description, duration),
      })
    }
  }
  return out
}

/* ---------------- tagging: the coach reads creator text only ---------------- */

const PickSchema = z.object({
  picks: z
    .array(
      z.object({
        video: z.string().min(1).max(20),
        /** index into the video's chapters; -1 = the whole video when it has no chapters and its title is about the concept */
        chapter: z.number().int().min(-1).max(200),
        tags: z.array(z.string().min(1).max(40)).max(6),
        /** verbatim words from the title, chapter title or description */
        quote: z.string().max(240),
        fit: z.enum(['direct', 'related']),
      }),
    )
    .max(60),
})

export const TAGS = ['rule', 'arpeggio', 'scale', 'voicings', 'licks', 'comping', 'resolution', 'theory', 'on a tune', 'solo', 'demonstration', 'exercise'] as const

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim()

/** True when the quote is the creator's own text: a verbatim run of the title, a chapter title or the description. */
export function verifyQuote(quote: string, v: Pick<VideoInfo, 'title' | 'description' | 'chapters'>): boolean {
  const q = norm(quote)
  if (q.length < 3) return false
  const hay = norm([v.title, ...v.chapters.map((c) => c.title), v.description].join('\n'))
  return hay.includes(q)
}

function tagSystem(concept: string): string {
  return `You index guitar-lesson videos for a practice app. You are given, for one concept ("${concept}"), the TEXT a creator published: video titles, descriptions, and chapter titles with their timestamps. You have not watched or heard anything, and you say nothing the text does not say.
Pick the chapters that are ABOUT the concept: where the creator's own words name it (the diminished chord, scale or arpeggio; dim7 / °7; half-whole or whole-half; the ♭9 / b9 / flat nine over a dominant; 7b9). A chapter that merely might touch it is not picked. If a video has no chapters and its TITLE names the concept, you may pick chapter -1 (the whole video).
For each pick: tags from this list only: ${TAGS.join(', ')}; "quote" = a short verbatim run of words copied exactly from that video's title, chapter title or description that shows why (no paraphrase, no added notes or chord names); "fit" = direct when the chapter's own title names the concept, related when only the description or video title does.
Never write the word "tap" or "taps" for notation; it is tabs. Return JSON only.`
}

function tagUser(videos: VideoInfo[]): string {
  return videos
    .map((v) => {
      const ch = v.chapters.length ? v.chapters.map((c, i) => `  [${i}] ${fmt(c.start)} ${c.title}`).join('\n') : '  (no chapters)'
      return `VIDEO ${v.id}\nTITLE: ${v.title}\nCHAPTERS:\n${ch}\nDESCRIPTION: ${v.description.replace(/\s+/g, ' ').slice(0, 1200)}`
    })
    .join('\n\n')
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export async function tagMoments(concept: string, videos: VideoInfo[]): Promise<{ moments: FoundMoment[]; picks: number; rejected: { video: string; chapter: number; why: string }[] }> {
  const byId = new Map(videos.map((v) => [v.id, v]))
  const out = await ask({ system: tagSystem(concept), user: tagUser(videos), schema: PickSchema, effort: 'medium', maxTokens: 8000 })
  const moments: FoundMoment[] = []
  const rejected: { video: string; chapter: number; why: string }[] = []
  const seen = new Set<string>()
  for (const p of out.picks) {
    const v = byId.get(p.video)
    if (!v) {
      rejected.push({ video: p.video, chapter: p.chapter, why: 'unknown video' })
      continue
    }
    let chapter: Chapter | null = null
    if (p.chapter === -1) {
      if (v.chapters.length) {
        rejected.push({ video: p.video, chapter: p.chapter, why: 'whole video picked but it has chapters' })
        continue
      }
      chapter = { title: v.title, start: 0, end: Math.min(45, v.duration || 45) }
    } else chapter = v.chapters[p.chapter] ?? null
    if (!chapter) {
      rejected.push({ video: p.video, chapter: p.chapter, why: 'no such chapter' })
      continue
    }
    const key = `${v.id}:${chapter.start}`
    if (seen.has(key)) continue
    seen.add(key)
    const tags = p.tags.filter((t): t is (typeof TAGS)[number] => (TAGS as readonly string[]).includes(t))
    // the claim is creator text: the verified quote, else the chapter title itself
    const claim = p.quote && verifyQuote(p.quote, v) ? p.quote.trim() : chapter.title
    moments.push({
      id: `${concept}-${v.id}-${Math.round(chapter.start)}`,
      conceptId: concept,
      youtubeId: v.id,
      channel: v.channelTitle,
      channelId: v.channelId,
      videoTitle: v.title,
      chapterTitle: chapter.title,
      start: Math.round(chapter.start),
      end: Math.round(chapter.end),
      tags: [...new Set([p.fit, ...tags])],
      claim,
      status: 'found',
    })
  }
  return { moments, picks: out.picks.length, rejected }
}

/* ---------------- the route ---------------- */

export const MomentRequestSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('resolve'), channels: z.array(z.object({ handle: z.string().min(2).max(60), name: z.string().min(1).max(80), channelId: z.string().max(40).nullable(), confirmed: z.boolean() })).min(1).max(12) }),
  z.object({
    mode: z.literal('scan'),
    concept: z.literal('diminished'),
    channels: z.array(z.object({ handle: z.string().min(2).max(60), name: z.string().min(1).max(80), channelId: z.string().max(40).nullable(), confirmed: z.boolean() })).min(1).max(12),
    /** newest uploads read per channel */
    perChannel: z.number().int().min(10).max(500).default(200),
    /** candidate videos handed to the coach */
    maxCandidates: z.number().int().min(1).max(40).default(24),
  }),
])
export type MomentRequest = z.infer<typeof MomentRequestSchema>

export class MomentError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

export async function findMoments(req: MomentRequest) {
  const key = process.env.YOUTUBE_API_KEY
  if (!key) throw new MomentError(503, 'YOUTUBE_API_KEY is not set on the server. Add it in Vercel (YouTube Data API v3, read-only) and redeploy.')
  const resolved: ResolvedChannel[] = []
  const errors: string[] = []
  for (const c of req.channels) {
    try {
      resolved.push(await resolveChannel(c, key))
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e))
    }
  }
  if (req.mode === 'resolve') return { channels: resolved, errors }
  const keywords = CONCEPT_KEYWORDS[req.concept]
  const videos: VideoInfo[] = []
  const perChannel: Record<string, { read: number; withChapters: number; candidates: number }> = {}
  for (const ch of resolved) {
    const ids = await listUploads(ch.uploads, key, req.perChannel)
    const vids = await videoDetails(ids, key)
    const cands = vids.filter((v) => v.embeddable && candidateScore(v, keywords) > 0)
    perChannel[ch.name] = { read: vids.length, withChapters: vids.filter((v) => v.chapters.length).length, candidates: cands.length }
    videos.push(...cands)
  }
  const ranked = videos
    .map((v) => ({ v, score: candidateScore(v, keywords) }))
    .sort((a, b) => b.score - a.score || b.v.publishedAt.localeCompare(a.v.publishedAt))
    .slice(0, req.maxCandidates)
    .map((x) => x.v)
  const tagged = ranked.length ? await tagMoments(req.concept, ranked) : { moments: [], picks: 0, rejected: [] }
  return {
    channels: resolved,
    errors,
    stats: { perChannel, candidates: videos.length, handedToCoach: ranked.length, picks: tagged.picks, kept: tagged.moments.length, rejected: tagged.rejected },
    candidates: ranked.map((v) => ({ id: v.id, title: v.title, channel: v.channelTitle, chapters: v.chapters, description: v.description, duration: v.duration, publishedAt: v.publishedAt })),
    moments: tagged.moments,
  }
}
