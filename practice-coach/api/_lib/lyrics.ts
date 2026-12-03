/**
 * Lyrics and song lookup without API keys: LRCLIB (an open lyrics database
 * with a public API) and Deezer's public search. The player fetches lyrics
 * for their own gig sheets; nothing is stored on the server.
 */
const UA = 'PracticeCoach/0.7 (https://ai-guitar-coach-pi.vercel.app)'

async function getJson(url: string): Promise<unknown> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 12000)
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: ctl.signal })
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

export type LyricsHit = { title: string; artist: string; album: string | null; seconds: number | null; plain: string; synced: string | null; instrumental: boolean }

const pick = (r: Record<string, unknown>): LyricsHit => ({
  title: String(r.trackName ?? ''),
  artist: String(r.artistName ?? ''),
  album: typeof r.albumName === 'string' ? r.albumName : null,
  seconds: Number(r.duration) > 0 ? Math.round(Number(r.duration)) : null,
  plain: typeof r.plainLyrics === 'string' ? r.plainLyrics : '',
  synced: typeof r.syncedLyrics === 'string' ? r.syncedLyrics : null,
  instrumental: !!r.instrumental,
})

/** Best lyrics match: exact get first, then search; prefers a result with plain lyrics and a matching artist. */
export async function findLyrics(title: string, artist: string, seconds?: number | null): Promise<LyricsHit | null> {
  const q = new URLSearchParams({ track_name: title, artist_name: artist })
  if (seconds) q.set('duration', String(seconds))
  const exact = (await getJson(`https://lrclib.net/api/get?${q}`)) as Record<string, unknown> | null
  if (exact && (exact.plainLyrics || exact.instrumental)) return pick(exact)
  const sq = new URLSearchParams({ track_name: title })
  if (artist) sq.set('artist_name', artist)
  const list = ((await getJson(`https://lrclib.net/api/search?${sq}`)) as Record<string, unknown>[] | null) ?? []
  const a = artist.toLowerCase()
  const scored = list
    .map(pick)
    .filter((h) => h.plain || h.instrumental)
    .map((h) => ({ h, s: (a && h.artist.toLowerCase().includes(a.split(/[,&]/)[0].trim()) ? 2 : 0) + (h.title.toLowerCase() === title.toLowerCase() ? 1 : 0) + (h.plain ? 0.5 : 0) }))
    .sort((x, y) => y.s - x.s)
  if (!scored.length) {
    const loose = ((await getJson(`https://lrclib.net/api/search?q=${encodeURIComponent(`${title} ${artist}`.trim())}`)) as Record<string, unknown>[] | null) ?? []
    const l = loose.map(pick).find((h) => h.plain)
    return l ?? null
  }
  return scored[0].h
}

export type SongHit = { title: string; artist: string; album: string | null; seconds: number | null }

/** Deezer public search: titles and artists for the quick-add box. */
export async function searchSongs(q: string): Promise<SongHit[]> {
  const j = (await getJson(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=12`)) as { data?: Record<string, unknown>[] } | null
  const seen = new Set<string>()
  return (j?.data ?? [])
    .map((t) => ({ title: String(t.title_short ?? t.title ?? ''), artist: String((t.artist as Record<string, unknown>)?.name ?? ''), album: String((t.album as Record<string, unknown>)?.title ?? '') || null, seconds: Number(t.duration) > 0 ? Number(t.duration) : null }))
    .filter((h) => h.title && !seen.has(`${h.title}|${h.artist}`.toLowerCase()) && seen.add(`${h.title}|${h.artist}`.toLowerCase()))
    .slice(0, 8)
}
