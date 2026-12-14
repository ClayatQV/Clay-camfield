import { useEffect, useState } from 'react'
import { ChordSheet } from '../../components/ChordSheet'
import { Icon } from '../../components/Icon'
import { fmtLength, setlistTiming } from '../../gig/actions'
import { href } from '../../lib/router'
import { useData } from '../../store/store'

/**
 * Every chart in a setlist, one song per page, in played order, for printing
 * as a single PDF (the browser's print dialog does the PDF). Each song keeps
 * its own layout (font, columns, numbers or names); the controls here switch
 * all of them at once for the printout.
 */
export function GigPrintSet({ id }: { id: string }) {
  const { gig } = useData()
  const set = gig.setlists[id]
  const [mode, setMode] = useState<'own' | 'numbers' | 'names'>('own')
  const [lyrics, setLyrics] = useState(true)
  const [columns, setColumns] = useState<0 | 1 | 2>(0)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  if (!set) {
    return (
      <div className="screen">
        <div className="card empty">
          <h2>No such setlist</h2>
          <a className="btn primary" href={href('/gig')}>
            Back to Gig
          </a>
        </div>
      </div>
    )
  }
  const songs = set.items.filter((i) => !i.cut).map((i) => gig.songs[i.songId]).filter((s) => !!s)
  const timing = setlistTiming(set, gig.songs)
  return (
    <div className="print-set">
      <div className="print-set-bar no-print">
        <a className="btn sm ghost" href={href(`/gig/set/${id}`)}>
          <Icon name="back" size={18} /> Setlist
        </a>
        <strong className="grow">{set.name}</strong>
        <div className="seg" role="group" aria-label="Notation">
          <button aria-pressed={mode === 'own'} onClick={() => setMode('own')}>
            As set
          </button>
          <button aria-pressed={mode === 'numbers'} onClick={() => setMode('numbers')}>
            Numbers
          </button>
          <button aria-pressed={mode === 'names'} onClick={() => setMode('names')}>
            Names
          </button>
        </div>
        <div className="seg" role="group" aria-label="Lyrics">
          <button aria-pressed={lyrics} onClick={() => setLyrics(true)}>
            With lyrics
          </button>
          <button aria-pressed={!lyrics} onClick={() => setLyrics(false)}>
            Charts only
          </button>
        </div>
        <div className="seg" role="group" aria-label="Columns">
          <button aria-pressed={columns === 0} onClick={() => setColumns(0)}>
            As set
          </button>
          <button aria-pressed={columns === 1} onClick={() => setColumns(1)}>
            1
          </button>
          <button aria-pressed={columns === 2} onClick={() => setColumns(2)}>
            2
          </button>
        </div>
        <button className="btn primary" onClick={() => window.print()}>
          <Icon name="print" size={16} /> Print · {songs.length} song{songs.length === 1 ? '' : 's'}
        </button>
      </div>
      <header className="print-set-head">
        <h1>{set.name}</h1>
        <p className="muted small">
          {songs.length} songs{timing.timed ? ` · ${fmtLength(timing.seconds, true)}${timing.untimed ? ` (${timing.untimed} untimed)` : ''}` : ''}
        </p>
        <ol className="print-set-list">
          {songs.map((s) => (
            <li key={s.id}>
              {s.title}
              {s.artist ? <span className="muted"> · {s.artist}</span> : null} <span className="chart-key sm">{s.key || '?'}</span>
              {s.seconds ? <span className="muted mono small"> {fmtLength(s.seconds)}</span> : null}
            </li>
          ))}
        </ol>
      </header>
      {songs.map((s, i) => {
        const m = mode === 'own' ? (s.layout.chords === 'names' ? 'names' : 'numbers') : mode
        return (
          <section key={s.id} className="print-sheet print-set-song">
            <div className="print-set-num small muted">
              {i + 1} / {songs.length} · {set.name}
            </div>
            <ChordSheet song={s} o={{ mode: m, key: s.key, font: s.layout.font, columns: columns || s.layout.columns, lyrics, overLyrics: lyrics && s.layout.chords !== 'none' ? m : 'none' }} />
          </section>
        )
      })}
    </div>
  )
}
