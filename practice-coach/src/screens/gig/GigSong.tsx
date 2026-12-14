import { useEffect, useRef, useState } from 'react'
import type { Chart, CrossCheckResult } from '../../../api/_lib/schemas'
import { getChart, getCrossCheck } from '../../ai/client'
import { useAiStatus } from '../../ai/hooks'
import { ChordSheet, type SheetOptions } from '../../components/ChordSheet'
import { CrossCheckNotes } from '../../components/CrossCheckNotes'
import { Icon } from '../../components/Icon'
import { ListenCard } from '../../components/ListenCard'
import { toast } from '../../components/Toast'
import { VideoFinder } from '../../components/VideoFinder'
import { VideoWorkbench } from '../../components/VideoWorkbench'
import { applyChart, applyCrossCheck, deleteSong, fetchLyricsInto, patchSection, patchSong, saveSongText } from '../../gig/actions'
import { mergeCrossCheck } from '../../gig/crosscheck'
import { songToText } from '../../gig/sheetText'
import { KEYS, transposeKey, type Notation } from '../../lib/nashville'
import { href, navigate } from '../../lib/router'
import { useData, type GigSong as Song, type GigVideoKind } from '../../store/store'

type Panel = 'media' | 'edit' | 'more'
const VIDEO_KINDS: { kind: GigVideoKind; label: string; q: (s: Song) => string }[] = [
  { kind: 'original', label: 'The record', q: (s) => `${s.title} ${s.artist}`.trim() },
  { kind: 'chords', label: 'Chords video', q: (s) => `${s.title} ${s.artist} chords play along`.trim() },
  { kind: 'tutorial', label: 'Tutorial', q: (s) => `${s.title} ${s.artist} guitar lesson`.trim() },
  { kind: 'backing', label: 'Backing track', q: (s) => `${s.title} backing track ${s.key}`.trim() },
]
const PALETTE = ['1', '2-7', '3-7', '4', '5', '6-7', '7ø', 'b7', '4-', '17', '47', '57', '1/3', '4/1']

/**
 * One song: the chord sheet in the middle (Planning Center meets Ultimate
 * Guitar), the media player, the editor and the coach beside it. Lyrics are
 * fetched the first time if the song has none; videos pick themselves.
 */
