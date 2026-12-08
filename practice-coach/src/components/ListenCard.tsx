import { useEffect, useRef, useState } from 'react'
import { listen, STAGE_TEXT, type Listened, type Progress } from '../audio/analyze'
import { canCaptureTab, recordTab, type TabRecorder } from '../audio/capture'
import { applyHeardChart } from '../gig/actions'
import type { GigSong } from '../store/store'
import { ChordSheet } from './ChordSheet'
import { toast } from './Toast'

/** Results survive switching side panels. */
const cache = new Map<string, { heard: Listened; source: 'file' | 'tab' }>()

type State = { kind: 'idle' } | { kind: 'recording'; since: number } | { kind: 'working'; progress: Progress } | { kind: 'done'; heard: Listened; source: 'file' | 'tab' }

/**
 * "Chart from the recording": the app listens to the record (a file, or this
 * tab while the in-app video plays), names the chords bar by bar, finds the
 * key and tempo, and offers the chart. Everything runs in the browser.
 */
export function ListenCard({ song, compact = false }: { song: GigSong; compact?: boolean }) {
  const [state, setState] = useState<State>(() => {
    const c = cache.get(song.id)
    return c ? { kind: 'done', ...c } : { kind: 'idle' }
  })
  const [, tick] = useState(0)
  const rec = useRef<TabRecorder | null>(null)
  const file = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (state.kind !== 'recording') return
    const t = setInterval(() => tick((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [state.kind])
  // Stop sharing if the player leaves the page mid-recording.
  useEffect(() => () => void rec.current?.stop(), [])

  async function run(audio: Blob, source: 'file' | 'tab') {
    setState({ kind: 'working', progress: { stage: 'decode', p: 0 } })
    try {
      const heard = await listen(audio, (progress) => setState({ kind: 'working', progress }))
      if (!heard.chart.bars.length) throw new Error('No chords were heard. Is that the right recording, and was the sound on?')
      cache.set(song.id, { heard, source })
      setState({ kind: 'done', heard, source })
    } catch (e) {
      toast(`Couldn't chart it: ${e instanceof Error ? e.message : 'unknown error'}`, 6000)
      setState({ kind: 'idle' })
    }
  }
  async function startTab() {
    try {
      rec.current = await recordTab()
      setState({ kind: 'recording', since: Date.now() })
      // If the player stops sharing from the browser's own bar, finish from there.
      rec.current.stream.getAudioTracks()[0].onended = () => void stopTab()
    } catch (e) {
      const msg = e instanceof Error ? e.message : ''
      if (!/abort|denied|cancel/i.test(msg)) toast(msg || 'Could not start listening', 6000)
    }
  }
  async function stopTab() {
    const r = rec.current
    if (!r) return
    rec.current = null
    const blob = await r.stop()
    void run(blob, 'tab')
  }

  if (state.kind === 'recording') {
    const s = Math.round((Date.now() - state.since) / 1000)
    return (
      <div className="card flat stack-sm listen">
        <strong>
          Listening… {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}
        </strong>
        <p className="small muted">Play the record from the top. When it ends, press Stop and the chart is written from what was heard.</p>
        <button className="btn primary" onClick={() => void stopTab()}>
          Stop and write the chart
        </button>
      </div>
    )
  }
  if (state.kind === 'working') {
    const { stage, p } = state.progress
    return (
      <div className="card flat stack-sm listen" aria-live="polite">
        <strong>{STAGE_TEXT[stage]}…</strong>
        <div className="meter" aria-label="Progress">
          <span style={{ width: `${Math.round(Math.max(0.03, p) * 100)}%` }} />
        </div>
        <p className="small muted">All of this runs on your device; nothing is uploaded. A full song takes about half a minute.</p>
      </div>
    )
  }
  if (state.kind === 'done') {
    const { chart, raw } = state.heard
    const pct = Math.round(chart.confidence * 100)
    const beatsOk = raw.beatConfidence >= 1.5 // essentia's scale runs to 5.3; under 1.5 is shaky
    const preview: GigSong = { ...song, key: chart.key, tempo: chart.tempo, feel: chart.meter === 3 ? '3/4' : '', sections: chart.sections.map((s, i) => ({ id: `h${i}`, label: s.label, bars: s.bars, repeat: null, lyrics: '', note: '' })), form: chart.form, tips: [], notes: '' }
    return (
      <div className="card flat stack-sm listen draft">
        <strong>
          Heard · {chart.key} · {chart.tempo} bpm{chart.meter === 3 ? ' · 3/4' : ''} · {chart.bars.length} bars
        </strong>
        <p className="small muted">
          Chords matched {pct}% of each bar on average{beatsOk ? '' : '; the beat was hard to follow, so check the bar lines'}
          {raw.retracked ? `; the beat was re-tracked from ${Math.round(raw.retracked.from)} bpm because the chord changes fit ${chart.tempo} better` : ''}. Sections are numbered by what repeats; name them from the lyrics after.
        </p>
        <ChordSheet dense song={preview} o={{ mode: 'numbers', key: chart.key, font: 13, columns: 1, lyrics: false, overLyrics: 'none' }} />
        <div className="row">
          <button
            className="btn ghost grow"
            onClick={() => {
              cache.delete(song.id)
              setState({ kind: 'idle' })
            }}
          >
            Discard
          </button>
          <button
            className="btn primary grow"
            onClick={() => {
              applyHeardChart(song.id, chart, state.source, raw.beatConfidence, raw.seconds)
              cache.delete(song.id)
              setState({ kind: 'idle' })
              toast('Chart written from the recording.')
            }}
          >
            Use this chart
          </button>
        </div>
      </div>
    )
  }
  return (
    <div className={`card flat stack-sm listen${compact ? ' compact' : ''}`}>
      <strong>Chart from the recording</strong>
      {!compact && <p className="small muted">The app listens to the record and writes the chords bar by bar, with the key and tempo. Nothing leaves your device.</p>}
      <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
        {canCaptureTab() && (
          <button className="btn sm primary" onClick={() => void startTab()} title="Share this tab's sound, then play the record">
            Listen to the video here
          </button>
        )}
        <button className="btn sm" onClick={() => file.current?.click()}>
          Upload the recording
        </button>
        <input
          ref={file}
          type="file"
          accept="audio/*,video/mp4,video/webm"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void run(f, 'file')
          }}
        />
      </div>
      {canCaptureTab() && !compact && <p className="small muted">"Listen here" works in Chrome or Edge on a computer: pick this tab and tick "Also share tab audio", then play the record.</p>}
    </div>
  )
}
