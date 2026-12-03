/**
 * The song as one editable text (the way Ultimate Guitar and ChordPro editors
 * work), round-tripped to and from the stored song:
 *
 *   Title: Dock of the Bay
 *   Artist: Otis Redding
 *   Key: G
 *   Tempo: 104
 *   Feel: straight 8ths
 *   Form: Intro, Verse, Chorus, Verse, Chorus, Bridge, Verse, Chorus
 *
 *   [Intro] | 1 | % | % | % |
 *   [Verse] | 17 | 37 | 47 | 27 :||
 *   [1]Sittin' in the morning sun
 *   I'll be sittin' when the [4]evening comes
 *   [Chorus] | 1 | 6 | 1 | 6 | 1 | 27 | 1 | 6 |
 *   (note: band drops out on the last bar)
 *
 * A section line is "[Label]" with optional bars after it (or on the next line
 * starting with "|"); "x2" after the label is a repeat count; lyric lines
 * follow; "(note: …)" lines are notes.
 */
import type { GigSection, GigSong } from '../store/store'

const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export function songToText(s: GigSong): string {
  const head = [`Title: ${s.title}`, s.artist ? `Artist: ${s.artist}` : '', `Key: ${s.key || '?'}`, s.tempo ? `Tempo: ${s.tempo}` : '', s.feel ? `Feel: ${s.feel}` : '', s.form.length ? `Form: ${s.form.join(', ')}` : '', s.notes ? `Notes: ${s.notes}` : ''].filter(Boolean)
  const body = s.sections.map((sec) => {
    const head = `[${sec.label}${sec.repeat ? ` x${sec.repeat}` : ''}]${sec.bars.trim() ? ' ' + sec.bars.trim() : ''}`
    const lines = [head]
    if (sec.note) lines.push(`(note: ${sec.note})`)
    if (sec.lyrics.trim()) lines.push(sec.lyrics.trimEnd())
    return lines.join('\n')
  })
  return [head.join('\n'), ...body].join('\n\n') + '\n'
}

const HEAD_RE = /^(Title|Artist|Key|Tempo|Feel|Form|Notes)\s*:\s*(.*)$/i
const SEC_RE = /^\[([^\]]+?)(?:\s+[x×](\d+))?\]\s*(.*)$/

/** Parse the text back into the song's fields and sections. Keeps section ids when labels match in order. */
export function textToSong(text: string, prev: GigSong): GigSong {
  const lines = text.replace(/\r/g, '').split('\n')
  const out: GigSong = { ...prev, sections: [], form: [...prev.form] }
  const sections: GigSection[] = []
  let cur: GigSection | null = null
  let inBody = false
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '')
    if (!inBody) {
      const h = line.match(HEAD_RE)
      if (h) {
        const v = h[2].trim()
        switch (h[1].toLowerCase()) {
          case 'title':
            out.title = v || prev.title
            break
          case 'artist':
            out.artist = v
            break
          case 'key':
            out.key = v === '?' ? '' : v
            break
          case 'tempo':
            out.tempo = Number(v) > 0 ? Math.round(Number(v)) : null
            break
          case 'feel':
            out.feel = v
            break
          case 'form':
            out.form = v.split(',').map((x) => x.trim()).filter(Boolean)
            break
          case 'notes':
            out.notes = v
            break
        }
        continue
      }
      if (!line.trim()) continue
      inBody = true
    }
    const sm = line.match(SEC_RE)
    if (sm && (sm[3] === '' || sm[3].startsWith('|'))) {
      cur = { id: uid('sec'), label: sm[1].trim(), repeat: sm[2] ? Number(sm[2]) : null, bars: sm[3].trim(), lyrics: '', note: '' }
      sections.push(cur)
      continue
    }
    if (!cur) {
      if (!line.trim()) continue
      cur = { id: uid('sec'), label: 'V', repeat: null, bars: '', lyrics: '', note: '' }
      sections.push(cur)
    }
    const nm = line.match(/^\(note:\s*(.*)\)\s*$/i)
    if (nm) {
      cur.note = nm[1].trim()
      continue
    }
    if (/^\s*\|/.test(line) && !cur.bars && !cur.lyrics) {
      cur.bars = line.trim()
      continue
    }
    if (!line.trim() && !cur.lyrics) continue
    cur.lyrics += (cur.lyrics ? '\n' : '') + line
  }
  // Reuse previous ids where label order matches, so video/section state keyed by id survives light edits.
  const prevById = [...prev.sections]
  for (const s of sections) {
    const i = prevById.findIndex((p) => p.label.toLowerCase() === s.label.toLowerCase())
    if (i >= 0) {
      s.id = prevById[i].id
      prevById.splice(i, 1)
    }
    s.lyrics = s.lyrics.replace(/\n+$/, '')
  }
  out.sections = sections
  if (!out.form.length) out.form = sections.map((s) => s.label)
  return out
}