export function GigSong({ id, query }: { id: string; query: URLSearchParams }) {
  const data = useData()
  const song = data.gig.songs[id]
  const ai = useAiStatus()
  const [panel, setPanel] = useState<Panel>((query.get('tab') as Panel) === 'edit' ? 'edit' : 'media')
  const [mode, setMode] = useState<Notation>(song?.layout.chords === 'names' ? 'names' : 'numbers')
  const [viewKey, setViewKey] = useState<string | null>(null)
  const [placing, setPlacing] = useState(false)
  const [pending, setPending] = useState('1')
  const [autoScroll, setAutoScroll] = useState(0)
  const triedLyrics = useRef<string | null>(null)

  // First open with no lyrics: fetch them (one try per song per visit).
  useEffect(() => {
    if (!song || !ai.server || !ai.hasPasscode) return
    if (song.sections.some((s) => s.lyrics.trim()) || triedLyrics.current === song.id) return
    triedLyrics.current = song.id
    fetchLyricsInto(song.id)
      .then((r) => r === 'added' && toast('Lyrics found'))
      .catch(() => {})
  }, [song, ai.server, ai.hasPasscode])

  // Autoscroll: pixels per second, 0 = off.
  useEffect(() => {
    if (!autoScroll) return
    let raf = 0
    let last = performance.now()
    const tick = (t: number) => {
      window.scrollBy(0, ((t - last) / 1000) * autoScroll)
      last = t
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [autoScroll])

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
  const key = viewKey ?? song.key
  const lay = song.layout
  const setLay = (patch: Partial<Song['layout']>) => patchSong(id, { layout: { ...lay, ...patch } })
  const opts: SheetOptions = {
    mode,
    key,
    font: lay.font,
    columns: lay.columns,
    lyrics: lay.chords !== 'none' || true,
    overLyrics: placing ? mode : lay.chords === 'none' ? 'none' : mode,
    editing: placing,
    pending,
    onChangeLyrics: (sid, lyrics) => patchSection(id, sid, { lyrics }),
  }
  const [showLyrics, setShowLyrics] = useState(true)
  opts.lyrics = showLyrics

  return (
    <div className="screen gig-song">
      <a className="back-link no-print" href={href('/gig')}>
        <Icon name="back" size={20} /> Gig
      </a>

      <div className="song-toolbar no-print">
        <div className="seg" role="group" aria-label="Notation">
          <button
            aria-pressed={mode === 'numbers'}
            onClick={() => {
              setMode('numbers')
              if (lay.chords !== 'none') setLay({ chords: 'numbers' })
            }}
          >
            Numbers
          </button>
          <button
            aria-pressed={mode === 'names'}
            onClick={() => {
              setMode('names')
              if (lay.chords !== 'none') setLay({ chords: 'names' })
            }}
          >
            Names
          </button>
        </div>
        <div className="row key-ctl" aria-label="Key">
          <button className="btn sm icon" onClick={() => setViewKey(transposeKey(key || 'C', -1))} aria-label="Down a half step">
            −
          </button>
          <select className="input" value={key} onChange={(e) => setViewKey(e.target.value)} aria-label="Key">
            {[...new Set([song.key, key, ...KEYS, ...KEYS.map((k) => k + 'm')].filter(Boolean))].map((k) => (
              <option key={k} value={k}>
                {k}
                {k === song.key ? ' ·' : ''}
              </option>
            ))}
          </select>
          <button className="btn sm icon" onClick={() => setViewKey(transposeKey(key || 'C', 1))} aria-label="Up a half step">
            +
          </button>
          {viewKey && viewKey !== song.key && (
            <button
              className="btn sm"
              onClick={() => {
                patchSong(id, { key: viewKey })
                setViewKey(null)
              }}
            >
              Keep {viewKey}
            </button>
          )}
        </div>
        <div className="seg" role="group" aria-label="Font size">
          <button onClick={() => setLay({ font: Math.max(10, lay.font - 1) })} aria-label="Smaller">
            A−
          </button>
          <button onClick={() => setLay({ font: Math.min(30, lay.font + 1) })} aria-label="Bigger">
            A+
          </button>
        </div>
        <div className="seg" role="group" aria-label="Lyrics">
          <button aria-pressed={showLyrics && lay.chords !== 'none'} onClick={() => (setShowLyrics(true), setLay({ chords: mode }))}>
            Chords + lyrics
          </button>
          <button aria-pressed={showLyrics && lay.chords === 'none'} onClick={() => (setShowLyrics(true), setLay({ chords: 'none' }))}>
            Lyrics
          </button>
          <button aria-pressed={!showLyrics} onClick={() => setShowLyrics(false)}>
            Chart only
          </button>
        </div>
        <div className="seg" role="group" aria-label="Columns">
          <button aria-pressed={lay.columns === 1} onClick={() => setLay({ columns: 1 })}>
            1
          </button>
          <button aria-pressed={lay.columns === 2} onClick={() => setLay({ columns: 2 })}>
            2
          </button>
        </div>
        <button className={`btn sm${placing ? ' primary' : ''}`} onClick={() => setPlacing((p) => !p)} disabled={!song.sections.some((s) => s.lyrics.trim())}>
          {placing ? 'Done placing' : 'Place chords'}
        </button>
        <button className={`btn sm${autoScroll ? ' amber' : ''}`} onClick={() => setAutoScroll((a) => (a ? 0 : 24))} title="Scroll the sheet slowly">
          {autoScroll ? 'Stop scroll' : 'Autoscroll'}
        </button>
        <a className="btn sm" href={href(`/gig/perform/song/${id}`)} title="Full screen, big type">
          Perform
        </a>
        <button className="btn sm" onClick={() => window.print()}>
          <Icon name="print" size={16} />
        </button>
      </div>

      {placing && (
        <div className="sheet-palette no-print card flat">
          <span className="small muted">Place:</span>
          {PALETTE.map((p) => (
            <button key={p} className={`chip${pending === p ? ' on' : ''}`} aria-pressed={pending === p} onClick={() => setPending(p)}>
              {p}
            </button>
          ))}
          <input className="input" style={{ width: 90 }} placeholder="other" onBlur={(e) => e.target.value.trim() && setPending(e.target.value.trim())} aria-label="Another chord" />
          <span className="small muted">Click a word to put {pending} in front of it. Click a chord to remove it.</span>
        </div>
      )}

      <div className="song-layout">
        <main className="card print-sheet song-main">
          <ChordSheet song={song} o={opts} />
        </main>
        <aside className="song-side no-print">
          <div className="seg full" role="tablist">
            {(['media', 'edit', 'more'] as Panel[]).map((p) => (
              <button key={p} role="tab" aria-selected={panel === p} aria-pressed={panel === p} onClick={() => setPanel(p)}>
                {p === 'media' ? 'Play' : p === 'edit' ? 'Edit' : 'More'}
              </button>
            ))}
          </div>
          {panel === 'media' && <MediaPanel song={song} />}
          {panel === 'edit' && <EditPanel song={song} canAi={ai.configured && ai.hasPasscode} />}
          {panel === 'more' && <MorePanel song={song} />}
        </aside>
      </div>
    </div>
  )
}

/* ---------------- media ---------------- */

function MediaPanel({ song }: { song: Song }) {
  const [kind, setKind] = useState<GigVideoKind>(song.videos.original ? 'original' : song.videos.chords ? 'chords' : 'original')
  const [repick, setRepick] = useState(false)
  const v = song.videos[kind]
  const spec = VIDEO_KINDS.find((k) => k.kind === kind)!
  return (
    <div className="stack-sm">
      <div className="chips" role="group" aria-label="What to play">
        {VIDEO_KINDS.map((k) => (
          <button
            key={k.kind}
            className="chip"
            aria-pressed={kind === k.kind}
            onClick={() => {
              setKind(k.kind)
              setRepick(false)
            }}
          >
            {k.label}
            {song.videos[k.kind] ? ' ✓' : ''}
          </button>
        ))}
      </div>
      {v && !repick ? (
        <VideoWorkbench
          videoId={v.id}
          sections={[]}
          onSections={() => {}}
          heading={v.title ?? spec.label}
          markHelp="Mark the parts you need to drill, then loop them slowed down while you read the chart."
          actions={
            <button className="btn sm ghost" onClick={() => setRepick(true)}>
              Different video
            </button>
          }
        />
      ) : (
        <VideoFinder
          key={kind + (repick ? 'r' : '')}
          query={spec.q(song)}
          exclude={v ? [v.id] : []}
          heading={spec.label}
          autoPick={!repick}
          onPick={(p) => {
            patchSong(song.id, { videos: { ...song.videos, [kind]: { id: p.id, title: p.title } } })
            setRepick(false)
          }}
        />
      )}
      <ListenCard song={song} compact />
    </div>
  )
}

/* ---------------- edit ---------------- */

function EditPanel({ song, canAi }: { song: Song; canAi: boolean }) {
  const [text, setText] = useState(() => songToText(song))
  const [dirty, setDirty] = useState(false)
  const [drafting, setDrafting] = useState(false)
  const [draft, setDraft] = useState<Chart | null>(null)
  const [fetching, setFetching] = useState(false)
  const [checking, setChecking] = useState<number | null>(null)
  const [check, setCheck] = useState<CrossCheckResult | null>(null)
  const [, tick] = useState(0)
  const timer = useRef<number | null>(null)
  const ta = useRef<HTMLTextAreaElement>(null)

  // A running clock while the cross-check reads the web, so a two-minute wait looks alive.
  useEffect(() => {
    if (checking === null) return
    const t = setInterval(() => tick((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [checking])

  // Keep the editor in step when the song changes from elsewhere (lyrics fetched, chart applied) and we're not mid-edit.
  useEffect(() => {
    if (!dirty) setText(songToText(song))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song.updatedAt])
  // The editor grows with its text, so the page scrolls instead of a box inside it.
  useEffect(() => {
    const el = ta.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.max(320, el.scrollHeight + 4)}px`
  }, [text])

  const change = (v: string) => {
    setText(v)
    setDirty(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      saveSongText(song.id, v)
      setDirty(false)
    }, 600)
  }
  const insert = (snippet: string) => {
    const el = ta.current
    if (!el) return
    const a = el.selectionStart ?? text.length
    const b = el.selectionEnd ?? a
    const v = text.slice(0, a) + snippet + text.slice(b)
    change(v)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(a + snippet.length, a + snippet.length)
    })
  }
  async function askChart() {
    setDrafting(true)
    try {
      setDraft(await getChart({ title: song.title, artist: song.artist || null, key: song.key || null }))
    } catch (e) {
      toast(`Couldn't draft the chart: ${e instanceof Error ? e.message : 'unknown error'}`, 5000)
    } finally {
      setDrafting(false)
    }
  }
  async function crossCheck() {
    setChecking(Date.now())
    try {
      const h = song.heard
      const r = await getCrossCheck({
        title: song.title.slice(0, 200),
        artist: song.artist.slice(0, 200) || null,
        key: song.key.slice(0, 10) || null,
        tempo: song.tempo,
        feel: song.feel.slice(0, 60) || null,
        heard: h ? { key: h.key.slice(0, 10), tempo: h.tempo, meter: h.meter, seconds: h.seconds, confidence: h.confidence, bars: h.bars.slice(0, 800) } : null,
        sections: song.sections.slice(0, 60).map((s) => ({ label: s.label.slice(0, 40), bars: s.bars.slice(0, 2000), lyrics: s.lyrics.slice(0, 4000), note: s.note.slice(0, 200) })),
        form: song.form.slice(0, 80).map((f) => f.slice(0, 40)),
        notes: song.notes.slice(0, 1000) || null,
      })
      setCheck(r)
      setDraft(null)
    } catch (e) {
      toast(`Couldn't cross-check: ${e instanceof Error ? e.message : 'unknown error'}`, 6000)
    } finally {
      setChecking(null)
    }
  }
  async function lyrics() {
    setFetching(true)
    try {
      const r = await fetchLyricsInto(song.id)
      toast(r === 'added' ? 'Lyrics added' : r === 'instrumental' ? 'Marked instrumental' : 'No lyrics found; paste them below')
    } catch (e) {
      toast(`Couldn't fetch lyrics: ${e instanceof Error ? e.message : 'unknown error'}`, 5000)
    } finally {
      setFetching(false)
    }
  }
  const hasChart = song.sections.some((s) => s.bars.trim())
  const preview = check ? mergeCrossCheck(song, check, new Date().toISOString()) : null
  const elapsed = checking ? Math.round((Date.now() - checking) / 1000) : 0

  return (
    <div className="stack-sm">
      <ListenCard song={song} />
      <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
        {canAi && (
          <button
            className="btn sm primary"
            onClick={() => void crossCheck()}
            disabled={checking !== null || (!hasChart && !song.heard)}
            title={hasChart || song.heard ? 'Searches for published charts and other versions and reconciles them with what the listener heard, bar by bar. Takes a few minutes.' : 'Listen to the record or draft a chart first'}
          >
            {checking !== null ? `Checking… ${elapsed}s` : 'Cross-check against published charts'}
          </button>
        )}
        {canAi && (
          <button className="btn sm" onClick={() => void askChart()} disabled={drafting} title="The coach's guess from memory; it cannot hear the record">
            {drafting ? 'Drafting…' : hasChart ? 'Coach: second opinion (from memory)' : 'Coach: draft from memory'}
          </button>
        )}
        {canAi && (
          <button className="btn sm" onClick={() => void lyrics()} disabled={fetching}>
            {fetching ? 'Looking…' : 'Find lyrics'}
          </button>
        )}
      </div>
      {checking !== null && <p className="muted small">Reading published charts and other versions, then checking them against the recording bar by bar. This can take two or three minutes; the page stays usable.</p>}
      {check && preview?.crosscheck && (
        <div className="card flat stack-sm draft cc-review">
          <strong>
            Cross-check · {check.key}
            {check.tempo ? ` · ${check.tempo} bpm` : ''} · confidence {check.confidence}
          </strong>
          <CrossCheckNotes note={preview.crosscheck} />
          <ChordSheet dense song={preview} o={{ mode: 'numbers', key: check.key, font: 13, columns: 1, lyrics: true, overLyrics: 'numbers' }} />
          <div className="row">
            <button className="btn ghost grow" onClick={() => setCheck(null)}>
              Discard
            </button>
            <button
              className="btn primary grow"
              onClick={() => {
                applyCrossCheck(song.id, check)
                setCheck(null)
                setDirty(false)
                toast(check.doubts.length ? `Chart applied. ${check.doubts.length} bar${check.doubts.length === 1 ? '' : 's'} marked ? to settle by ear.` : 'Chart applied; nothing left in doubt.')
              }}
            >
              Use this chart
            </button>
          </div>
        </div>
      )}
      {!check && song.crosscheck && (
        <details className="cc-record">
          <summary>
            Cross-checked {new Date(song.crosscheck.at).toLocaleDateString()} · {song.crosscheck.sources.length} source{song.crosscheck.sources.length === 1 ? '' : 's'} · {song.crosscheck.doubts.length} in doubt
          </summary>
          <CrossCheckNotes note={song.crosscheck} />
        </details>
      )}
      {draft && (
        <div className="card flat stack-sm draft">
          <strong>
            Draft · {draft.key}
            {draft.tempo ? ` · ${draft.tempo} bpm` : ''} · confidence {draft.confidence}
          </strong>
          <ChordSheet
            dense
            song={{ ...song, key: draft.key, tempo: draft.tempo, feel: draft.feel ?? '', sections: draft.sections.map((s, i) => ({ id: `d${i}`, label: s.label, bars: s.bars, repeat: null, lyrics: '', note: s.note ?? '' })), form: draft.form, tips: draft.tips, notes: '' }}
            o={{ mode: 'numbers', key: draft.key, font: 13, columns: 1, lyrics: false, overLyrics: 'none' }}
          />
          <div className="row">
            <button className="btn ghost grow" onClick={() => setDraft(null)}>
              Discard
            </button>
            <button
              className="btn primary grow"
              onClick={() => {
                applyChart(song.id, draft)
                setDraft(null)
                setDirty(false)
                toast('Chart added. Check it against the record.')
              }}
            >
              Use this chart
            </button>
          </div>
        </div>
      )}
      <div className="row" style={{ flexWrap: 'wrap', gap: 4 }}>
        {['[Intro] | 1 | % | 4 | 5 |', '[Verse] ', '[Pre] ', '[Chorus] ', '[Bridge] ', '[Solo] ', '[Tag] ', '[Outro] '].map((s) => (
          <button key={s} className="chip" onClick={() => insert((text.endsWith('\n') || !text ? '' : '\n') + s + (s.endsWith(' ') ? '' : '\n'))}>
            {s.split(']')[0]}]
          </button>
        ))}
        {PALETTE.map((p) => (
          <button key={p} className="chip" onClick={() => insert(`[${p}]`)}>
            {p}
          </button>
        ))}
      </div>
      <textarea ref={ta} className="input mono sheet-editor" value={text} onChange={(e) => change(e.target.value)} spellCheck={false} aria-label="Song sheet" />
      <p className="small muted">
        {dirty ? 'Saving…' : 'Saved.'} One section per [Heading], its bars after it (<code>| 1 | % | 4 | 5 :||</code>), lyrics underneath with chords in brackets (<code>[4]cloudy day</code>), <code>(note: …)</code> for a note, <code>[Chorus x2]</code> for repeats.
      </p>
    </div>
  )
}

/* ---------------- more ---------------- */

function MorePanel({ song }: { song: Song }) {
  return (
    <div className="stack-sm">
      <label className="check-row">
        <input type="checkbox" checked={song.learned} onChange={(e) => patchSong(song.id, { learned: e.target.checked })} />
        <span>Learned</span>
      </label>
      {song.tips.length > 0 && (
        <div>
          <span className="label">Coach's tips</span>
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
            {song.tips.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>
      )}
      <label className="field">
        <span className="label">Notes</span>
        <input className="input" value={song.notes} onChange={(e) => patchSong(song.id, { notes: e.target.value })} placeholder="Ends on the cut; watch the drummer for the stop" />
      </label>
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
  )
}
