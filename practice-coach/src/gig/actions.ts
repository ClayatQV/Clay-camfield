/**
 * The Gig tab's state changes: setlists, songs, sections, imports, the
 * coach's draft charts. All local; nothing here touches the practice plan.
 */
import type { Chart, CrossCheckResult } from '../../api/_lib/schemas'
import type { AudioChart } from '../audio/bars'
import { TWO_SHADES, type SeedSong } from '../content/gigSeed'
import { findLyricsFor } from '../ai/client'
import { mergeCrossCheck } from './crosscheck'
import { mergeLyrics, structureLyrics } from './lyricsAuto'
import { textToSong } from './sheetText'
import { logEvent } from '../lib/events'
import { getData, update, type GigSection, type GigSong, type HeardChart, type Setlist } from '../store/store'

const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const now = () => new Date().toISOString()

export function blankSong(title = 'New song', key = 'C'): GigSong {
  return { id: uid('song'), title, artist: '', key, tempo: null, feel: '', sections: [], form: [], notes: '', tips: [], videos: {}, layout: { columns: 1, font: 15, chords: 'none' }, learned: false, updatedAt: now() }
}
export const blankSection = (label = 'V'): GigSection => ({ id: uid('sec'), label, bars: '', repeat: null, lyrics: '', note: '' })

/* ---------------- setlists ---------------- */

export function createSetlist(name: string): Setlist {
  const s: Setlist = { id: uid('set'), name: name.trim() || 'New set', items: [], createdAt: now() }
  update((d) => ({ ...d, gig: { ...d.gig, setlists: { ...d.gig.setlists, [s.id]: s }, order: [...d.gig.order, s.id] } }))
  logEvent('gig-setlist', { name: s.name })
  return s
}
export function renameSetlist(id: string, name: string) {
  update((d) => (d.gig.setlists[id] ? { ...d, gig: { ...d.gig, setlists: { ...d.gig.setlists, [id]: { ...d.gig.setlists[id], name } } } } : d))
}
export function deleteSetlist(id: string) {
  update((d) => {
    const setlists = { ...d.gig.setlists }
    delete setlists[id]
    return { ...d, gig: { ...d.gig, setlists, order: d.gig.order.filter((x) => x !== id) } }
  })
}
export function setItems(setId: string, items: Setlist['items']) {
  update((d) => (d.gig.setlists[setId] ? { ...d, gig: { ...d.gig, setlists: { ...d.gig.setlists, [setId]: { ...d.gig.setlists[setId], items } } } } : d))
}
/** Drag-to-reorder: move the item at `from` so it lands at `to`. */
export function moveItem(setId: string, from: number, to: number) {
  const s = getData().gig.setlists[setId]
  if (!s || from === to || from < 0 || to < 0 || from >= s.items.length || to >= s.items.length) return
  const items = [...s.items]
  const [it] = items.splice(from, 1)
  items.splice(to, 0, it)
  setItems(setId, items)
}
export function addToSetlist(setId: string, songId: string) {
  const s = getData().gig.setlists[setId]
  if (!s || s.items.some((i) => i.songId === songId)) return
  setItems(setId, [...s.items, { songId, cut: false }])
}

/* ---------------- songs ---------------- */

export function saveSong(song: GigSong) {
  update((d) => ({ ...d, gig: { ...d.gig, songs: { ...d.gig.songs, [song.id]: { ...song, updatedAt: now() } } } }))
}
export function patchSong(id: string, patch: Partial<GigSong>) {
  const s = getData().gig.songs[id]
  if (s) saveSong({ ...s, ...patch })
}
export function deleteSong(id: string) {
  update((d) => {
    const songs = { ...d.gig.songs }
    delete songs[id]
    const setlists = Object.fromEntries(Object.entries(d.gig.setlists).map(([k, s]) => [k, { ...s, items: s.items.filter((i) => i.songId !== id) }]))
    return { ...d, gig: { ...d.gig, songs, setlists } }
  })
}
export function patchSection(songId: string, sectionId: string, patch: Partial<GigSection>) {
  const s = getData().gig.songs[songId]
  if (s) saveSong({ ...s, sections: s.sections.map((x) => (x.id === sectionId ? { ...x, ...patch } : x)) })
}

