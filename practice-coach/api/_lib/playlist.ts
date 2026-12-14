/**
 * Read a public playlist from a link: Spotify (playlist or album), Apple
 * Music, YouTube / YouTube Music, Deezer. No API keys: the server fetches the
 * public page and reads the track list the page itself ships. Private
 * playlists can't be read this way; the app says so and offers paste.
 */
export type Track = { title: string; artist: string; album: string | null; seconds: number | null }
/** A track whose "A - B" video title could read either way; Deezer settles it (confirmArtists). */
type RawTrack = Track & { ambiguous?: { a: string; b: string } }
export type PlaylistResult = { name: string; source: 'spotify' | 'apple' | 'youtube' | 'deezer'; tracks: Track[] }

import { searchSongs } from './lyrics.js'

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15'

async function fetchText(url: string, headers: Record<string, string> = {}): Promise<string> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 15000)
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.9', accept: 'text/html,application/json;q=0.9,*/*;q=0.8', ...headers }, signal: ctl.signal, redirect: 'follow' })
    if (!res.ok) throw new Error(`${res.status}`)
    return await res.text()
  } finally {
    clearTimeout(timer)
  }
}

export function detect(url: string): { source: PlaylistResult['source']; id: string; kind: string } | null {
  let u: URL
  try {
    u = new URL(url.trim())
  } catch {
    return null
  }
  const h = u.hostname.replace(/^www\./, '')
  if (h === 'open.spotify.com' || h.endsWith('.spotify.com')) {
    const m = u.pathname.match(/\/(?:intl-[a-z]{2}\/)?(playlist|album)\/([A-Za-z0-9]+)/)
    if (m) return { source: 'spotify', kind: m[1], id: m[2] }
  }
  if (h === 'music.apple.com' || h === 'itunes.apple.com') {
    const m = u.pathname.match(/\/(playlist|album)\/[^/]+\/((?:pl\.)?[A-Za-z0-9.-]+)/) ?? u.pathname.match(/\/(playlist|album)\/((?:pl\.)?[A-Za-z0-9.-]+)/)
    if (m) return { source: 'apple', kind: m[1], id: m[2] }
  }
  if (h === 'youtube.com' || h === 'music.youtube.com' || h === 'm.youtube.com' || h === 'youtu.be') {
    const list = u.searchParams.get('list')
    if (list) return { source: 'youtube', kind: 'playlist', id: list }
  }
  if (h === 'deezer.com' || h.endsWith('.deezer.com') || h === 'deezer.page.link') {
    const m = u.pathname.match(/\/(playlist|album)\/(\d+)/)
    if (m) return { source: 'deezer', kind: m[1], id: m[2] }
  }
  return null
}

/* ---------------- parsers (exported for tests) ---------------- */

const text = (o: unknown): string => {
  if (!o || typeof o !== 'object') return typeof o === 'string' ? o : ''
  const r = o as { simpleText?: string; runs?: { text?: string }[] }
  if (typeof r.simpleText === 'string') return r.simpleText
  if (Array.isArray(r.runs)) return r.runs.map((x) => x.text ?? '').join('')
  return ''
}

/** Spotify embed page: __NEXT_DATA__ → entity.trackList. */
export function parseSpotifyEmbed(html: string): PlaylistResult | null {
  const m = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/)
  if (!m) return null
  let data: unknown
  try {
    data = JSON.parse(m[1])
  } catch {
    return null
  }
  const entity = dig(data, ['props', 'pageProps', 'state', 'data', 'entity']) as Record<string, unknown> | undefined
  if (!entity) return null
  const list = (entity.trackList as Record<string, unknown>[] | undefined) ?? []
  const tracks: Track[] = list
    .map((t) => ({ title: String(t.title ?? ''), artist: String(t.subtitle ?? ''), album: null, seconds: Number(t.duration) > 0 ? Math.round(Number(t.duration) / 1000) : null }))
    .filter((t) => t.title)
  return { name: String(entity.name ?? entity.title ?? 'Spotify playlist'), source: 'spotify', tracks }
}

