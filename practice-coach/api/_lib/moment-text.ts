/**
 * The text side of the moment finder (v0.2 §4), pure and shared by the API
 * route and the offline script: concept keywords, chapter parsing from
 * description timestamps, candidate scoring, and the check that a quote is
 * verbatim creator text.
 */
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

export const TAGS = ['rule', 'arpeggio', 'scale', 'voicings', 'licks', 'comping', 'resolution', 'theory', 'on a tune', 'solo', 'demonstration', 'exercise'] as const

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim()

/** True when the quote is the creator's own text: a verbatim run of the title, a chapter title or the description. */
export function verifyQuote(quote: string, v: Pick<VideoInfo, 'title' | 'description' | 'chapters'>): boolean {
  const q = norm(quote)
  if (q.length < 3) return false
  const hay = norm([v.title, ...v.chapters.map((c) => c.title), v.description].join('\n'))
  return hay.includes(q)
}
