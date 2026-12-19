/**
 * Moment finder (v0.2 §4).  `npm run find:moments -- diminished`
 *
 * Calls the deployed `find-moments` route (the YouTube key and the Anthropic
 * key live in Vercel), which reads the trusted channels' uploads through the
 * YouTube Data API (titles, descriptions, chapter timestamps; nothing is
 * downloaded) and has the coach tag chapters from that text. It then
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
} catch (e) {
  const msg = e instanceof Error ? e.message : String(e)
  if (/HTTP 503/.test(msg) && /YOUTUBE_API_KEY/.test(msg)) {
    console.error('\nThe server has no YouTube Data API key. Add YOUTUBE_API_KEY in Vercel (YouTube Data API v3, read-only), redeploy, and run this again.')
    console.error('Public watch pages are not read instead: YouTube answers automated page reads with a bot check, and the brief names the Data API.')
    process.exit(3)
  }
  throw e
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
