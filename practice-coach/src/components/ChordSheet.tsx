import { doubtMap, doubtText } from '../gig/crosscheck'
import { parseBars, sectionName, spreadBars, tokenParts, type Bar, type Notation } from '../lib/nashville'
import type { Doubt, GigSong } from '../store/store'
import { SectionLyrics } from './LyricSheet'

export type SheetOptions = {
  mode: Notation
  key: string
  font: number
  columns: 1 | 2
  /** show lyric lines (off = a pure chord chart) */
  lyrics: boolean
  /** chords above lyric lines: numbers / names / none */
  overLyrics: 'none' | Notation
  editing?: boolean
  pending?: string
  onChangeLyrics?: (sectionId: string, lyrics: string) => void
}

const hasPlaced = (lyrics: string) => /\[[^\]]+\]/.test(lyrics)

/**
 * The song sheet: Planning Center's chord chart meets Ultimate Guitar's
 * layout. Title line, the form as a roadmap, then each section with a
 * [Heading], its bars as a clean chord row (superscript qualities, real
 * repeat signs) and its lyrics with chords above. Numbers or names, any key.
 * When a section has bars and lyrics but no chord has been placed on a word,
 * the bars are spread over the lyric lines (a chord line per lyric line).
 * Bars the cross-check left in doubt carry a "?" with the doubt as a tooltip.
 */
export function ChordSheet({ song, o, dense = false }: { song: GigSong; o: SheetOptions; dense?: boolean }) {
  const sections = song.sections.filter((s) => s.bars.trim() || s.note || (o.lyrics && s.lyrics.trim()))
  const doubts = doubtMap(song.crosscheck?.doubts)
  let spreadAny = false
  return (
    <div className={`sheet2${dense ? ' dense' : ''} cols-${o.columns}`} style={{ fontSize: o.font }}>
      <header className="sheet2-head">
        <h2>{song.title}</h2>
        <div className="sheet2-meta">
          {song.artist && <span>{song.artist}</span>}
          <span>Key {o.key || '?'}</span>
          {song.tempo ? <span>{song.tempo} bpm</span> : null}
          {song.feel && <span>{song.feel}</span>}
          {song.learned && <span className="pill">learned</span>}
        </div>
        {song.form.length > 0 && (
          <div className="sheet2-form">
            {song.form.map((f, i) => (
              <span key={i}>
                {i > 0 && <span className="arrow">›</span>}
                <span className="road">{/^[A-Za-z]{1,4}\d?$/.test(f) ? sectionName(f) : f}</span>
              </span>
            ))}
          </div>
        )}
      </header>
      <div className="sheet2-body">
        {sections.map((s) => {
          const bars = parseBars(s.bars)
          const showLyrics = o.lyrics && s.lyrics.trim()
          const spread = showLyrics && o.overLyrics !== 'none' && !o.editing && bars.length > 0 && !hasPlaced(s.lyrics)
          if (spread) spreadAny = true
          const lines = spread ? s.lyrics.split('\n') : []
          const lineBars = spread ? spreadBars(bars, lines.filter((l) => l.trim()).length) : []
          const sd = doubts.get(s.label.trim().toLowerCase())
          // Where each line's run starts in the section's bars (cycling when there are more lines than bars), so doubts land on the right bar.
          const offsets: number[] = []
          for (let i = 0, acc = 0; i < lineBars.length; i++) {
            offsets.push(lineBars.length >= bars.length ? i % bars.length : acc)
            acc += lineBars[i].length
          }
          let k = -1
          return (
            <section key={s.id} className="sheet2-section">
              <h3 className="sheet2-label">
                [{sectionName(s.label)}
                {s.repeat ? ` x${s.repeat}` : ''}]{s.note && <em className="sheet2-note"> {s.note}</em>}
              </h3>
              {bars.length > 0 && !spread && <BarsRow bars={bars} o={o} doubts={sd} label={`${sectionName(s.label)} chords`} />}
              {spread
                ? lines.map((line, li) => {
                    if (!line.trim()) return <div key={li} className="auto-gap" />
                    k++
                    return (
                      <div key={li} className="auto-line">
                        <BarsRow bars={lineBars[k] ?? []} o={o} mini doubts={sd} offset={offsets[k] ?? 0} label={`chords over line ${k + 1}`} />
                        <div className="sheet-line">{line}</div>
                      </div>
                    )
                  })
                : showLyrics && <SectionLyrics section={s} song={{ ...song, key: o.key }} chords={o.overLyrics} editing={!!o.editing} pending={o.pending ?? '1'} onChange={(l) => o.onChangeLyrics?.(s.id, l)} />}
            </section>
          )
        })}
        {!sections.length && <p className="muted">Nothing here yet. Add the chart or the lyrics in Edit.</p>}
      </div>
      {spreadAny && !dense && <p className="sheet2-autonote small muted no-print">Chords are spread over the lyric lines by count until you place them on the words (Place chords).</p>}
      {song.tips.length > 0 && (
        <ul className="sheet2-tips">
          {song.tips.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      )}
      {song.notes && <p className="sheet2-notes">{song.notes}</p>}
    </div>
  )
}

/** A row of bars: "| 1 | % | 4 5 :||" drawn with bar lines, superscript qualities and real repeat signs. Doubts are looked up by 1-based bar number (offset + i + 1). */
export function BarsRow({ bars, o, mini = false, label, doubts, offset = 0 }: { bars: Bar[]; o: Pick<SheetOptions, 'key' | 'mode'>; mini?: boolean; label?: string; doubts?: Map<number, Doubt>; offset?: number }) {
  if (!bars.length) return <div className={`bars-row${mini ? ' mini empty' : ''}`} aria-hidden />
  return (
    <div className={`bars-row${mini ? ' mini' : ''}`} aria-label={label}>
      {bars.map((b, i) => {
        const d = doubts?.get(offset + i + 1)
        return (
          <span key={i} className={`bar2${b.repeatStart ? ' rs' : ''}${b.repeatEnd ? ' re' : ''}${d ? ' doubt' : ''}`} title={d ? doubtText(d) : undefined}>
            {b.tokens.map((t, k) => {
              const p = tokenParts(t, o.key, o.mode)
              if (p.kind === 'repeat') return <RepeatGlyph key={k} />
              if (p.kind === 'text')
                return (
                  <span key={k} className="txt">
                    {p.main}
                  </span>
                )
              return (
                <span key={k} className="ch">
                  <span className="r">{p.main}</span>
                  {p.sup && <sup>{p.sup}</sup>}
                  {p.bass && <span className="bass">/{p.bass}</span>}
                </span>
              )
            })}
            {d && (
              <sup className="doubt-mark" aria-label="in doubt">
                ?
              </sup>
            )}
          </span>
        )
      })}
    </div>
  )
}

/** The bar-repeat sign (two dots and a slash), drawn so it never falls back to a missing font glyph. */
export function RepeatGlyph() {
  return (
    <svg className="rep" viewBox="0 0 22 22" width="1em" height="1em" aria-label="repeat previous bar" role="img">
      <circle cx="5.5" cy="7" r="2.2" fill="currentColor" />
      <path d="M15.5 3.5 6.5 18.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="16.5" cy="15" r="2.2" fill="currentColor" />
    </svg>
  )
}
