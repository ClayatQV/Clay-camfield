/**
 * Moment finder (v0.2 §4).  `npm run find:moments -- diminished`
 *
 * Calls the deployed `find-moments` route (the YouTube key and the Anthropic
 * key live in Vercel), which reads the trusted channels' uploads through the
 * YouTube Data API (titles, descriptions, chapter timestamps; nothing is
 * downloaded) and has the coach tag chapters from that text. When the server
 * has no YouTube key, this script reads the same published text from the
 * public channel, playlist and watch pages itself (the channel's uploads
 * list, each video's title, description, length and whether it embeds) and
 * sends only that text to the route's `tag` mode. Either way it then
 * re-checks every moment against the candidate text it came from (the chapter
 * exists, the times match, the claim is verbatim creator text), fills channel
 * ids back into src/content/channels.json, and writes
 * src/content/generated/moments-<concept>.json. Logs the counts.
 *
 * Env: APP_URL (default the live site), PASS (the app passcode; unset when the
 * machine's proxy adds it), PER_CHANNEL (uploads read per channel, default 200),
 * CANDIDATES (videos handed to the coach, default 24).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { candidateScore, CONCEPT_KEYWORDS, parseChapters, type VideoInfo } from '../api/_lib/moment-text.js'
import type { CreatorMoment } from '../src/content/types.js'

const concept = process.argv[2]
if (concept !== 'diminished') {
  console.error('usage: npm run find:moments -- diminished')
  process.exit(2)
}
const APP_URL = process.env.APP_URL ?? 'https://ai-guitar-coach-pi.vercel.app'
const PASS = process.env.PASS
const here = dirname(fileURLToPath(import.meta.url))
const channelsPath = join(here, '..', 'src', 'content', 'channels.json')
const outPath = join(here, '..', 'src', 'content', 'generated', `moments-${concept}.json`)

type Seed = { handle: string; name: string; channelId: string | null; confirmed: boolean }
type Candidate = { id: string; title: string; channel: string; chapters: { title: string; start: number; end: number }[]; description: string; duration: number; publishedAt: string }
type ScanResult = {
  channels: { handle: string; name: string; channelId: string; uploads: string; title: string }[]
  errors: string[]
  stats: { perChannel: Record<string, { read: number; withChapters: number; candidates: number }>; candidates: number; handedToCoach: number; picks: number; kept: number; rejected: { video: string; chapter: number; why: string }[] }
  candidates: Candidate[]
  moments: CreatorMoment[]
}

async function call<T>(body: unknown): Promise<T> {
  const res = await fetch(`${APP_URL}/api/find-moments`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(PASS ? { 'x-passcode': PASS } : {}) },
    body: JSON.stringify(body),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`)
  return JSON.parse(text) as T
}

/* ---------------- keyless fallback: the same published text, read from the public pages ---------------- */

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15'
async function page(url: string): Promise<string> {
  const res = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.9', accept: 'text/html', cookie: 'CONSENT=YES+1; PREF=hl=en&gl=US' }, redirect: 'follow' })
  if (!res.ok) throw new Error(`${url} → ${res.status}`)
  return res.text()
}
/** The JSON object assigned to `name` in a page's scripts, by brace matching (JSON.parse of the slice). */
function pageJson<T>(html: string, name: string): T | null {
  const i = html.indexOf(`${name} = {`)
  if (i < 0) return null
  let k = html.indexOf('{', i)
  let depth = 0
  let inStr = false
  for (let j = k; j < html.length; j++) {
    const c = html[j]
    if (inStr) {
      if (c === '\\') j++
      else if (c === '"') inStr = false
      continue
    }
    if (c === '"') inStr = true
    else if (c === '{') depth++
    else if (c === '}') {
      depth--
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(k, j + 1)) as T
        } catch {
          return null
        }
      }
    }
  }
  return null
}
async function publicChannel(seed: Seed): Promise<{ channelId: string; title: string }> {
  if (seed.channelId) return { channelId: seed.channelId, title: seed.name }
  const html = await page(`https://www.youtube.com/${seed.handle}`)
  const id = /"externalId":"(UC[\w-]{22})"/.exec(html)?.[1] ?? /"channelId":"(UC[\w-]{22})"/.exec(html)?.[1]
  if (!id) throw new Error(`channel id not found for ${seed.handle}`)
  const title = /<meta property="og:title" content="([^"]+)"/.exec(html)?.[1] ?? seed.name
  return { channelId: id, title }
}
async function publicUploads(channelId: string, max: number): Promise<string[]> {
  const html = await page(`https://www.youtube.com/playlist?list=UU${channelId.slice(2)}`)
  const ids: string[] = []
  for (const m of html.matchAll(/"videoId":"([\w-]{11})"/g)) if (!ids.includes(m[1])) ids.push(m[1])
  return ids.slice(0, max)
}
type PlayerResponse = {
  videoDetails?: { videoId?: string; title?: string; shortDescription?: string; lengthSeconds?: string; channelId?: string; author?: string }
  playabilityStatus?: { status?: string; playableInEmbed?: boolean }
  microformat?: { playerMicroformatRenderer?: { publishDate?: string; uploadDate?: string } }
}
async function publicVideo(id: string): Promise<VideoInfo | null> {
  const html = await page(`https://www.youtube.com/watch?v=${id}&hl=en`)
  const pr = pageJson<PlayerResponse>(html, 'ytInitialPlayerResponse')
  const d = pr?.videoDetails
  if (!d?.title) return null
  const duration = Number(d.lengthSeconds ?? 0) || 0
  const description = d.shortDescription ?? ''
  return {
    id,
    channelId: d.channelId ?? '',
    channelTitle: d.author ?? '',
    title: d.title,
    description,
    duration,
    embeddable: pr?.playabilityStatus?.playableInEmbed !== false && (pr?.playabilityStatus?.status ?? 'OK') === 'OK',
    publishedAt: pr?.microformat?.playerMicroformatRenderer?.publishDate ?? pr?.microformat?.playerMicroformatRenderer?.uploadDate ?? '',
    chapters: parseChapters(description, duration),
  }
}
async function pool<T, R>(items: T[], n: number, f: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let i = 0
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const k = i++
        out[k] = await f(items[k])
      }
    }),
  )
  return out
}