/** Apple Music page: JSON-LD MusicPlaylist/MusicAlbum with track[]. */
export function parseApple(html: string): PlaylistResult | null {
  const blocks = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1])
  for (const b of blocks) {
    let j: unknown
    try {
      j = JSON.parse(b)
    } catch {
      continue
    }
    const arr = Array.isArray(j) ? j : [j]
    for (const node of arr) {
      const n = node as Record<string, unknown>
      const type = String(n['@type'] ?? '')
      if (!/MusicPlaylist|MusicAlbum/.test(type)) continue
      const list = (n.track as Record<string, unknown>[] | undefined) ?? (n.tracks as Record<string, unknown>[] | undefined) ?? []
      const albumArtist = artistName(n.byArtist)
      const tracks: Track[] = list
        .map((t) => ({ title: String(t.name ?? ''), artist: artistName(t.byArtist) || albumArtist, album: typeof n.name === 'string' && type.includes('Album') ? n.name : null, seconds: isoSeconds(t.duration) }))
        .filter((t) => t.title)
      if (tracks.length) {
        if (tracks.some((t) => !t.artist)) {
          const byTitle = appleArtists(html)
          for (const t of tracks) if (!t.artist) t.artist = byTitle.get(t.title.toLowerCase()) ?? ''
        }
        return { name: String(n.name ?? 'Apple Music playlist'), source: 'apple', tracks }
      }
    }
  }
  // Fallback: serialized server data lists songs with artistName
  const s = html.match(/<script[^>]*id="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/)
  if (s) {
    try {
      const j = JSON.parse(s[1])
      const tracks: Track[] = []
      const name = dig(j, [0, 'data', 'seoData', 'ogTitle']) as string | undefined
      walk(j, (o) => {
        const r = o as Record<string, unknown>
        if (typeof r.title === 'string' && typeof r.artistName === 'string' && r.contentDescriptor && !tracks.some((t) => t.title === r.title && t.artist === r.artistName)) tracks.push({ title: r.title, artist: r.artistName, album: null, seconds: null })
      })
      if (tracks.length) return { name: name ?? 'Apple Music playlist', source: 'apple', tracks }
    } catch {
      /* fall through */
    }
  }
  return null
}

/** Apple's serialized server data: title → artistName, for pages whose JSON-LD omits the artists. */
function appleArtists(html: string): Map<string, string> {
  const out = new Map<string, string>()
  const s = html.match(/<script[^>]*id="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/)
  if (!s) return out
  try {
    walk(JSON.parse(s[1]), (o) => {
      const r = o as Record<string, unknown>
      if (typeof r.title === 'string' && typeof r.artistName === 'string' && !out.has(r.title.toLowerCase())) out.set(r.title.toLowerCase(), r.artistName)
    })
  } catch {
    /* ignore */
  }
  return out
}

/** YouTube playlist page: ytInitialData → playlistVideoRenderer items, with video-title cleanup. */
export function parseYouTubePlaylist(html: string): PlaylistResult | null {
  const m = html.match(/ytInitialData\s*=\s*(\{.*?\});\s*<\/script>/s) ?? html.match(/ytInitialData"\]\s*=\s*(\{.*?\});/s)
  if (!m) return null
  let data: unknown
  try {
    data = JSON.parse(m[1])
  } catch {
    return null
  }
  const tracks: Track[] = []
  const seen = new Set<string>()
  walk(data, (o) => {
    const rec = o as Record<string, unknown>
    // Older layout: playlistVideoRenderer
    const r = rec.playlistVideoRenderer as Record<string, unknown> | undefined
    if (r && typeof r.videoId === 'string' && !seen.has(r.videoId)) {
      seen.add(r.videoId)
      const { title, artist, ambiguous } = cleanVideoTitle(text(r.title), text(r.shortBylineText))
      tracks.push({ title, artist, album: null, seconds: Number(r.lengthSeconds) > 0 ? Number(r.lengthSeconds) : null, ...(ambiguous ? { ambiguous } : {}) } as RawTrack)
      return
    }
    // 2025+ layout: lockupViewModel { contentId, contentType: LOCKUP_CONTENT_TYPE_VIDEO, metadata.lockupMetadataViewModel }
    const l = rec.lockupViewModel as Record<string, unknown> | undefined
    if (!l || typeof l.contentId !== 'string' || seen.has(l.contentId)) return
    if (l.contentType && l.contentType !== 'LOCKUP_CONTENT_TYPE_VIDEO') return
    const md = dig(l, ['metadata', 'lockupMetadataViewModel']) as Record<string, unknown> | undefined
    const rawTitle = (dig(md, ['title', 'content']) as string | undefined) ?? ''
    if (!rawTitle) return
    seen.add(l.contentId)
    const channel = (dig(md, ['metadata', 'contentMetadataViewModel', 'metadataRows', 0, 'metadataParts', 0, 'text', 'content']) as string | undefined) ?? ''
    let seconds: number | null = null
    walk(l.contentImage, (b) => {
      const badge = (b as Record<string, unknown>).thumbnailBadgeViewModel as Record<string, unknown> | undefined
      if (badge && typeof badge.text === 'string' && /^\d+(:\d\d)+$/.test(badge.text) && seconds == null) seconds = clockToSeconds(badge.text)
    })
    const { title, artist, ambiguous } = cleanVideoTitle(rawTitle, channel)
    tracks.push({ title, artist, album: null, seconds, ...(ambiguous ? { ambiguous } : {}) } as RawTrack)
  })
  const name = (dig(data, ['metadata', 'playlistMetadataRenderer', 'title']) as string | undefined) ?? (dig(data, ['header', 'playlistHeaderRenderer', 'title', 'simpleText']) as string | undefined) ?? 'YouTube playlist'
  return { name, source: 'youtube', tracks }
}

/** YouTube's RSS feed for a playlist (first 15 videos only, but it never changes shape). */
export function parseYouTubeFeed(xml: string): PlaylistResult | null {
  if (!/<feed[\s>]/.test(xml)) return null
  const head = xml.split('<entry>')[0]
  const name = decodeXml(head.match(/<title>([^<]*)<\/title>/)?.[1] ?? 'YouTube playlist')
  const tracks: Track[] = []
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1]
    const rawTitle = decodeXml(e.match(/<title>([^<]*)<\/title>/)?.[1] ?? '')
    const channel = decodeXml(e.match(/<author>[\s\S]*?<name>([^<]*)<\/name>/)?.[1] ?? '')
    if (!rawTitle) continue
    const { title, artist, ambiguous } = cleanVideoTitle(rawTitle, channel)
    tracks.push({ title, artist, album: null, seconds: null, ...(ambiguous ? { ambiguous } : {}) } as RawTrack)
  }
  return { name, source: 'youtube', tracks }
}

