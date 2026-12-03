import { useEffect, useState } from 'react'
import { ChordSheet } from '../../components/ChordSheet'
import { Icon } from '../../components/Icon'
import { href, navigate } from '../../lib/router'
import { useData } from '../../store/store'

/**
 * Music-stand mode: the sheet full screen in big type, one song or a whole
 * setlist with next and previous, autoscroll, numbers or names. Tap the
 * sheet to show or hide the controls.
 */
export function GigPerform({ setId, songId, query }: { setId?: string; songId?: string; query: URLSearchParams }) {
  const { gig } = useData()
  const set = setId ? gig.setlists[setId] : undefined
  const ids = set ? set.items.filter((i) => !i.cut).map((i) => i.songId) : songId ? [songId] : []
  const [i, setI] = useState(Math.min(ids.length - 1, Math.max(0, Number(query.get('i') ?? 0))))
  const song = gig.songs[ids[i] ?? '']
  const [mode, setMode] = useState<'numbers' | 'names'>(song?.layout.chords === 'names' ? 'names' : 'numbers')
  const [font, setFont] = useState(22)
  const [lyrics, setLyrics] = useState(true)
  const [chrome, setChrome] = useState(true)
  const [scroll, setScroll] = useState(0)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [i])
  useEffect(() => {
    if (!scroll) return
    let raf = 0
    let last = performance.now()
    const tick = (t: number) => {
      window.scrollBy(0, ((t - last) / 1000) * scroll)
      last = t
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [scroll, i])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') setI((x) => Math.min(ids.length - 1, x + 1))
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') setI((x) => Math.max(0, x - 1))
      if (e.key === 'Escape') navigate(set ? `/gig/set/${set.id}` : song ? `/gig/song/${song.id}` : '/gig')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ids.length, set, song])

  if (!song) {
    return (
      <div className="perform">
        <div className="card empty">
          <h2>Nothing to perform</h2>
          <a className="btn primary" href={href('/gig')}>
            Back to Gig
          </a>
        </div>
      </div>
    )
  }
  return (
    <div className="perform" onClick={() => setChrome((c) => !c)}>
      {chrome && (
        <div className="perform-bar" onClick={(e) => e.stopPropagation()}>
          <a className="btn sm" href={href(set ? `/gig/set/${set.id}` : `/gig/song/${song.id}`)}>
            <Icon name="close" size={14} /> Exit
          </a>
          {ids.length > 1 && (
            <span className="row" style={{ gap: 6, alignItems: 'center' }}>
              <button className="btn sm" onClick={() => setI((x) => Math.max(0, x - 1))} disabled={i === 0}>
                ‹ Prev
              </button>
              <span className="small mono">
                {i + 1} / {ids.length}
              </span>
              <button className="btn sm" onClick={() => setI((x) => Math.min(ids.length - 1, x + 1))} disabled={i === ids.length - 1}>
                Next ›
              </button>
            </span>
          )}
          <div className="seg" role="group">
            <button aria-pressed={mode === 'numbers'} onClick={() => setMode('numbers')}>
              Numbers
            </button>
            <button aria-pressed={mode === 'names'} onClick={() => setMode('names')}>
              Names
            </button>
          </div>
          <div className="seg" role="group">
            <button onClick={() => setFont((f) => Math.max(14, f - 2))}>A−</button>
            <button onClick={() => setFont((f) => Math.min(40, f + 2))}>A+</button>
          </div>
          <button className={`btn sm${lyrics ? '' : ' primary'}`} onClick={() => setLyrics((l) => !l)}>
            {lyrics ? 'Chart only' : 'Show lyrics'}
          </button>
          <button className={`btn sm${scroll ? ' amber' : ''}`} onClick={() => setScroll((s) => (s ? 0 : 20))}>
            {scroll ? 'Stop scroll' : 'Autoscroll'}
          </button>
          {ids.length > 1 && <span className="small muted">Arrow keys change song · tap the sheet to hide this bar</span>}
        </div>
      )}
      <div className="perform-sheet">
        <ChordSheet song={song} o={{ mode, key: song.key, font, columns: 1, lyrics, overLyrics: song.layout.chords === 'none' ? 'none' : mode }} />
        {ids.length > 1 && i < ids.length - 1 && (
          <p className="perform-next small muted">Next: {gig.songs[ids[i + 1]]?.title}</p>
        )}
      </div>
    </div>
  )
}
