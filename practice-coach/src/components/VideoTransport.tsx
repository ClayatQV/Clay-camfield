import { useEffect, useRef, useState, type RefObject } from 'react'
import { fmtTime } from '../lib/lessons'
import { Icon } from './Icon'

type Yt = { playerRef: RefObject<YT.Player | null>; playing: boolean; duration: number }
type Loop = { time: number; a: number | null; b: number | null; loopOn: boolean }

/**
 * The app's own transport under a video: play/pause, ±5 s, a scrubber with the
 * loop drawn on it, and the time. YouTube's own bar is switched off (it sat
 * over the tabs at the bottom of transcription videos), so this is how you
 * move through the video. `children` go on the same row (speed, Big…).
 */
export function VideoTransport({ yt, ready, loop, children }: { yt: Yt; ready: boolean; loop: Loop; children?: React.ReactNode }) {
  const [drag, setDrag] = useState<number | null>(null)
  const dur = yt.duration || 0
  const t = drag ?? loop.time
  const call = (fn: (p: YT.Player) => void) => {
    const p = yt.playerRef.current
    if (!p || !ready) return
    try {
      fn(p)
    } catch {
      /* ignore */
    }
  }
  const seekBy = (d: number) => call((p) => p.seekTo(Math.max(0, Math.min(dur || Number.MAX_SAFE_INTEGER, p.getCurrentTime() + d)), true))
  const commit = () => {
    if (drag === null) return
    const v = drag
    setDrag(null)
    call((p) => p.seekTo(v, true))
  }
  const pct = (v: number) => (dur ? `${Math.min(100, Math.max(0, (v / dur) * 100))}%` : '0%')
  return (
    <div className="transport">
      <div className="scrub">
        {loop.a !== null && loop.b !== null && loop.b > loop.a && <span className={`scrub-loop${loop.loopOn ? ' on' : ''}`} style={{ left: pct(loop.a), width: pct(loop.b - loop.a) }} aria-hidden />}
        <input
          type="range"
          className="scrub-range"
          min={0}
          max={dur || 1}
          step={0.1}
          value={Math.min(t, dur || 1)}
          disabled={!ready || !dur}
          aria-label="Position in the video"
          onChange={(e) => setDrag(Number(e.target.value))}
          onPointerUp={commit}
          onTouchEnd={commit}
          onKeyUp={commit}
          onBlur={commit}
        />
      </div>
      <div className="transport-row">
        <button className="btn primary transport-play" disabled={!ready} onClick={() => call((p) => (yt.playing ? p.pauseVideo() : p.playVideo()))}>
          <Icon name={yt.playing ? 'pause' : 'play'} size={20} /> {yt.playing ? 'Pause' : 'Play'}
        </button>
        <button className="btn icon" disabled={!ready} aria-label="Back 5 seconds" onClick={() => seekBy(-5)}>
          −5s
        </button>
        <button className="btn icon" disabled={!ready} aria-label="Forward 5 seconds" onClick={() => seekBy(5)}>
          +5s
        </button>
        <span className="mono transport-time" aria-label="Current time">
          {fmtTime(t)}
          {dur ? <span className="muted"> / {fmtTime(dur)}</span> : null}
        </span>
        {children}
      </div>
    </div>
  )
}

/**
 * Big mode: the video fills the screen inside the app (the page's own frame,
 * not the browser's full screen), with the transport kept under it. Esc
 * closes it; the page behind stops scrolling while it is open.
 */
export function useBigMode(onKey?: (e: KeyboardEvent) => void) {
  const [big, setBig] = useState(false)
  const keyRef = useRef(onKey)
  keyRef.current = onKey
  useEffect(() => {
    if (!big) return
    document.body.classList.add('no-scroll')
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBig(false)
        return
      }
      keyRef.current?.(e)
    }
    window.addEventListener('keydown', handler)
    return () => {
      document.body.classList.remove('no-scroll')
      window.removeEventListener('keydown', handler)
    }
  }, [big])
  return [big, setBig] as const
}

export function BigButton({ big, onToggle }: { big: boolean; onToggle: () => void }) {
  return (
    <button className={`btn sm${big ? '' : ' ghost'}`} onClick={onToggle} aria-pressed={big} title={big ? 'Back to the page (Esc)' : 'Fill the screen, with the controls kept'}>
      <Icon name={big ? 'shrink' : 'expand'} size={16} /> {big ? 'Close' : 'Big'}
    </button>
  )
}

/** Keys that work while a video is big: space plays/pauses, ← → move 5 s. */
export function bigKeys(playerRef: RefObject<YT.Player | null>, playing: boolean) {
  return (e: KeyboardEvent) => {
    const el = e.target as HTMLElement | null
    if (el && /^(input|textarea|select)$/i.test(el.tagName)) return
    const p = playerRef.current
    if (!p) return
    try {
      if (e.key === ' ') {
        e.preventDefault()
        if (playing) p.pauseVideo()
        else p.playVideo()
      } else if (e.key === 'ArrowLeft') p.seekTo(Math.max(0, p.getCurrentTime() - 5), true)
      else if (e.key === 'ArrowRight') p.seekTo(p.getCurrentTime() + 5, true)
    } catch {
      /* ignore */
    }
  }
}
