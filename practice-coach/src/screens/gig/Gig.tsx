import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { toast } from '../../components/Toast'
import { createSetlist, deleteSetlist, importTitles, importTracks, saveSong, blankSong, seedTwoShades } from '../../gig/actions'
import { PlaylistImport } from '../../components/PlaylistImport'
import { href, navigate } from '../../lib/router'
import { useData } from '../../store/store'

/** The Gig tab: your setlists and your song library. Separate from the practice plan. */
export function Gig() {
  const { gig } = useData()
  const [newName, setNewName] = useState('')
  const [importing, setImporting] = useState(false)
  const [paste, setPaste] = useState('')
  const [filter, setFilter] = useState('')
  const songs = Object.values(gig.songs).sort((a, b) => a.title.localeCompare(b.title))
  const shown = filter ? songs.filter((s) => `${s.title} ${s.artist} ${s.key}`.toLowerCase().includes(filter.toLowerCase())) : songs

  function create(withPaste: boolean) {
    const s = createSetlist(newName || 'New set')
    if (withPaste && paste.trim()) {
      const n = importTitles(s.id, paste)
      toast(`${n} song${n === 1 ? '' : 's'} added`)
    }
    setNewName('')
    setPaste('')
    setImporting(false)
    navigate(`/gig/set/${s.id}`)
  }

  return (
    <div className="screen">
      <div className="screen-head">
        <span className="eyebrow">Gig</span>
        <h1>Learn the set</h1>
        <p className="muted small">Setlists, charts in numbers or names, lyric sheets, and everything you need to learn each song, in one place.</p>
      </div>

      <section className="card">
        <div className="row-between">
          <h2>Setlists</h2>
          {!gig.order.length && (
            <button className="btn sm" onClick={() => navigate(`/gig/set/${seedTwoShades()}`)}>
              Load the 2 Shades of Soul example
            </button>
          )}
        </div>
        {gig.order.length > 0 && (
          <ul className="setlists">
            {gig.order.map((id) => {
              const s = gig.setlists[id]
              if (!s) return null
              const live = s.items.filter((i) => !i.cut)
              const learned = live.filter((i) => gig.songs[i.songId]?.learned).length
              return (
                <li key={id} className="setlist-row">
                  <a className="grow" href={href(`/gig/set/${id}`)}>
                    <strong>{s.name}</strong>
                    <div className="small muted">
                      {live.length} song{live.length === 1 ? '' : 's'}
                      {s.items.length > live.length ? ` · ${s.items.length - live.length} cut` : ''}
                      {live.length ? ` · ${learned}/${live.length} learned` : ''}
                    </div>
                  </a>
                  <button
                    className="btn sm ghost"
                    aria-label="Delete setlist"
                    onClick={() => {
                      if (confirm(`Delete "${s.name}"? The songs stay in your library.`)) deleteSetlist(id)
                    }}
                  >
                    <Icon name="close" size={14} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <form
          className="stack-sm"
          onSubmit={(e) => {
            e.preventDefault()
            create(importing)
          }}
        >
          <div className="row">
            <input className="input grow" placeholder="New setlist name (the venue, the band, the date…)" value={newName} onChange={(e) => setNewName(e.target.value)} />
            <button className="btn primary" type="submit">
              <Icon name="plus" size={16} /> Create
            </button>
          </div>
          {importing ? (
            <>
              <textarea className="input" rows={8} placeholder={'Paste the setlist, one song per line:\n1. Dock of the Bay\n2. Isn’t She Lovely (Key: F)\nMy Girl — The Temptations'} value={paste} onChange={(e) => setPaste(e.target.value)} />
              <p className="small muted">Numbers are stripped. "Title — Artist" and "(Key: G)" are read. A line wrapped in ~~tildes~~ is kept but marked cut.</p>
            </>
          ) : (
            <button type="button" className="linklike small" onClick={() => setImporting(true)}>
              Paste a setlist to import
            </button>
          )}
        </form>
        <PlaylistImport
          onImport={(name, tracks) => {
            const s = createSetlist(name)
            const n = importTracks(s.id, tracks)
            toast(`${n} song${n === 1 ? '' : 's'} added`)
            navigate(`/gig/set/${s.id}`)
          }}
        />
        {gig.order.length > 0 && !Object.values(gig.setlists).some((s) => s.name === '2 Shades of Soul') && (
          <button className="linklike small" onClick={() => navigate(`/gig/set/${seedTwoShades()}`)}>
            Load the 2 Shades of Soul example set
          </button>
        )}
      </section>

      <section className="card">
        <div className="row-between">
          <h2>Songs</h2>
          <button
            className="btn sm"
            onClick={() => {
              const s = blankSong()
              saveSong(s)
              navigate(`/gig/song/${s.id}?tab=edit`)
            }}
          >
            <Icon name="plus" size={16} /> New song
          </button>
        </div>
        {songs.length > 6 && <input className="input" placeholder="Find a song" value={filter} onChange={(e) => setFilter(e.target.value)} />}
        {shown.length ? (
          <ul className="song-lib">
            {shown.map((s) => (
              <li key={s.id}>
                <a href={href(`/gig/song/${s.id}`)} className="song-lib-row">
                  <span className="grow">
                    <strong>{s.title}</strong>
                    {s.artist && <span className="muted"> · {s.artist}</span>}
                  </span>
                  <span className="small muted">
                    {s.sections.some((x) => x.bars.trim()) ? 'chart' : ''}
                    {s.sections.some((x) => x.lyrics.trim()) ? ' · lyrics' : ''}
                  </span>
                  <span className="chart-key sm">{s.key || '?'}</span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="small muted">No songs yet. Create a setlist and paste the titles, or add a song.</p>
        )}
      </section>
    </div>
  )
}
