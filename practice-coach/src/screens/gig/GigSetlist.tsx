import { useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { toast } from '../../components/Toast'
import { addToSetlist, applyChart, fmtLength, importTitles, importTracks, moveItem, renameSetlist, saveSong, blankSong, setItems, setlistTiming, patchSong } from '../../gig/actions'
import { PlaylistImport } from '../../components/PlaylistImport'
import { getChart, searchSongs } from '../../ai/client'
import type { SongSearchHit } from '../../../api/_lib/schemas'
import { fetchLyricsInto, songByTitle } from '../../gig/actions'
import { useAiStatus } from '../../ai/hooks'
import { href, navigate } from '../../lib/router'
import { useData } from '../../store/store'

/** One setlist: order (drag or arrows), cuts, keys, lengths, learned marks, printing, and adding songs. */
export function GigSetlist({ id }: { id: string }) {
  const { gig } = useData()
  const set = gig.setlists[id]
  const [adding, setAdding] = useState(false)
  const [paste, setPaste] = useState('')
  const [pick, setPick] = useState('')
  const ai = useAiStatus()
  const [drafting, setDrafting] = useState<{ i: number; n: number; title: string; failed: number } | null>(null)
  const [quick, setQuick] = useState('')
  const [hits, setHits] = useState<SongSearchHit[]>([])
  const searchTimer = useState<{ t: number | null }>({ t: null })[0]
  const stopRef = useState({ stop: false })[0]
  const drag = useDragList((from, to) => moveItem(id, from, to))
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
  const items = set.items
  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= items.length) return
    moveItem(id, i, j)
  }
  const live = items.filter((i) => !i.cut)
  const inLib = Object.values(gig.songs).filter((s) => !items.some((i) => i.songId === s.id)).sort((a, b) => a.title.localeCompare(b.title))
  const needChart = live.map((i) => gig.songs[i.songId]).filter((s) => s && !s.sections.some((x) => x.bars.trim()))
  const timing = setlistTiming(set, gig.songs)

  /** Draft a chart for every live song that has none, one at a time, applying each as it lands. */
  async function draftAll() {
    stopRef.stop = false
    const list = [...needChart]
    let failed = 0
    for (let i = 0; i < list.length; i++) {
      if (stopRef.stop) break
      const s = list[i]
      setDrafting({ i: i + 1, n: list.length, title: s.title, failed })
      try {
        const c = await getChart({ title: s.title, artist: s.artist || null, key: s.key || null })
        applyChart(s.id, c)
      } catch {
        failed++
      }
      if (!gig.songs[s.id]?.sections.some((x) => x.lyrics.trim())) await fetchLyricsInto(s.id).catch(() => {})
    }
    setDrafting(null)
    toast(failed ? `Charts drafted, ${failed} failed (try those again from the song)` : 'Charts drafted for the whole set. Check each one against the record.', 5000)
  }

  const addHit = (h: SongSearchHit) => {
    const song = songByTitle(h.title, '', h.artist)
    if (!song.seconds && h.seconds) patchSong(song.id, { seconds: h.seconds })
    addToSetlist(id, song.id)
    setQuick('')
    setHits([])
  }

  return (
    <div className="screen gig-set">
      <a className="back-link no-print" href={href('/gig')}>
        <Icon name="back" size={20} /> Gig
      </a>
      <div className="screen-head">
        <span className="eyebrow">Setlist</span>
        <input className="h1-input" value={set.name} onChange={(e) => renameSetlist(id, e.target.value)} aria-label="Setlist name" />
        <p className="muted small set-stats">
          {live.length} songs{items.length > live.length ? `, ${items.length - live.length} cut` : ''} · {live.filter((i) => gig.songs[i.songId]?.learned).length} learned
          {timing.timed > 0 && (
            <>
              {' · '}
              <span title={timing.untimed ? `${timing.timed} songs timed; ${timing.untimed} have no length yet` : 'running time of the set'}>
                {fmtLength(timing.seconds, true)}
                {timing.untimed ? ` (${timing.untimed} untimed)` : ''}
              </span>
            </>
          )}
        </p>
      </div>

      <ol className="setlist-items" ref={drag.listRef}>
        {items.map((it, i) => {
          const s = gig.songs[it.songId]
          if (!s) return null
          return (
            <li key={it.songId} className={`setlist-item${it.cut ? ' cut' : ''}${s.learned ? ' learned' : ''}${drag.from === i ? ' dragging' : ''}`} style={drag.styleFor(i)} data-index={i}>
              <span className="drag-handle no-print" onPointerDown={(e) => drag.start(e, i)} aria-label="Drag to reorder" title="Drag to reorder" role="button">
                <Icon name="drag" size={18} />
                <span className="num mono">{i + 1}</span>
              </span>
              <span className="num mono print-only">{i + 1}</span>
              <a className="grow" href={href(`/gig/song/${s.id}`)}>
                <strong>{s.title}</strong>
                {s.artist && <span className="muted small"> · {s.artist}</span>}
                <div className="small muted">
                  {s.sections.some((x) => x.bars.trim()) ? 'chart' : 'no chart'}
                  {s.sections.some((x) => x.lyrics.trim()) ? ' · lyrics' : ''}
                  {s.videos.original || s.videos.chords ? ' · video' : ''}
                  {s.seconds ? ` · ${fmtLength(s.seconds)}` : ''}
                </div>
              </a>
              <span className="chart-key sm">{s.key || '?'}</span>
              <div className="row no-print" style={{ gap: 2 }}>
                <button className="btn sm icon" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">
                  ↑
                </button>
                <button className="btn sm icon" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Move down">
                  ↓
                </button>
                <button className={`btn sm${s.learned ? ' primary' : ''}`} onClick={() => saveSong({ ...s, learned: !s.learned })} title="Learned">
                  <Icon name="check" size={14} />
                </button>
                <button className="btn sm ghost" onClick={() => setItems(id, items.map((x, k) => (k === i ? { ...x, cut: !x.cut } : x)))} title={it.cut ? 'Put back in the set' : 'Cut from the set (stays in the library)'}>
                  {it.cut ? 'Restore' : 'Cut'}
                </button>
                <button className="btn sm ghost" onClick={() => setItems(id, items.filter((_, k) => k !== i))} aria-label="Remove from setlist">
                  <Icon name="close" size={14} />
                </button>
              </div>
            </li>
          )
        })}
      </ol>

      <section className="card no-print">
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => setAdding((a) => !a)}>
            <Icon name="plus" size={16} /> Add songs
          </button>
          <button
            className="btn"
            onClick={() => {
              const s = blankSong()
              saveSong(s)
              addToSetlist(id, s.id)
              navigate(`/gig/song/${s.id}?tab=edit`)
            }}
          >
            New song
          </button>
          <a className="btn primary" href={href(`/gig/perform/set/${id}`)} title="Music stand: full screen, big type, next and previous">
            <Icon name="play" size={16} /> Perform
          </a>
          <button className="btn" onClick={() => window.print()}>
            <Icon name="print" size={16} /> Print the list
          </button>
          <a className="btn" href={href(`/gig/print/set/${id}`)} title="Every chart in the set, one after another, ready to print as one PDF">
            <Icon name="print" size={16} /> Print all charts
          </a>
          {needChart.length > 0 && ai.configured && ai.hasPasscode && !drafting && (
            <button className="btn primary" onClick={() => void draftAll()} title="The coach writes a draft chart for every song that has none, in Nashville numbers, in the recording's key">
              Draft charts for {needChart.length} song{needChart.length === 1 ? '' : 's'}
            </button>
          )}
          {drafting && (
            <span className="row small" style={{ alignItems: 'center', gap: 8 }}>
              <span className="ai-dots" aria-hidden>
                <i />
                <i />
                <i />
              </span>
              Drafting {drafting.i} of {drafting.n} · {drafting.title}
              <button className="btn sm ghost" onClick={() => (stopRef.stop = true)}>
                Stop
              </button>
            </span>
          )}
        </div>
        <div className="quick-add stack-sm">
          <input
            className="input"
            placeholder="Add any song: type a title (and artist), Enter to add"
            value={quick}
            onChange={(e) => {
              const v = e.target.value
              setQuick(v)
              if (searchTimer.t) clearTimeout(searchTimer.t)
              if (v.trim().length < 3 || !ai.server || !ai.hasPasscode) {
                setHits([])
                return
              }
              searchTimer.t = window.setTimeout(() => searchSongs({ q: v.trim() }).then((r) => setHits(r.hits)).catch(() => setHits([])), 350)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && quick.trim()) {
                const [t, a = ''] = quick.split(/\s+[—–-]\s+|\s+by\s+/i)
                addToSetlist(id, songByTitle(t.trim(), '', a.trim()).id)
                setQuick('')
                setHits([])
              }
            }}
            aria-label="Add a song by title"
          />
          {hits.length > 0 && (
            <ul className="video-hits quick-hits">
              {hits.map((h, i) => (
                <li key={i} className="video-hit" style={{ gridTemplateColumns: '1fr auto' }}>
                  <span>
                    <strong>{h.title}</strong> <span className="muted">· {h.artist}</span>
                    {h.album && <span className="small muted"> · {h.album}</span>}
                    {h.seconds ? <span className="small muted mono"> · {fmtLength(h.seconds)}</span> : null}
                  </span>
                  <button className="btn sm primary" onClick={() => addHit(h)}>
                    Add
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <PlaylistImport
          compact
          onImport={(_, tracks) => {
            const n = importTracks(id, tracks)
            toast(`${n} song${n === 1 ? '' : 's'} added`)
          }}
        />
        {adding && (
          <div className="stack-sm" style={{ marginTop: 8 }}>
            {inLib.length > 0 && (
              <div className="row">
                <select className="input grow" value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Song from your library">
                  <option value="">From your library…</option>
                  {inLib.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                      {s.artist ? ` · ${s.artist}` : ''} ({s.key})
                    </option>
                  ))}
                </select>
                <button
                  className="btn primary"
                  disabled={!pick}
                  onClick={() => {
                    addToSetlist(id, pick)
                    setPick('')
                  }}
                >
                  Add
                </button>
              </div>
            )}
            <textarea className="input" rows={5} placeholder={'Or paste titles, one per line'} value={paste} onChange={(e) => setPaste(e.target.value)} />
            <button
              className="btn primary"
              disabled={!paste.trim()}
              onClick={() => {
                const n = importTitles(id, paste)
                toast(`${n} song${n === 1 ? '' : 's'} added`)
                setPaste('')
                setAdding(false)
              }}
            >
              Import these
            </button>
          </div>
        )}
      </section>
    </div>
  )
}

/**
 * Drag a list item by its handle (mouse or touch) and drop it where it lands.
 * The dragged row follows the pointer; the rows it passes slide out of the
 * way; on release the order is committed through `onMove(from, to)`.
 */
function useDragList(onMove: (from: number, to: number) => void) {
  const listRef = useRef<HTMLOListElement>(null)
  const [from, setFrom] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const [dy, setDy] = useState(0)
  const st = useRef({ startY: 0, from: -1, over: -1, rowH: 0, tops: [] as number[] })

  const start = (e: React.PointerEvent, i: number) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    const list = listRef.current
    if (!list) return
    const rows = Array.from(list.querySelectorAll<HTMLElement>('li[data-index]'))
    st.current = { startY: e.clientY, from: i, over: i, rowH: rows[i]?.offsetHeight ?? 48, tops: rows.map((r) => r.getBoundingClientRect().top + r.offsetHeight / 2) }
    setFrom(i)
    setOver(i)
    setDy(0)
    const target = e.currentTarget as HTMLElement
    try {
      target.setPointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
    const onMoveEv = (ev: PointerEvent) => {
      const d = ev.clientY - st.current.startY
      setDy(d)
      const y = st.current.tops[st.current.from] + d
      let o = st.current.from
      const tops = st.current.tops
      for (let k = 0; k < tops.length; k++) if (y > tops[k]) o = k
      if (y < tops[0]) o = 0
      if (o !== st.current.over) {
        st.current.over = o
        setOver(o)
      }
      ev.preventDefault()
    }
    const end = () => {
      target.removeEventListener('pointermove', onMoveEv)
      target.removeEventListener('pointerup', end)
      target.removeEventListener('pointercancel', end)
      const { from: f, over: o } = st.current
      setFrom(null)
      setOver(null)
      setDy(0)
      if (f >= 0 && o >= 0 && f !== o) onMove(f, o)
    }
    target.addEventListener('pointermove', onMoveEv)
    target.addEventListener('pointerup', end)
    target.addEventListener('pointercancel', end)
  }

  const styleFor = (i: number): React.CSSProperties | undefined => {
    if (from === null || over === null) return undefined
    const h = st.current.rowH + 6
    if (i === from) return { transform: `translateY(${dy}px)`, zIndex: 3, position: 'relative', transition: 'none' }
    if (from < over && i > from && i <= over) return { transform: `translateY(-${h}px)` }
    if (from > over && i >= over && i < from) return { transform: `translateY(${h}px)` }
    return undefined
  }
  return { listRef, from, over, start, styleFor }
}