function clockToSeconds(s: string): number | null {
  const parts = s.split(':').map(Number)
  if (parts.some((n) => !Number.isFinite(n))) return null
  return parts.reduce((acc, n) => acc * 60 + n, 0) || null
}

function decodeXml(s: string): string {
  return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).trim()
}

/** Deezer public API JSON. */
export function parseDeezer(json: string): PlaylistResult | null {
  try {
    const j = JSON.parse(json) as Record<string, unknown>
    const list = ((j.tracks as Record<string, unknown>)?.data as Record<string, unknown>[] | undefined) ?? []
    const tracks: Track[] = list.map((t) => ({ title: String(t.title ?? ''), artist: String((t.artist as Record<string, unknown>)?.name ?? ''), album: String((t.album as Record<string, unknown>)?.title ?? '') || null, seconds: Number(t.duration) > 0 ? Number(t.duration) : null })).filter((t) => t.title)
    return { name: String(j.title ?? 'Deezer playlist'), source: 'deezer', tracks }
  } catch {
    return null
  }
}

/** "Otis Redding - (Sittin' On) The Dock Of The Bay (Official Music Video)" → title + artist. */
export function cleanVideoTitle(raw: string, channel: string): { title: string; artist: string; ambiguous?: { a: string; b: string } } {
  let ambiguous: { a: string; b: string } | undefined
  let t = raw
    .replace(/\s*[(\[][^)\]]*(official|video|audio|lyric|lyrics|hd|hq|remaster(ed)?|visualizer|live|version|mono|stereo|4k|clip|mv)[^)\]]*[)\]]/gi, '')
    .replace(/\s*[(\[]\s*(19|20)\d\d\s*[)\]]\s*$/, '')
    .replace(/\s*\|\s*.*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
  let artist = channel.replace(/\s*-\s*topic$/i, '').replace(/VEVO$/i, '').replace(/\s*official$/i, '').trim()
  // Artist "Title" / Artist 'Title'
  const quoted = t.match(/^(.+?)\s+["“'‘](.+?)["”'’]?\s*$/)
  if (quoted && /["“'‘]/.test(t)) {
    return { title: quoted[2].trim(), artist: quoted[1].trim() }
  }
  const split = t.split(/\s+[-–—]\s+/)
  if (split.length >= 2) {
    const a = split[0].trim()
    const b = split.slice(1).join(' - ').trim()
    // Usually "Artist - Title". If the channel is named after the second half, it is "Title - Artist".
    const norm = (x: string) => x.toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]/g, '')
    const swap = artist && norm(b) && (norm(artist).includes(norm(b)) || norm(b).includes(norm(artist))) && !(norm(artist).includes(norm(a)) || norm(a).includes(norm(artist)))
    const keep = artist && norm(a) && (norm(artist).includes(norm(a)) || norm(a).includes(norm(artist)))
    if (!swap && !keep) ambiguous = { a, b }
    artist = swap ? b : a
    t = swap ? a : b
  }
  t = t.replace(/^["“]|["”]$/g, '').trim()
  return ambiguous ? { title: t || raw, artist, ambiguous } : { title: t || raw, artist }
}

/**
 * "I Want You Back - The Jackson 5" on a fan channel reads artist-first until
 * a catalog says otherwise. Given Deezer hits for "a b", swap when a hit's
 * artist is b and its title is a; keep when it is the other way round.
 */
export function decideOrder(a: string, b: string, hits: { title: string; artist: string }[]): 'keep' | 'swap' | null {
  const norm = (x: string) => x.toLowerCase().replace(/\(.*?\)|\[.*?\]/g, '').replace(/^the\s+/, '').replace(/[^a-z0-9]/g, '')
  const match = (x: string, y: string) => !!x && !!y && (x === y || x.includes(y) || y.includes(x))
  const na = norm(a)
  const nb = norm(b)
  for (const h of hits) {
    const ha = norm(h.artist)
    const ht = norm(h.title)
    if (match(ha, nb) && match(ht, na)) return 'swap'
    if (match(ha, na) && match(ht, nb)) return 'keep'
  }
  return null
}

/** Settle the ambiguous "A - B" titles with a catalog lookup, a few at a time; a failed lookup leaves the track as it was. */
export async function confirmArtists(tracks: RawTrack[], lookup: (q: string) => Promise<{ title: string; artist: string }[]>, batch = 5): Promise<Track[]> {
  const out: Track[] = tracks.map(({ ambiguous: _ambiguous, ...t }) => t)
  const todo = tracks.map((t, i) => ({ t, i })).filter((x) => x.t.ambiguous)
  for (let k = 0; k < todo.length; k += batch) {
    await Promise.all(
      todo.slice(k, k + batch).map(async ({ t, i }) => {
        const { a, b } = t.ambiguous!
        try {
          const d = decideOrder(a, b, await lookup(`${a} ${b}`))
          if (d === 'swap') out[i] = { ...out[i], title: a, artist: b }
          else if (d === 'keep') out[i] = { ...out[i], title: b, artist: a }
        } catch {
          /* leave it artist-first */
        }
      }),
    )
  }
  return out
}

/* ---------------- fetch by provider ---------------- */

export async function readPlaylist(url: string): Promise<PlaylistResult> {
  const d = detect(url)
  if (!d) throw new Error('That link isn’t a Spotify, Apple Music, YouTube or Deezer playlist or album.')
  if (d.source === 'spotify') {
    const html = await fetchText(`https://open.spotify.com/embed/${d.kind}/${d.id}`)
    const r = parseSpotifyEmbed(html)
    if (!r || !r.tracks.length) throw new Error('Spotify gave no track list. Is the playlist public? Private and collaborative playlists can’t be read from a link; paste the titles instead.')
    return r
  }
  if (d.source === 'apple') {
    const html = await fetchText(url.trim())
    const r = parseApple(html)
    if (!r || !r.tracks.length) throw new Error('Apple Music gave no track list from that page. Make sure the playlist is public (shared), or paste the titles.')
    return r
  }
  if (d.source === 'youtube') {
    // The playlist page lists up to 100 videos; its markup changes often, so
    // the RSS feed (first 15, stable) is the fallback.
    let r: PlaylistResult | null = null
    try {
      const html = await fetchText(`https://www.youtube.com/playlist?list=${encodeURIComponent(d.id)}&hl=en`, { cookie: 'CONSENT=YES+1; PREF=hl=en' })
      r = parseYouTubePlaylist(html)
    } catch {
      r = null
    }
    if (!r || !r.tracks.length) {
      const xml = await fetchText(`https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(d.id)}`)
      r = parseYouTubeFeed(xml)
    }
    if (!r || !r.tracks.length) throw new Error('YouTube gave no videos for that playlist. Is it public or unlisted?')
    // Fan-channel videos titled "Title - Artist" read artist-first; Deezer's catalog settles the ambiguous ones.
    return { ...r, tracks: await confirmArtists(r.tracks as RawTrack[], searchSongs) }
  }
  const json = await fetchText(`https://api.deezer.com/${d.kind}/${d.id}`)
  const r = parseDeezer(json)
  if (!r || !r.tracks.length) throw new Error('Deezer gave no track list for that link.')
  return r
}

/* ---------------- helpers ---------------- */

function dig(o: unknown, path: (string | number)[]): unknown {
  let cur = o
  for (const k of path) {
    if (cur == null || typeof cur !== 'object') return undefined
    cur = (cur as Record<string | number, unknown>)[k]
  }
  return cur
}
function walk(o: unknown, fn: (x: object) => void) {
  if (Array.isArray(o)) {
    for (const v of o) walk(v, fn)
    return
  }
  if (!o || typeof o !== 'object') return
  fn(o)
  for (const v of Object.values(o as Record<string, unknown>)) walk(v, fn)
}
function artistName(by: unknown): string {
  if (!by) return ''
  if (typeof by === 'string') return by
  if (Array.isArray(by)) return by.map(artistName).filter(Boolean).join(', ')
  const r = by as Record<string, unknown>
  return typeof r.name === 'string' ? r.name : ''
}
function isoSeconds(d: unknown): number | null {
  if (typeof d !== 'string') return null
  const m = d.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/)
  if (!m) return null
  return Math.round(Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0))
}
