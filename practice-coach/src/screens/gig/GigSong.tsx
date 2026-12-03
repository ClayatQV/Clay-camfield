import { useState } from 'react'
import type { Chart } from '../../../api/_lib/schemas'
import { getChart } from '../../ai/client'
import { useAiStatus } from '../../ai/hooks'
import { ChartView } from '../../components/ChartView'
import { Icon } from '../../components/Icon'
import { LyricSheet } from '../../components/LyricSheet'
import { toast } from '../../components/Toast'
import { VideoFinder } from '../../components/VideoFinder'
import { VideoWorkbench } from '../../components/VideoWorkbench'
import { applyChart, blankSection, deleteSong, importLyrics, patchSection, patchSong, saveSong } from '../../gig/actions'
import { KEYS, convertChords, transposeKey } from '../../lib/nashville'
import { href, navigate } from '../../lib/router'
import { useData, type GigSong as Song, type GigVideoKind } from '../../store/store'

type Tab = 'chart' | 'lyrics' | 'learn' | 'edit'
const TABS: { id: Tab; label: string }[] = [
  { id: 'chart', label: 'Chart' },
  { id: 'lyrics', label: 'Lyrics' },
  { id: 'learn', label: 'Learn' },
  { id: 'edit', label: 'Edit' },
]
const VIDEO_KINDS: { kind: GigVideoKind; label: string; q: (s: Song) => string }[] = [
  { kind: 'original', label: 'The record', q: (s) => `${s.title} ${s.artist}`.trim() },
  { kind: 'chords', label: 'Chords moving with the song', q: (s) => `${s.title} ${s.artist} chords play along`.trim() },
  { kind: 'tutorial', label: 'Guitar tutorial', q: (s) => `${s.title} ${s.artist} guitar lesson`.trim() },
  { kind: 'backing', label: 'Backing track', q: (s) => `${s.title} backing track ${s.key}`.trim() },
]
const PALETTE = ['1', '2-7', '3-7', '4', '5', '6-7', '7ø', 'b7', '4-', '17', '47', '57', '1/3', '4/1']

/** One song in the Gig tab: the chart, the lyric sheet, the learning videos, and the editor. */
export function GigSong({ id, query }: { id: string; query: URLSearchParams }) {
  const data = useData()
  const song = data.gig.songs[id]
  const tab = (query.get('tab') as Tab) || 'chart'
  const [mode, setMode] = useState<'numbers' | 'names'>('numbers')
  const [viewKey, setViewKey] = useState<string | null>(null)
  if (!song) {
    return (
      <div className="screen">
        <div className="card empty">
          <h2>No such song</h2>
          <a className="btn primary" href={href('/gig')}>
            Back to Gig
          </a>
        </div>
      </div>
    )
  }
  const go = (t: Tab) => navigate(`/gig/song/${id}${t === 'chart' ? '' : `?tab=${t}`}`, { replace: true })
  const key = viewKey ?? song.key

  return (
    <div className="screen gig-song">
      <a className="back-link no-print" href={href('/gig')}>
        <Icon name="back" size={20} /> Gig
      </a>
      <div className="screen-head no-print">
        <span className="eyebrow">
          {song.artist || 'Song'} · {song.key}
          {song.learned ? ' · learned' : ''}
        </span>
        <h1>{song.title}</h1>
      </div>
      <div className="seg full no-print" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} aria-pressed={tab === t.id} onClick={() => go(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'chart' && (
        <>
          <div className="row-between no-print chart-tools">
            <div className="seg" role="group" aria-label="Notation">
              <button aria-pressed={mode === 'numbers'} onClick={() => setMode('numbers')}>
                Numbers
              </button>
              <button aria-pressed={mode === 'names'} onClick={() => setMode('names')}>
                Names
              </button>
            </div>
            <label className="row small" style={{ gap: 6, alignItems: 'center' }}>
              <span className="muted">Key</span>
              <select className="input" value={key} onChange={(e) => setViewKey(e.target.value === song.key ? null : e.target.value)} aria-label="Transpose the chart to">
                {[...new Set([song.key, ...KEYS, ...KEYS.map((k) => k + 'm')])].map((k) => (
                  <option key={k} value={k}>
                    {k}
                    {k === song.key ? ' (the band’s key)' : ''}
                  </option>
                ))}
              </select>
              {viewKey && viewKey !== song.key && (
                <button
                  className="btn sm"
                  onClick={() => {
                    patchSong(id, { key: viewKey })
                    setViewKey(null)
                  }}
                >
                  Make this the key
                </button>
              )}
            </label>
            <button className="btn sm" onClick={() => window.print()}>
              <Icon name="print" size={16} /> Print
            </button>
          </div>
          {song.sections.some((s) => s.bars.trim()) ? (
            <section className="card print-sheet">
              <ChartView song={song} mode={mode} keyOverride={key} />
            </section>
          ) : (
            <section className="card empty">
              <h2>No chart yet</h2>
              <p className="small muted">Write the bars in Edit, or let the coach draft them from memory in Learn.</p>
              <div className="row" style={{ justifyContent: 'center' }}>
                <button className="btn" onClick={() => go('edit')}>
                  Write it
                </button>
                <button className="btn primary" onClick={() => go('learn')}>
                  Draft it with the coach
                </button>
              </div>
            </section>
          )}
        </>
      )}

      {tab === 'lyrics' && <LyricsTab song={song} />}
      {tab === 'learn' && <LearnTab song={song} />}
      {tab === 'edit' && <EditTab song={song} />}
    </div>
  )
}

