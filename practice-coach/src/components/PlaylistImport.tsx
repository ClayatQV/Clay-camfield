import { useState } from 'react'
import type { PlaylistRead } from '../../api/_lib/schemas'
import { readPlaylistLink } from '../ai/client'
import { useAiStatus } from '../ai/hooks'
import { Icon } from './Icon'

/**
 * Paste a Spotify, Apple Music, YouTube or Deezer playlist link; the server
 * reads the public track list; the player picks the tracks and confirms.
 */
export function PlaylistImport({ onImport, compact = false }: { onImport: (name: string, tracks: { title: string; artist: string }[]) => void; compact?: boolean }) {
  const ai = useAiStatus()
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [read, setRead] = useState<PlaylistRead | null>(null)
  const [picked, setPicked] = useState<boolean[]>([])
  const [name, setName] = useState('')

  async function go() {
    setBusy(true)
    setErr(null)
    try {
      const r = await readPlaylistLink({ url: url.trim() })
      setRead(r)
      setPicked(r.tracks.map(() => true))
      setName(r.name)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not read that link.')
    } finally {
      setBusy(false)
    }
  }
  const canRead = ai.server && ai.hasPasscode

  return (
    <div className="stack-sm playlist-import">
      {!compact && <span className="label">Import a playlist</span>}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          void go()
        }}
      >
        <input className="input grow" placeholder="Paste a Spotify, Apple Music, YouTube or Deezer playlist link" value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" />
        <button className="btn primary" type="submit" disabled={busy || !url.trim() || !canRead}>
          {busy ? 'Reading…' : 'Read it'}
        </button>
      </form>
      {!canRead && <p className="small muted">Reading a link needs the app's server and your passcode (Assessment page). Pasting titles always works.</p>}
      {canRead && !read && <p className="small muted">Public playlists and albums only. Private ones can't be read from a link; paste the titles instead.</p>}
      {err && <p className="small" style={{ color: 'var(--amber)' }}>{err}</p>}
      {read && (
        <div className="card flat stack-sm">
          <div className="row">
            <input className="input grow" value={name} onChange={(e) => setName(e.target.value)} aria-label="Setlist name" />
            <span className="small muted">
              {read.tracks.length} tracks · {read.source}
            </span>
          </div>
          <ul className="import-list">
            {read.tracks.map((t, i) => (
              <li key={i}>
                <label className="check-row">
                  <input type="checkbox" checked={picked[i]} onChange={() => setPicked((p) => p.map((x, k) => (k === i ? !x : x)))} />
                  <span>
                    <strong>{t.title}</strong>
                    {t.artist && <span className="muted"> · {t.artist}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <div className="row">
            <button className="btn ghost" onClick={() => setRead(null)}>
              Cancel
            </button>
            <button className="btn sm" onClick={() => setPicked(picked.map(() => !picked.every(Boolean)))}>
              {picked.every(Boolean) ? 'None' : 'All'}
            </button>
            <button
              className="btn primary grow"
              disabled={!picked.some(Boolean)}
              onClick={() => {
                onImport(
                  name.trim() || read.name,
                  read.tracks.filter((_, i) => picked[i]).map((t) => ({ title: t.title, artist: t.artist })),
                )
                setRead(null)
                setUrl('')
              }}
            >
              <Icon name="plus" size={16} /> Add {picked.filter(Boolean).length} song{picked.filter(Boolean).length === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