/** Read the channels' published text here and have the coach tag it: used when the server has no YouTube key. */
async function scanFromPublicPages(seeds: Seed[], perChannel: number, maxCandidates: number): Promise<ScanResult> {
  const keywords = CONCEPT_KEYWORDS[concept]
  const channels: ScanResult['channels'] = []
  const errors: string[] = []
  const perChannelStats: ScanResult['stats']['perChannel'] = {}
  const videos: VideoInfo[] = []
  for (const seed of seeds) {
    try {
      const ch = await publicChannel(seed)
      channels.push({ handle: seed.handle, name: seed.name, channelId: ch.channelId, uploads: `UU${ch.channelId.slice(2)}`, title: ch.title })
      const ids = await publicUploads(ch.channelId, perChannel)
      process.stdout.write(`  ${seed.name}: ${ids.length} uploads listed, reading`)
      const vids = (await pool(ids, 6, async (id) => {
        process.stdout.write('.')
        try {
          return await publicVideo(id)
        } catch {
          return null
        }
      })).filter((v): v is VideoInfo => !!v)
      process.stdout.write('\n')
      const cands = vids.filter((v) => v.embeddable && candidateScore(v, keywords) > 0)
      perChannelStats[seed.name] = { read: vids.length, withChapters: vids.filter((v) => v.chapters.length).length, candidates: cands.length }
      videos.push(...cands)
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e))
    }
  }
  const ranked = videos
    .map((v) => ({ v, score: candidateScore(v, keywords) }))
    .sort((a, b) => b.score - a.score || b.v.publishedAt.localeCompare(a.v.publishedAt))
    .slice(0, maxCandidates)
    .map((x) => ({ ...x.v, description: x.v.description.slice(0, 6000) }))
  const tagged = ranked.length ? await call<{ stats: { picks: number; kept: number; rejected: ScanResult['stats']['rejected'] }; moments: CreatorMoment[] }>({ mode: 'tag', concept, videos: ranked }) : { stats: { picks: 0, kept: 0, rejected: [] }, moments: [] }
  return {
    channels,
    errors,
    stats: { perChannel: perChannelStats, candidates: videos.length, handedToCoach: ranked.length, ...tagged.stats },
    candidates: ranked.map((v) => ({ id: v.id, title: v.title, channel: v.channelTitle, chapters: v.chapters, description: v.description, duration: v.duration, publishedAt: v.publishedAt })),
    moments: tagged.moments,
  }
}

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim()

