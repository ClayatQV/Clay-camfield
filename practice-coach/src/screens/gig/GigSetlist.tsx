import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { toast } from '../../components/Toast'
import { addToSetlist, applyChart, importTitles, importTracks, renameSetlist, saveSong, blankSong, setItems } from '../../gig/actions'
import { PlaylistImport } from '../../components/PlaylistImport'
import { getChart, searchSongs } from '../../ai/client'
import type { SongSearchHit } from '../../../api/_lib/schemas'
import { fetchLyricsInto, songByTitle } from '../../gig/actions'
import { useAiStatus } from '../../ai/hooks'
import { href, navigate } from '../../lib/router'
import { useData } from '../../store/store'

/** One setlist: order, cuts, keys, learned marks, printing, and adding songs. */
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
    const next = [...items]
    ;[next[i], next[j]] = [next[j], next[i]]
    setItems(id, next)
  }
  const live = items.filter((i) => !i.cut)
  const inLib = Object.values(gig.songs).filter((s) => !items.some((i) => i.songId === s.id)).sort((a, b) => a.title.localeCompare(b.title))
  const needChart = live.map((i) => gig.songs[i.songId]).filter((s) => s && !s.sections.some((x) => x.bars.trim()))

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

  return (
    <div className="screen gig-set">
      <a className="back-link no-print" href={href('/gig')}>
        <Icon name="back" size={20} /> Gig
      </a>
      <div className="screen-head">
        <span className="eyebrow">Setlist</span>
        <input className="h1-input" value={set.name} onChange={(e) => renameSetlist(id, e.target.value)} aria-label="Setlist name" />
        <p className="muted small">
          {live.length} songs{items.length > live.length ? `, ${items.length - live.length} cut` : ''} · {live.filter((i) => gig.songs[i.songId]?.learned).length} learned
        </p>
      </div>

      <ol className="setlist-items">
        {items.map((it, i) => {
          const s = gig.songs[it.songId]
          if (!s) return null
          return (
            <li key={it.songId} className={`setlist-item${it.cut ? ' cut' : ''}${s.learned ? ' learned' : ''}`}>
              <span className="num mono">{i + 1}</span>
              <a className="grow" href={href(`/gig/song/${s.id}`)}>
                <strong>{s.title}</strong>
                {s.artist && <span className="muted small"> · {s.artist}</span>}
                <div className="small muted">
                  {s.sections.some((x) => x.bars.trim()) ? 'chart' : 'no chart'}
                  {s.sections.some((x) => x.lyrics.trim()) ? ' · lyrics' : ''}
                  {s.videos.original || s.videos.chords ? ' · video' : ''}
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
                  </span>
                  <button
                    className="btn sm primary"
                    onClick={() => {
                      addToSetlist(id, songByTitle(h.title, '', h.artist).id)
                      setQuick('')
                      setHits([])
                    }}
                  >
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
