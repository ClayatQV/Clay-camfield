import { useState } from 'react'
import { parseLyricLine, renderToken, parseToken, type Notation } from '../lib/nashville'
import type { GigSection, GigSong } from '../store/store'

export type ChordMode = 'none' | Notation

/**
 * The lyric sheet: sections with their lyrics, chords above the words when
 * wanted (numbers or names), one or two columns, any font size. In edit mode
 * clicking a word places a chord in front of it; clicking a chord removes it.
 */
export function LyricSheet({
  song,
  chords,
  columns,
  font,
  editing = false,
  onChangeLyrics,
  palette,
}: {
  song: GigSong
  chords: ChordMode
  columns: 1 | 2
  font: number
  editing?: boolean
  onChangeLyrics?: (sectionId: string, lyrics: string) => void
  /** chord tokens offered when placing (numbers), e.g. ['1','2-7','3-7','4','5','6-7','b7'] */
  palette?: string[]
}) {
  const [pending, setPending] = useState<string>(palette?.[0] ?? '1')
  const [custom, setCustom] = useState('')
  const withLyrics = song.sections.filter((s) => s.lyrics.trim())
  return (
    <div className={`sheet cols-${columns}`} style={{ fontSize: font }}>
      {editing && (
        <div className="sheet-palette no-print">
          <span className="small muted">Place:</span>
          {(palette ?? []).map((p) => (
            <button key={p} className={`chip${pending === p ? ' on' : ''}`} aria-pressed={pending === p} onClick={() => setPending(p)}>
              {chords === 'names' ? renderToken(parseToken(p), song.key, 'names') : p}
            </button>
          ))}
          <input className="input" style={{ width: 90 }} placeholder="other" value={custom} onChange={(e) => setCustom(e.target.value)} onBlur={() => custom.trim() && setPending(custom.trim())} aria-label="Another chord" />
          <span className="small muted">Click a word to put {pending} in front of it. Click a chord to remove it.</span>
        </div>
      )}
      <div className="sheet-head">
        <strong>{song.title}</strong>
        <span className="muted">Key: {song.key}</span>
      </div>
      <div className="sheet-body">
        {withLyrics.map((s) => (
          <SectionBlock key={s.id} section={s} song={song} chords={chords} editing={editing} pending={pending} onChange={(l) => onChangeLyrics?.(s.id, l)} />
        ))}
        {!withLyrics.length && <p className="muted small">No lyrics yet. Paste them in the Edit tab.</p>}
      </div>
    </div>
  )
}

export function SectionLyrics({ section, song, chords, editing, pending, onChange }: { section: GigSection; song: GigSong; chords: ChordMode; editing: boolean; pending: string; onChange: (lyrics: string) => void }) {
  return <SectionBlock section={section} song={song} chords={chords} editing={editing} pending={pending} onChange={onChange} hideLabel />
}

function SectionBlock({ section, song, chords, editing, pending, onChange, hideLabel = false }: { section: GigSection; song: GigSong; chords: ChordMode; editing: boolean; pending: string; onChange: (lyrics: string) => void; hideLabel?: boolean }) {
  const lines = section.lyrics.split('\n')
  const place = (li: number, wordIndex: number) => {
    // insert [pending] before the wordIndex-th word of line li (counting visible words)
    const line = lines[li]
    const plain = line.replace(/\[[^\]]+\]/g, '')
    void plain
    let seen = -1
    let out = ''
    let i = 0
    const re = /\[[^\]]+\]|\S+|\s+/g
    let m: RegExpExecArray | null
    let done = false
    while ((m = re.exec(line))) {
      const t = m[0]
      if (/^\[/.test(t)) {
        out += t
        continue
      }
      if (/^\s+$/.test(t)) {
        out += t
        continue
      }
      seen++
      if (seen === wordIndex && !done) {
        out += `[${pending}]` + t
        done = true
      } else out += t
      i++
    }
    void i
    const next = [...lines]
    next[li] = out
    onChange(next.join('\n'))
  }
  const removeChordAt = (li: number, chordIndex: number) => {
    let n = -1
    const next = [...lines]
    next[li] = lines[li].replace(/\[[^\]]+\]/g, (m) => (++n === chordIndex ? '' : m))
    onChange(next.join('\n'))
  }
  return (
    <div className="sheet-section">
      {!hideLabel && <div className="sheet-label">{section.label}</div>}
      {lines.map((line, li) => {
        const segs = parseLyricLine(line)
        let wordIdx = -1
        let chordIdx = -1
        return (
          <div key={li} className={`sheet-line${chords !== 'none' && segs.some((s) => s.chord) ? ' with-chords' : ''}`}>
            {segs.map((seg, si) => {
              const ci = seg.chord ? ++chordIdx : -1
              const words = seg.text.split(/(\s+)/)
              return (
                <span key={si} className="lseg">
                  {seg.chord && chords !== 'none' && (
                    <span className={`chord${editing ? ' clickable' : ''}`} onClick={editing ? () => removeChordAt(li, ci) : undefined} title={editing ? 'Remove this chord' : undefined}>
                      {renderToken(seg.chord, song.key, chords)}
                    </span>
                  )}
                  {words.map((w, wi) => {
                    if (!w) return null
                    if (/^\s+$/.test(w)) return <span key={wi}>{w}</span>
                    const idx = ++wordIdx
                    return editing ? (
                      <span key={wi} className="word clickable" onClick={() => place(li, idx)}>
                        {w}
                      </span>
                    ) : (
                      <span key={wi}>{w}</span>
                    )
                  })}
                </span>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
