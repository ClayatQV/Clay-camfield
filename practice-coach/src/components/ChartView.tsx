import { parseBars, renderToken, type Notation } from '../lib/nashville'
import type { GigSong } from '../store/store'

/**
 * A number chart the way Clay writes them: the key boxed top-right, one line
 * per section, bars between "|", "%" for a repeated bar, ":||" to close a
 * repeat, the roadmap underneath. Numbers or names, any key.
 */
export function ChartView({ song, mode, keyOverride, dense = false }: { song: GigSong; mode: Notation; keyOverride?: string; dense?: boolean }) {
  const key = keyOverride ?? song.key
  const withBars = song.sections.filter((s) => s.bars.trim() || s.note)
  return (
    <div className={`chart${dense ? ' dense' : ''}`}>
      <div className="chart-head">
        <div>
          <h2 className="chart-title">{song.title}</h2>
          {(song.artist || song.feel || song.tempo) && (
            <div className="small muted">
              {[song.artist, song.feel, song.tempo ? `${song.tempo} bpm` : ''].filter(Boolean).join(' · ')}
            </div>
          )}
        </div>
        <span className="chart-key" aria-label={`Key of ${key || 'unknown'}`}>
          {key || '?'}
        </span>
      </div>
      {withBars.map((s) => {
        const bars = parseBars(s.bars)
        return (
          <div key={s.id} className="chart-section">
            <div className="chart-label">
              {s.label}
              {s.repeat ? <span className="muted"> · {s.repeat}x</span> : ''}
              {s.note && <span className="chart-note"> {s.note}</span>}
            </div>
            {bars.length > 0 && (
              <div className="chart-bars">
                {bars.map((b, i) => (
                  <span key={i} className={`bar${b.repeatStart ? ' rs' : ''}${b.repeatEnd ? ' re' : ''}`}>
                    {b.tokens.map((t, k) => (
                      <span key={k} className={`tok ${t.kind}`}>
                        {renderToken(t, key, mode)}
                      </span>
                    ))}
                  </span>
                ))}
              </div>
            )}
          </div>
        )
      })}
      {song.form.length > 0 && (
        <div className="chart-form">
          <span className="label">Form</span>
          <div className="chart-roadmap">
            {song.form.map((f, i) => (
              <span key={i} className="road">
                {f}
              </span>
            ))}
          </div>
        </div>
      )}
      {song.tips.length > 0 && (
        <ul className="chart-tips small">
          {song.tips.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      )}
      {song.notes && <p className="small muted chart-notes">{song.notes}</p>}
    </div>
  )
}
