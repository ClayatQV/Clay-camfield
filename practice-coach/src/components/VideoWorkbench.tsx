import { useState } from 'react'
import type { Moment } from '../content/types'
import { fmtTime } from '../lib/lessons'
import { ytErrorMessage, ytWatchUrl } from '../lib/youtube'
import { useData } from '../store/store'
import { Icon } from './Icon'
import { toast } from './Toast'
import { SPEEDS, useLoop } from './useLoop'
import { useYouTube } from './useYouTube'
import { BigButton, VideoTransport, bigKeys, useBigMode } from './VideoTransport'

/**
 * A video with the tools for learning from it inside the app: play/pause,
 * speed, "mark a section here", and per-section looping with the speed
 * ladder. Used by the song page and the learn-by-ear page. "Big" fills the
 * screen with the video and keeps these controls under it.
 */
export function VideoWorkbench({
  videoId,
  sections,
  onSections,
  heading,
  actions,
  markHelp,
}: {
  videoId: string
  sections: Moment[]
  onSections: (s: Moment[]) => void
  heading: string
  /** buttons shown next to the heading (change video, etc.) */
  actions?: React.ReactNode
  markHelp?: string
}) {
  const { settings } = useData()
  const yt = useYouTube(videoId)
  const ready = yt.status === 'ready'
  const loop = useLoop(yt.playerRef, ready, settings.ladderPasses, yt.ended)
  const [label, setLabel] = useState('')
  const [big, setBig] = useBigMode(bigKeys(yt.playerRef, yt.playing))
  const call = (fn: (p: YT.Player) => void) => {
    const p = yt.playerRef.current
    if (!p || !ready) return
    try {
      fn(p)
    } catch {
      /* ignore */
    }
  }
  const sorted = [...sections].sort((a, b) => a.a - b.a)

  // Mark the start of a section at the current time; it ends where the next one starts (or +20 s for now).
  const mark = () => {
    const t = Math.round(loop.now() * 10) / 10
    const name = label.trim() || `Section ${sorted.length + 1}`
    const next = sorted.filter((s) => Math.abs(s.a - t) > 0.5)
    next.push({ label: name, a: t, b: t + 20 })
    next.sort((a, b) => a.a - b.a)
    for (let i = 0; i < next.length - 1; i++) next[i] = { ...next[i], b: next[i + 1].a }
    onSections(next)
    setLabel('')
  }
  const setEnd = (i: number) => {
    const t = Math.round(loop.now() * 10) / 10
    if (t <= sorted[i].a + 0.3) {
      toast('The end has to be after the start')
      return
    }
    onSections(sorted.map((s, k) => (k === i ? { ...s, b: t } : s)))
  }

  return (
    <section className={`card video-work${big ? ' big' : ''}`}>
      <div className="row-between video-work-head">
        <h2>{heading}</h2>
        <div className="row" style={{ gap: 6 }}>
          {actions}
          <BigButton big={big} onToggle={() => setBig(!big)} />
        </div>
      </div>
      <div className="video-box">
        <div ref={yt.mountRef} className="video-mount" />
        {yt.status === 'loading' && <div className="video-overlay muted small">Loading video…</div>}
        {yt.status === 'error' && yt.error !== null && (
          <div className="video-overlay">
            <p>{ytErrorMessage(yt.error)}</p>
            <p className="small muted">This video can't be played inside the app. Pick another one.</p>
            <a className="btn sm ghost" href={ytWatchUrl(videoId, loop.a ?? undefined)} target="_blank" rel="noreferrer">
              Open on YouTube anyway
            </a>
          </div>
        )}
      </div>

      <VideoTransport yt={yt} ready={ready} loop={loop}>
        <div className="seg speed-seg" role="group" aria-label="Playback speed">
          {SPEEDS.map((sp) => (
            <button
              key={sp}
              aria-pressed={Math.abs(yt.rate - sp) < 0.01}
              disabled={!ready}
              onClick={() => {
                loop.stopLadder()
                call((p) => p.setPlaybackRate(sp))
              }}
            >
              {sp}×
            </button>
          ))}
        </div>
      </VideoTransport>

      <div className="field not-big">
        <span className="label">Mark the sections as they go by</span>
        <p className="small muted">{markHelp ?? 'Play it through once. Each time a new part starts (intro, verse, the lick you want…), name it and press Mark. Then loop one section at a time.'}</p>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            mark()
          }}
        >
          <input className="input grow" placeholder="Intro, bar 7 run, bridge…" value={label} onChange={(e) => setLabel(e.target.value)} />
          <button className="btn primary" type="submit" disabled={!ready}>
            Mark here · {fmtTime(loop.time)}
          </button>
        </form>
      </div>

      {sorted.length > 0 && (
        <ul className="moments">
          {sorted.map((s, i) => {
            const active = loop.loopOn && loop.a === s.a && loop.b === s.b
            return (
              <li key={`${s.a}`} className={`moment-row${active ? ' on' : ''}`}>
                <button className="btn sm primary" disabled={!ready} onClick={() => loop.playLoop(s.a, s.b)}>
                  <Icon name="loop" size={16} /> Loop
                </button>
                <span className="grow">
                  <strong>{s.label}</strong>{' '}
                  <span className="mono small muted">
                    {fmtTime(s.a)} – {fmtTime(s.b)}
                  </span>
                </span>
                <button className="btn sm ghost not-big" disabled={!ready} onClick={() => setEnd(i)} title="Set the end of this section to the current time">
                  End here
                </button>
                <button className="btn sm ghost not-big" aria-label="Remove section" onClick={() => onSections(sorted.filter((_, k) => k !== i))}>
                  <Icon name="close" size={14} />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {(loop.loopOn || big) && (
        <div className="row-between small loop-status">
          <span className="muted">
            {loop.loopOn ? `Looping ${fmtTime(loop.a ?? 0)} – ${fmtTime(loop.b ?? 0)}` : 'Space plays and pauses · ← → move 5 s · Esc closes'}
            {loop.ladder ? ` · ladder ${SPEEDS[loop.ladder.idx]}× pass ${loop.ladder.pass + 1}/${settings.ladderPasses}` : ''}
          </span>
          {loop.loopOn && (
            <span className="row" style={{ gap: 6 }}>
              {!loop.ladder && (
                <button className="btn sm" onClick={() => loop.startLadder() || toast('Set a section first')}>
                  Speed ladder
                </button>
              )}
              <button
                className="btn sm ghost"
                onClick={() => {
                  loop.setLoopOn(false)
                  loop.stopLadder()
                }}
              >
                Stop loop
              </button>
            </span>
          )}
        </div>
      )}
    </section>
  )
}

/** "https://youtu.be/ID", "watch?v=ID", shorts, or a bare 11-char id → the id. */
export function parseYouTube(input: string): string | null {
  const s = input.trim()
  if (/^[\w-]{11}$/.test(s)) return s
  try {
    const u = new URL(s)
    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1, 12) || null
    const v = u.searchParams.get('v')
    if (v && /^[\w-]{11}$/.test(v)) return v
    const m = u.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{11})/)
    return m ? m[1] : null
  } catch {
    return null
  }
}