/* ---------------- lyrics ---------------- */

function LyricsTab({ song }: { song: Song }) {
  const [editing, setEditing] = useState(false)
  const [paste, setPaste] = useState('')
  const lay = song.layout
  const set = (patch: Partial<Song['layout']>) => patchSong(song.id, { layout: { ...lay, ...patch } })
  const hasLyrics = song.sections.some((s) => s.lyrics.trim())
  return (
    <>
      <div className="row-between no-print chart-tools" style={{ flexWrap: 'wrap' }}>
        <div className="seg" role="group" aria-label="Chords over the lyrics">
          {(['none', 'numbers', 'names'] as const).map((m) => (
            <button key={m} aria-pressed={lay.chords === m} onClick={() => set({ chords: m })}>
              {m === 'none' ? 'Lyrics only' : m === 'numbers' ? 'Numbers' : 'Names'}
            </button>
          ))}
        </div>
        <div className="seg" role="group" aria-label="Columns">
          <button aria-pressed={lay.columns === 1} onClick={() => set({ columns: 1 })}>
            1 col
          </button>
          <button aria-pressed={lay.columns === 2} onClick={() => set({ columns: 2 })}>
            2 cols
          </button>
        </div>
        <label className="row small" style={{ gap: 6, alignItems: 'center' }}>
          <span className="muted">Size</span>
          <input type="range" min={10} max={28} value={lay.font} onChange={(e) => set({ font: Number(e.target.value) })} aria-label="Font size" />
          <span className="mono">{lay.font}</span>
        </label>
        <button className={`btn sm${editing ? ' primary' : ''}`} onClick={() => setEditing((e) => !e)} disabled={!hasLyrics}>
          {editing ? 'Done placing chords' : 'Place chords'}
        </button>
        <button className="btn sm" onClick={() => window.print()}>
          <Icon name="print" size={16} /> Print
        </button>
      </div>
      {hasLyrics ? (
        <section className="card print-sheet">
          <LyricSheet song={song} chords={editing && lay.chords === 'none' ? 'numbers' : lay.chords} columns={lay.columns} font={lay.font} editing={editing} palette={PALETTE} onChangeLyrics={(sid, lyrics) => patchSection(song.id, sid, { lyrics })} />
        </section>
      ) : (
        <section className="card">
          <h2>Paste the lyric sheet</h2>
          <p className="small muted">Your own sheet, as text: a title line, "Key: G", then section letters (V, Pre, C, B, A) above the lines. Blank lines split sections if there are no letters.</p>
          <textarea className="input" rows={12} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'Dock of the Bay\nKey: G\nV\nSittin’ in the morning sun\n…'} />
          <button
            className="btn primary"
            disabled={!paste.trim()}
            onClick={() => {
              importLyrics(song.id, paste)
              setPaste('')
              toast('Lyrics in')
            }}
          >
            Use these lyrics
          </button>
        </section>
      )}
    </>
  )
}

/* ---------------- learn ---------------- */