/** The same check the server made, made again here: a moment must trace to the creator's text. */
function recheck(m: CreatorMoment, cands: Candidate[]): string | null {
  const v = cands.find((c) => c.id === m.youtubeId)
  if (!v) return 'no candidate video'
  const whole = v.chapters.length === 0 && m.start === 0
  const ch = whole ? { title: v.title, start: 0, end: Math.min(45, v.duration || 45) } : v.chapters.find((c) => Math.round(c.start) === m.start)
  if (!ch) return 'no chapter at that time'
  if (ch.title !== m.chapterTitle) return 'chapter title differs'
  if (Math.round(ch.end) !== m.end) return 'chapter end differs'
  const hay = norm([v.title, ...v.chapters.map((c) => c.title), v.description].join('\n'))
  if (!hay.includes(norm(m.claim))) return 'claim is not creator text'
  if (/\btaps?\b/i.test(m.claim + m.chapterTitle)) return 'says tap'
  return null
}

const t0 = Date.now()
const seedFile = JSON.parse(readFileSync(channelsPath, 'utf8')) as { _note: string; channels: Seed[] }
console.log(`channels: ${seedFile.channels.map((c) => `${c.name}${c.confirmed ? '' : ' (unconfirmed)'}`).join(', ')}`)
const perChannel = Number(process.env.PER_CHANNEL ?? 200)
const maxCandidates = Number(process.env.CANDIDATES ?? 24)
let r: ScanResult
try {
  r = await call<ScanResult>({ mode: 'scan', concept, channels: seedFile.channels, perChannel, maxCandidates })
  console.log('read through the YouTube Data API on the server')
} catch (e) {
  const msg = e instanceof Error ? e.message : String(e)
  if (!/HTTP 503/.test(msg) || !/YOUTUBE_API_KEY/.test(msg)) throw e
  console.log('the server has no YouTube key; reading the channels\u2019 public pages from here (first 100 uploads per channel)')
  r = await scanFromPublicPages(seedFile.channels, Math.min(perChannel, 100), maxCandidates)
}
for (const e of r.errors) console.warn('channel error:', e)
for (const [name, s] of Object.entries(r.stats.perChannel)) console.log(`  ${name}: ${s.read} uploads read, ${s.withChapters} with chapters, ${s.candidates} mention the concept`)
console.log(`candidates handed to the coach: ${r.stats.handedToCoach} of ${r.stats.candidates}; picks ${r.stats.picks}, kept by server ${r.stats.kept}, rejected ${r.stats.rejected.length}`)
for (const x of r.stats.rejected) console.log(`  server rejected ${x.video} chapter ${x.chapter}: ${x.why}`)

const kept: CreatorMoment[] = []
for (const m of r.moments) {
  const why = recheck(m, r.candidates)
  if (why) console.log(`  dropped ${m.youtubeId} @${m.start}: ${why}`)
  else kept.push(m)
}
kept.sort((a, b) => (a.tags.includes('direct') === b.tags.includes('direct') ? a.channel.localeCompare(b.channel) || a.start - b.start : a.tags.includes('direct') ? -1 : 1))

// remember the channel ids so later runs skip the handle lookup
for (const c of r.channels) {
  const seed = seedFile.channels.find((s) => s.handle === c.handle)
  if (seed) seed.channelId = c.channelId
}
writeFileSync(channelsPath, JSON.stringify(seedFile, null, 2) + '\n')

const out = {
  concept,
  generatedAt: new Date().toISOString(),
  channels: r.channels.map((c) => ({ handle: c.handle, name: c.name, channelId: c.channelId, title: c.title })),
  stats: { ...r.stats, keptHere: kept.length, seconds: Math.round((Date.now() - t0) / 1000) },
  moments: kept,
}
writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n')
console.log(`\nwrote ${outPath}: ${kept.length} moments in ${out.stats.seconds}s`)
for (const m of kept) console.log(`  ${m.channel} · ${m.chapterTitle} (${m.start}–${m.end}s) [${m.tags.join(', ')}] — "${m.claim}"`)
if (kept.length < 5) console.warn(`\nonly ${kept.length} moments; the brief aims for 5–10. Try more channels or PER_CHANNEL=400.`)
