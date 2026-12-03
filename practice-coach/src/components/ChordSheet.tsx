import { parseBars, sectionName, tokenParts, type Notation } from '../lib/nashville'
import type { GigSong } from '../store/store'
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

/**
 * The song sheet: Planning Center's chord chart meets Ultimate Guitar's
 * layout. Title line, the form as a roadmap, then each section with a
 * [Heading], its bars as a clean chord row (superscript qualities, real
 * repeat signs) and its lyrics with chords above. Numbers or names, any key.
 */
export function ChordSheet({ song, o, dense = false }: { song: GigSong; o: SheetOptions; dense?: boolean }) {
  const sections = song.sections.filter((s) => s.bars.trim() || s.note || (o.lyrics && s.lyrics.trim()))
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
          return (
            <section key={s.id} className="sheet2-section">
              <h3 className="sheet2-label">
                [{sectionName(s.label)}
                {s.repeat ? ` x${s.repeat}` : ''}]{s.note && <em className="sheet2-note"> {s.note}</em>}
              </h3>
              {bars.length > 0 && (
                <div className="bars-row" aria-label={`${sectionName(s.label)} chords`}>
                  {bars.map((b, i) => (
                    <span key={i} className={`bar2${b.repeatStart ? ' rs' : ''}${b.repeatEnd ? ' re' : ''}`}>
                      {b.tokens.map((t, k) => {
                        const p = tokenParts(t, o.key, o.mode)
                        if (p.kind === 'repeat') return <RepeatGlyph key={k} />
                        if (p.kind === 'text') return (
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
                    </span>
                  ))}
                </div>
              )}
              {o.lyrics && s.lyrics.trim() && <SectionLyrics section={s} song={{ ...song, key: o.key }} chords={o.overLyrics} editing={!!o.editing} pending={o.pending ?? '1'} onChange={(l) => o.onChangeLyrics?.(s.id, l)} />}
            </section>
          )
        })}
        {!sections.length && <p className="muted">Nothing here yet. Add the chart or the lyrics in Edit.</p>}
      </div>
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