function LearnTab({ song }: { song: Song }) {
  const ai = useAiStatus()
  const [kind, setKind] = useState<GigVideoKind>(song.videos.original ? 'original' : 'chords')
  const [drafting, setDrafting] = useState(false)
  const [draft, setDraft] = useState<Chart | null>(null)
  const [notes, setNotes] = useState('')
  const v = song.videos[kind]
  const spec = VIDEO_KINDS.find((k) => k.kind === kind)!
  const hasChart = song.sections.some((s) => s.bars.trim())

  async function askChart() {
    setDrafting(true)
    try {
      const c = await getChart({ title: song.title, artist: song.artist || null, key: song.key || null, notes: notes.trim() || null })
      setDraft(c)
    } catch (e) {
      toast(`Couldn't draft the chart: ${e instanceof Error ? e.message : 'unknown error'}`, 5000)
    } finally {
      setDrafting(false)
    }
  }

  return (
    <div className="stack">
      <section className="card">
        <div className="chips" role="group" aria-label="What to watch">
          {VIDEO_KINDS.map((k) => (
            <button key={k.kind} className="chip" aria-pressed={kind === k.kind} onClick={() => setKind(k.kind)}>
              {k.label}
              {song.videos[k.kind] ? ' ✓' : ''}
            </button>
          ))}
        </div>
        {v ? (
          <VideoWorkbench
            videoId={v.id}
            sections={[]}
            onSections={() => {}}
            heading={v.title ?? spec.label}
            markHelp="Mark the sections you need to drill (the intro lick, the turnaround, the stop), then loop them slowed down."
            actions={
              <button className="btn sm ghost" onClick={() => patchSong(song.id, { videos: { ...song.videos, [kind]: undefined } })}>
                Pick a different video
              </button>
            }
          />
        ) : (
          <VideoFinder key={kind} query={spec.q(song)} exclude={[]} heading={spec.label} onPick={(p) => patchSong(song.id, { videos: { ...song.videos, [kind]: { id: p.id, title: p.title } } })} />
        )}
      </section>

      <section className="card">
        <h2>{hasChart ? 'Check the chart with the coach' : 'Draft the chart with the coach'}</h2>
        <p className="small muted">The coach writes the changes from memory in Nashville numbers, in {song.key}, and says how sure it is. You check it against the record and fix anything in Edit.</p>
        {ai.configured && ai.hasPasscode ? (
          <>
            <input className="input" placeholder="Anything it should know? (the live version, a key change, your arrangement…)" value={notes} onChange={(e) => setNotes(e.target.value)} />
            <button className="btn primary" onClick={() => void askChart()} disabled={drafting}>
              {drafting ? 'Writing the chart…' : hasChart ? 'Write a second opinion' : 'Draft the chart'}
            </button>
          </>
        ) : (
          <p className="small muted">Needs the coach's server and your passcode (Assessment page).</p>
        )}
        {draft && (
          <div className="stack-sm draft">
            <div className="row-between">
              <strong>
                Draft · {draft.key}
                {draft.tempo ? ` · ${draft.tempo} bpm` : ''}
                {draft.feel ? ` · ${draft.feel}` : ''} · confidence {draft.confidence}
              </strong>
            </div>
            <ChartView song={{ ...song, key: draft.key, tempo: draft.tempo, feel: draft.feel ?? '', sections: draft.sections.map((s, i) => ({ id: `d${i}`, label: s.label, bars: s.bars, repeat: null, lyrics: '', note: s.note ?? '' })), form: draft.form, tips: draft.tips, notes: '' }} mode="numbers" dense />
            <div className="row">
              <button className="btn ghost grow" onClick={() => setDraft(null)}>
                Discard
              </button>
              <button
                className="btn primary grow"
                onClick={() => {
                  applyChart(song.id, draft)
                  setDraft(null)
                  toast('Chart added. Check it in Edit.')
                  navigate(`/gig/song/${song.id}`, { replace: true })
                }}
              >
                Use this chart
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

/* ---------------- edit ---------------- */

function EditTab({ song }: { song: Song }) {
  const [paste, setPaste] = useState('')
  const p = (patch: Partial<Song>) => patchSong(song.id, patch)
  const sections = song.sections
  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= sections.length) return
    const next = [...sections]
    ;[next[i], next[j]] = [next[j], next[i]]
    p({ sections: next })
  }
  return (
    <div className="stack">
      <section className="card">
        <div className="grid-2">
          <label className="field">
            <span className="label">Title</span>
            <input className="input" value={song.title} onChange={(e) => p({ title: e.target.value })} />
          </label>
          <label className="field">
            <span className="label">Artist</span>
            <input className="input" value={song.artist} onChange={(e) => p({ artist: e.target.value })} />
          </label>
          <label className="field">
            <span className="label">Key</span>
            <div className="row">
              <input className="input" style={{ width: 90 }} value={song.key} onChange={(e) => p({ key: e.target.value })} />
              <button className="btn sm" onClick={() => p({ key: transposeKey(song.key, -1) })} aria-label="Down a half step">
                −½
              </button>
              <button className="btn sm" onClick={() => p({ key: transposeKey(song.key, 1) })} aria-label="Up a half step">
                +½
              </button>
            </div>
          </label>
          <label className="field">
            <span className="label">Tempo / feel</span>
            <div className="row">
              <input className="input" style={{ width: 90 }} type="number" placeholder="bpm" value={song.tempo ?? ''} onChange={(e) => p({ tempo: e.target.value ? Number(e.target.value) : null })} />
              <input className="input grow" placeholder="slow 12/8, medium swing…" value={song.feel} onChange={(e) => p({ feel: e.target.value })} />
            </div>
          </label>
        </div>
        <label className="field">
          <span className="label">Form (the roadmap, comma-separated)</span>
          <input className="input" value={song.form.join(', ')} onChange={(e) => p({ form: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} placeholder="I, V, Pre, C, V, Pre, C2, Solo: V / Pre / C, Vamp" />
        </label>
        <label className="field">
          <span className="label">Notes</span>
          <input className="input" value={song.notes} onChange={(e) => p({ notes: e.target.value })} placeholder="Ends on the cut; watch the drummer for the stop" />
        </label>
        <label className="check-row">
          <input type="checkbox" checked={song.learned} onChange={(e) => p({ learned: e.target.checked })} />
          <span>Learned</span>
        </label>
      </section>

      <section className="card">
        <div className="row-between">
          <h2>Sections</h2>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn sm" onClick={() => p({ sections: sections.map((s) => ({ ...s, bars: convertChords(s.bars.replace(/(^|\s)([^\s|]+)/g, (m, sp, tok) => (/^(%|:?\|\|?:?)$/.test(tok) ? m : `${sp}[${tok}]`)), song.key, 'names').replace(/\[([^\]]+)\]/g, '$1'), lyrics: convertChords(s.lyrics, song.key, 'names') })) })} title="Rewrite every chord as a name in this key">
              To names
            </button>
            <button className="btn sm" onClick={() => p({ sections: sections.map((s) => ({ ...s, bars: convertChords(s.bars.replace(/(^|\s)([^\s|]+)/g, (m, sp, tok) => (/^(%|:?\|\|?:?)$/.test(tok) ? m : `${sp}[${tok}]`)), song.key, 'numbers').replace(/\[([^\]]+)\]/g, '$1'), lyrics: convertChords(s.lyrics, song.key, 'numbers') })) })} title="Rewrite every chord as a number in this key">
              To numbers
            </button>
          </div>
        </div>
        <p className="small muted">
          Bars: <code>| 1 | % | 4 | 5 :||</code> · two chords in a bar: <code>1 2-7</code> · qualities: <code>6-7 4Δ 57 b6Δ 7ø 5#° 1/3 57(#9)</code> · names work too: <code>| CΔ | D-7 G7 |</code>. Lyrics take chords in brackets: <code>[1]Sittin' in the [4]morning sun</code>.
        </p>
        <div className="stack">
          {sections.map((s, i) => (
            <div key={s.id} className="card flat section-edit">
              <div className="row" style={{ alignItems: 'center' }}>
                <input className="input" style={{ width: 90 }} value={s.label} onChange={(e) => patchSection(song.id, s.id, { label: e.target.value })} aria-label="Section label" />
                <input className="input" style={{ width: 70 }} type="number" min={2} placeholder="×" value={s.repeat ?? ''} onChange={(e) => patchSection(song.id, s.id, { repeat: e.target.value ? Number(e.target.value) : null })} aria-label="Repeat count" />
                <input className="input grow" placeholder="note (riff, 2x light groove, hits on 1)" value={s.note} onChange={(e) => patchSection(song.id, s.id, { note: e.target.value })} />
                <button className="btn sm icon" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">
                  ↑
                </button>
                <button className="btn sm icon" onClick={() => move(i, 1)} disabled={i === sections.length - 1} aria-label="Move down">
                  ↓
                </button>
                <button className="btn sm ghost" onClick={() => p({ sections: sections.filter((x) => x.id !== s.id) })} aria-label="Remove section">
                  <Icon name="close" size={14} />
                </button>
              </div>
              <input className="input mono" placeholder="| 1 | % | 4 | 5 :||" value={s.bars} onChange={(e) => patchSection(song.id, s.id, { bars: e.target.value })} aria-label={`${s.label} bars`} />
              <textarea className="input" rows={Math.min(10, Math.max(2, s.lyrics.split('\n').length))} placeholder="Lyrics for this section (chords in [brackets] go above the word that follows)" value={s.lyrics} onChange={(e) => patchSection(song.id, s.id, { lyrics: e.target.value })} aria-label={`${s.label} lyrics`} />
            </div>
          ))}
        </div>
        <div className="row">
          {['I', 'V', 'Pre', 'C', 'B', 'Solo', 'Tag', 'Out'].map((l) => (
            <button key={l} className="btn sm" onClick={() => p({ sections: [...sections, blankSection(l)] })}>
              + {l}
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Paste a lyric sheet</h2>
        <textarea className="input" rows={6} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'Title\nKey: G\nV\nlyrics…\nC\nlyrics…'} />
        <div className="row">
          <button
            className="btn primary"
            disabled={!paste.trim()}
            onClick={() => {
              importLyrics(song.id, paste)
              setPaste('')
              toast('Lyrics in')
            }}
          >
            Add these lyrics
          </button>
          <button
            className="btn ghost"
            onClick={() => {
              if (confirm(`Delete "${song.title}" from your library?`)) {
                deleteSong(song.id)
                navigate('/gig')
              }
            }}
          >
            Delete song
          </button>
        </div>
      </section>
    </div>
  )
}

export { saveSong }
