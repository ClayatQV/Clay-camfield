import { useEffect, useRef, useState } from 'react'
import type { CreatorMoment } from '../content/types'
import { fmtTime } from '../lib/lessons'
import { ytErrorMessage, ytWatchUrl } from '../lib/youtube'
import { toggleHiddenMoment } from '../store/actions'
import { Icon } from './Icon'
import { useLoop } from './useLoop'
import { useYouTube } from './useYouTube'
import { VideoTransport } from './VideoTransport'

const RATES = [0.5, 0.75, 1] as const

/**
 * Step 4, "On the record": moments from trusted creators' videos, found by the
 * moment finder from the creators' own titles, descriptions and chapter
 * timestamps. Each row credits the channel and quotes the creator; tapping one
 * plays that chapter here, looped, at the speed you pick. Nothing is claimed
 * about what is played beyond the creator's words. 👎 hides a moment locally.
 */
export function MomentsStep({ slug, moments, hidden }: { slug: string; moments: CreatorMoment[]; hidden: string[] }) {
  const hiddenSet = new Set(hidden)
  const shown = moments.filter((m) => !hiddenSet.has(m.id))
  const [showHidden, setShowHidden] = useState(false)
  const [current, setCurrent] = useState<CreatorMoment | null>(null)
  if (moments.length === 0) {
    return <p className="small muted">No creator moments have been found for this lesson yet. They come from trusted channels’ own chapter titles and descriptions, never from guessing what is played.</p>
  }
  const list = showHidden ? moments : shown
  return (
    <>
      <p className="small muted">From the creators’ own chapters and descriptions. Tap one to play that part here, looped; the words under each are the creator’s, not the app’s.</p>
      {current && <MomentPlayer moment={current} onClose={() => setCurrent(null)} />}
      <ul className="item-list compact moments" aria-label="Creator moments">
        {list.map((m) => {
          const isHidden = hiddenSet.has(m.id)
          return (
            <li key={m.id} className={`item-row moment${current?.id === m.id ? ' on' : ''}${isHidden ? ' folded' : ''}`}>
              <button className="grow item-main moment-main" onClick={() => setCurrent(m)} aria-pressed={current?.id === m.id} aria-label={`Play ${m.chapterTitle} from ${m.channel}`}>
                <strong>
                  From {m.channel}: {m.chapterTitle}
                </strong>
                <span className="small muted">
                  {m.videoTitle} · {fmtTime(m.start)}–{fmtTime(m.end)}
                </span>
                {m.claim !== m.chapterTitle && <span className="small claim">“{m.claim}”</span>}
                <span className="chips wrap small">
                  {m.tags.map((t) => (
                    <span key={t} className="tag">
                      {t}
                    </span>
                  ))}
                </span>
              </button>
              <button className="btn icon sm" aria-label={isHidden ? 'Show this moment again' : 'Hide this moment'} aria-pressed={isHidden} onClick={() => toggleHiddenMoment(slug, m.id)}>
                {isHidden ? '↩' : '👎'}
              </button>
            </li>
          )
        })}
      </ul>
      {hidden.length > 0 && (
        <button className="linklike small" onClick={() => setShowHidden(!showHidden)}>
          {showHidden ? 'Hide the hidden ones' : `${hidden.length} hidden · show`}
        </button>
      )}
    </>
  )
}

function MomentPlayer({ moment, onClose }: { moment: CreatorMoment; onClose: () => void }) {
  const yt = useYouTube(moment.youtubeId)
  const ready = yt.status === 'ready'
  const loop = useLoop(yt.playerRef, ready, 3, yt.ended)
  const [rate, setRate] = useState<(typeof RATES)[number]>(1)
  const started = useRef<string | null>(null)
  // when the player is ready for this moment, cue the chapter and loop it
  useEffect(() => {
    if (!ready || started.current === moment.id) return
    started.current = moment.id
    loop.playLoop(moment.start, moment.end)
    try {
      yt.playerRef.current?.setPlaybackRate(rate)
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, moment.id])
  const setSpeed = (r: (typeof RATES)[number]) => {
    setRate(r)
    try {
      yt.playerRef.current?.setPlaybackRate(r)
    } catch {
      /* ignore */
    }
  }
  return (
    <div className="card flat moment-player" aria-label={`${moment.channel}: ${moment.chapterTitle}`}>
      <div className="row-between">
        <span className="small">
          <strong>{moment.channel}</strong> · {moment.chapterTitle}
        </span>
        <button className="btn icon sm" aria-label="Close the video" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="video-box">
        <div ref={yt.mountRef} className="video-mount" />
      </div>
      {yt.status === 'error' && yt.error !== null && (
        <p className="small">
          {ytErrorMessage(yt.error)}{' '}
          <a href={ytWatchUrl(moment.youtubeId, moment.start)} target="_blank" rel="noreferrer">
            Watch on YouTube instead (leaves the app)
          </a>
        </p>
      )}
      <VideoTransport yt={yt} ready={ready} loop={loop}>
        <div className="seg" role="group" aria-label="Speed">
          {RATES.map((r) => (
            <button key={r} aria-pressed={rate === r} onClick={() => setSpeed(r)} disabled={!ready}>
              {r === 1 ? 'full' : `${r}×`}
            </button>
          ))}
        </div>
        <button className={`chip${loop.loopOn ? ' on' : ''}`} aria-pressed={loop.loopOn} disabled={!ready} onClick={() => (loop.loopOn ? loop.setLoopOn(false) : loop.playLoop(moment.start, moment.end))}>
          <Icon name="loop" size={12} /> loop {fmtTime(moment.start)}–{fmtTime(moment.end)}
        </button>
      </VideoTransport>
      <p className="small muted credit">
        Credit: {moment.channel}, “{moment.videoTitle}”.{' '}
        <a href={ytWatchUrl(moment.youtubeId, moment.start)} target="_blank" rel="noreferrer">
          Original on YouTube
        </a>
      </p>
    </div>
  )
}