/** Find a song by title (case-insensitive) or create it. */
export function songByTitle(title: string, key = 'C', artist = ''): GigSong {
  const t = title.trim().toLowerCase()
  const found = Object.values(getData().gig.songs).find((s) => s.title.trim().toLowerCase() === t)
  if (found) return found
  const s = { ...blankSong(title.trim(), key), artist }
  saveSong(s)
  return s
}

/** Paste a setlist: one title per line; "3. Title", "Title — Artist", "Title (Key: G)" and "~~Title~~" (cut) all work. */
export function importTitles(setId: string, text: string): number {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  let n = 0
  for (let line of lines) {
    const cut = /^~~.*~~$/.test(line)
    line = line.replace(/^~~|~~$/g, '').replace(/^\d+[.)]\s*/, '').trim()
    if (!line || /^set\s*list$/i.test(line)) continue
    const keyM = line.match(/\((?:key:?\s*)?([A-G](?:#|b)?m?)\)\s*$/i) ?? line.match(/\bkey:?\s*([A-G](?:#|b)?m?)\s*$/i)
    const key = keyM ? keyM[1] : 'C'
    line = keyM ? line.slice(0, keyM.index).trim() : line
    const [title, artist = ''] = line.split(/\s+[—–-]\s+/)
    const song = songByTitle(title, key, artist.trim())
    const s = getData().gig.setlists[setId]
    if (s && !s.items.some((i) => i.songId === song.id)) setItems(setId, [...s.items, { songId: song.id, cut }])
    n++
  }
  logEvent('gig-import', { titles: n })
  return n
}

/** Songs from a playlist read: create or reuse by title, add to the setlist in order. Track lengths feed the setlist timing. */
export function importTracks(setId: string, tracks: { title: string; artist: string; seconds?: number | null }[]): number {
  let n = 0
  for (const t of tracks) {
    const song = songByTitle(t.title, '', t.artist)
    if (!song.artist && t.artist) patchSong(song.id, { artist: t.artist })
    if (!song.seconds && t.seconds) patchSong(song.id, { seconds: t.seconds })
    const s = getData().gig.setlists[setId]
    if (s && !s.items.some((i) => i.songId === song.id)) {
      setItems(setId, [...s.items, { songId: song.id, cut: false }])
      n++
    }
  }
  logEvent('gig-import', { tracks: n })
  return n
}

const LABEL_RE = /^(I|Intro|V\d?|Verse\s*\d?|Pre|Pre-?chorus|C\d?|Chorus\s*\d?|B|Bridge|A\d?|Solo|Tag|Out|Outro|Vamp|Interlude|Hook|Break|Top|Ending|End|Turnaround|Form)\s*:?$/i

/** Paste a lyric sheet ("Title / Key: G / V / lines…"): sections split on label lines or blank lines. Returns the sections. */
export function parseLyricSheet(text: string): { title: string | null; key: string | null; sections: GigSection[] } {
  const lines = text.replace(/\r/g, '').split('\n')
  let title: string | null = null
  let key: string | null = null
  const sections: GigSection[] = []
  let cur: GigSection | null = null
  let i = 0
  // Header: a title line and an optional "Key: X" line before any lyrics
  while (i < lines.length && !lines[i].trim()) i++
  if (i < lines.length && !LABEL_RE.test(lines[i].trim()) && lines[i].trim().length < 60 && !/^key:/i.test(lines[i])) {
    const next = (lines[i + 1] ?? '').trim()
    if (/^key:/i.test(next) || sections.length === 0) {
      title = lines[i].trim()
      i++
    }
  }
  for (; i < lines.length; i++) {
    const raw = lines[i]
    const l = raw.trim()
    const km = l.match(/^key:?\s*(.+)$/i)
    if (km && !key) {
      key = km[1].trim()
      continue
    }
    if (!l) {
      if (cur && cur.lyrics.trim()) cur = null
      continue
    }
    if (LABEL_RE.test(l)) {
      cur = blankSection(normalizeLabel(l))
      sections.push(cur)
      continue
    }
    if (!cur) {
      cur = blankSection(sections.length ? `V${sections.filter((s) => /^V/.test(s.label)).length + 1}` : 'V')
      sections.push(cur)
    }
    cur.lyrics += (cur.lyrics ? '\n' : '') + l
  }
  return { title, key, sections: sections.filter((s) => s.lyrics.trim() || s.label) }
}

function normalizeLabel(l: string): string {
  const x = l.replace(/:$/, '').trim()
  const m = x.toLowerCase()
  if (/^intro$/.test(m)) return 'I'
  if (/^verse\s*(\d?)$/.test(m)) return 'V' + (m.match(/\d/)?.[0] ?? '')
  if (/^chorus\s*(\d?)$/.test(m)) return 'C' + (m.match(/\d/)?.[0] ?? '')
  if (/^pre-?chorus$/.test(m)) return 'Pre'
  if (/^bridge$/.test(m)) return 'B'
  if (/^outro$/.test(m)) return 'Out'
  return x
}

/** Put pasted lyrics into a song: sections with matching labels get the lyrics; new labels become new sections. */
export function importLyrics(songId: string, text: string) {
  const song = getData().gig.songs[songId]
  if (!song) return
  const parsed = parseLyricSheet(text)
  const sections = [...song.sections]
  const used = new Set<string>()
  for (const p of parsed.sections) {
    const match = sections.find((s) => s.label.toLowerCase() === p.label.toLowerCase() && !used.has(s.id) && !s.lyrics.trim())
    if (match) {
      match.lyrics = p.lyrics
      used.add(match.id)
    } else {
      sections.push({ ...p })
    }
  }
  saveSong({ ...song, sections, key: song.key === 'C' && parsed.key ? parsed.key : song.key, form: song.form.length ? song.form : sections.map((s) => s.label) })
}

/** Apply the coach's draft chart: fills bars for matching sections, adds the rest, sets key/tempo/feel/form/tips. Lyrics are kept. */
export function applyChart(songId: string, c: Chart) {
  const song = getData().gig.songs[songId]
  if (!song) return
  const sections = [...song.sections]
  for (const cs of c.sections) {
    const match = sections.find((s) => s.label.toLowerCase() === cs.label.toLowerCase())
    if (match) {
      if (!match.bars.trim()) match.bars = cs.bars
      if (!match.note && cs.note) match.note = cs.note
    } else sections.push({ ...blankSection(cs.label), bars: cs.bars, note: cs.note ?? '' })
  }
  saveSong({ ...song, sections, key: song.key || c.key, tempo: song.tempo ?? c.tempo, feel: song.feel || (c.feel ?? ''), form: song.form.length ? song.form : c.form, tips: c.tips, notes: song.notes || (c.confidence !== 'high' ? `Coach's draft (confidence ${c.confidence}): check against the record.` : song.notes) })
  logEvent('gig-chart', { title: song.title, confidence: c.confidence })
}

/**
 * Apply what the app heard in the recording: the heard sections (Part 1, 2, …, Ending)
 * carry the bars; the song's existing sections keep their lyrics and notes but
 * lose their bars, so one chart is on the page, not two. Key, tempo and form
 * come from the recording. The bar timeline is kept for the cross-check.
 */
export function applyHeardChart(songId: string, c: AudioChart, source: HeardChart['source'], beatConfidence: number, seconds: number) {
  const song = getData().gig.songs[songId]
  if (!song) return
  const heardSections: GigSection[] = c.sections.map((s) => ({ ...blankSection(s.label), bars: s.bars }))
  const kept = song.sections.filter((s) => s.lyrics.trim() || s.note.trim()).map((s) => ({ ...s, bars: '' }))
  const pct = Math.round(c.confidence * 100)
  const heard: HeardChart = { at: now(), source, key: c.key, tempo: c.tempo, meter: c.meter, confidence: c.confidence, beatConfidence, seconds, bars: c.bars }
  saveSong({
    ...song,
    sections: [...heardSections, ...kept],
    key: c.key,
    tempo: c.tempo,
    feel: song.feel || (c.meter === 3 ? '3/4' : ''),
    form: c.form,
    heard,
    seconds: song.seconds ?? (seconds > 30 ? Math.round(seconds) : null),
    notes: song.notes || `Heard from the recording (${pct}% of each bar matched). Sections are numbered until the lyrics name them.`,
  })
  logEvent('gig-chart', { title: song.title, confidence: pct >= 80 ? 'high' : pct >= 60 ? 'medium' : 'low', source: 'audio' })
}

/** Apply a cross-check the player accepted: checked bars under named sections, doubts kept for the sheet's flags. */
export function applyCrossCheck(songId: string, cc: CrossCheckResult) {
  const song = getData().gig.songs[songId]
  if (!song) return
  saveSong(mergeCrossCheck(song, cc, now(), () => uid('sec')))
  logEvent('gig-crosscheck', { title: song.title, mode: cc.web.mode, sources: cc.sources.length, doubts: cc.doubts.length, confidence: cc.confidence })
}

/** Fetch lyrics for a song and lay them into condensed sections. Returns what happened, for the toast. */
export async function fetchLyricsInto(songId: string): Promise<'added' | 'instrumental' | 'none'> {
  const song = getData().gig.songs[songId]
  if (!song) return 'none'
  const hit = await findLyricsFor({ title: song.title, artist: song.artist, seconds: null })
  if (hit.instrumental && !hit.plain) {
    patchSong(songId, { notes: song.notes || 'Instrumental.' })
    return 'instrumental'
  }
  if (!hit.plain.trim()) return 'none'
  const structured = structureLyrics(hit.plain)
  const merged = mergeLyrics(song.sections, structured)
  saveSong({ ...song, sections: merged.sections, seconds: song.seconds ?? hit.seconds ?? null, form: merged.form.length ? merged.form : song.form.length ? song.form : merged.sections.map((s) => s.label) })
  logEvent('gig-lyrics', { title: song.title })
  return 'added'
}

/** Replace a song from its sheet text (the editor). */
export function saveSongText(songId: string, text: string) {
  const song = getData().gig.songs[songId]
  if (song) saveSong(textToSong(text, song))
}

/* ---------------- the example set ---------------- */

export function seedTwoShades(): string {
  const existing = Object.values(getData().gig.setlists).find((s) => s.name === TWO_SHADES.name)
  if (existing) return existing.id
  const set = createSetlist(TWO_SHADES.name)
  for (const seed of TWO_SHADES.songs) {
    const song = fromSeed(seed)
    saveSong(song)
    const s = getData().gig.setlists[set.id]
    setItems(set.id, [...s.items, { songId: song.id, cut: !!seed.cut }])
  }
  return set.id
}

function fromSeed(seed: SeedSong): GigSong {
  return { ...blankSong(seed.title, seed.key), artist: seed.artist ?? '' }
}

/* ---------------- timing ---------------- */

/** Total length of the live songs that have a length, and how many have none. */
export function setlistTiming(set: Setlist, songs: Record<string, GigSong>): { seconds: number; timed: number; untimed: number } {
  let seconds = 0
  let timed = 0
  let untimed = 0
  for (const it of set.items) {
    if (it.cut) continue
    const s = songs[it.songId]
    if (!s) continue
    if (s.seconds) {
      seconds += s.seconds
      timed++
    } else untimed++
  }
  return { seconds, timed, untimed }
}

/** 3725 → "1 h 02 min"; 245 → "4:05". */
export function fmtLength(seconds: number, long = false): string {
  const s = Math.round(seconds)
  if (long || s >= 3600) {
    const h = Math.floor(s / 3600)
    const m = Math.round((s % 3600) / 60)
    return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`
  }
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
