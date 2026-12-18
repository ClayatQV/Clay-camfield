import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { SongViewer } from '../../components/SongViewer'
import { formatClock } from '../../lib/dates'
import { keepAwake, primeAudio } from '../../lib/feedback'
import { useTargetChime } from '../../lib/useChime'
import { LabKeys } from '../../components/LabKeys'
import { labFileUrl } from '../../lib/lab'
import { useLabHeight, useLabTimer } from '../../lib/labTimer'
import { href, navigate } from '../../lib/router'
import { lastDetail, suggestedTempo } from '../../lib/sessionScale'
import { tempoTarget } from '../../ai/review'
import { VampPlayer } from '../../components/VampPlayer'
import { vampFor } from '../../lib/vamp'
import { effectiveTheme } from '../../lib/theme'
import { findPart, parseRef, refHref, refLabel, splitSong } from '../../plan/plans'
import { elapsedOf, pauseAll, resetPartClock, setPartTempo, startPart, toggleDone } from '../../store/actions'
import { useData } from '../../store/store'
import { useRoutine } from './useRoutine'

/**
 * One part of a routine on its own page: the instruction, the timer, and the
 * tool for doing it (the Lab for a preset, the song viewer for a song, a link
 * for a lesson or a chart). "Done · move on" takes you to the next part.
 */
export function ExercisePage({ partId, query }: { partId: string; query: URLSearchParams }) {
  const all = useData()
  const found = findPart(all, partId)
  const { data, today, parts, draft, running, now } = useRoutine(found?.item.id ?? null)
  const idx = parts.findIndex((p) => p.id === partId)
  const part = idx >= 0 ? parts[idx] : undefined
  const next = idx >= 0 && idx < parts.length - 1 ? parts[idx + 1] : null
  const routineId = found?.item.id ?? null
  const autoStart = query.get('go') === '1'
  const started = useRef(false)

  // Arriving via "Start" starts the clock; otherwise the player presses play.
  useEffect(() => {
    if (!part || !autoStart || started.current) return
    started.current = true
    if (running !== part.id && !draft?.done[part.id]) {
      primeAudio()
      startPart(today, part.id, routineId)
    }
    navigate(`/practice/exercise/${part.id}`, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part?.id])

  useEffect(() => {
    keepAwake(!!running)
    return () => keepAwake(false)
  }, [running])

  const seconds = part ? elapsedOf(draft, part.id, now) : 0
  const target = part ? part.minutes * 60 : 0
  useTargetChime(seconds, target, !!part && running === part.id, data.settings.chime)

  if (!part || !found) {
    return (
      <div className="screen">
        <div className="card empty">
          <h2>No such part</h2>
          <a className="btn primary" href={href('/practice')}>
            Back to Today
          </a>
        </div>
      </div>
    )
  }

  const isRunning = running === part.id
  const done = !!draft?.done[part.id]
  const last = lastDetail(data.sessions, part.title)
  const suggest = tempoTarget(data, part.title) ?? suggestedTempo(data.sessions, part.title)
  const tempo = draft?.tempo?.[part.id] ?? null
  const pct = target ? Math.min(100, (seconds / target) * 100) : 0
  const ref = parseRef(part.ref)
  const routineHref = `/practice/routine/${found.item.id}`

  const moveOn = () => {
    if (!done) toggleDone(today, part.id, routineId)
    else if (isRunning) pauseAll(today)
    if (next) navigate(`/practice/exercise/${next.id}?go=1`)
    else navigate(`${routineHref}?finish=1`)
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="screen exercise">
      <a className="back-link" href={href(routineHref)}>
        <Icon name="back" size={20} /> {found.item.title}
      </a>
      <div className="screen-head">
        <span className="eyebrow">
          {idx + 1} of {parts.length} · {found.week.title}
        </span>
        <h1>{part.title}</h1>
        {part.sub && <p className="muted">{part.sub}</p>}
        {(last || suggest) && (
          <p className="small muted">
            {last ? `Last time: ${last.minutes} min${last.tempo ? ` · ${last.tempo} bpm` : ''}` : ''}
            {suggest ? `${last ? ' · ' : ''}Try ${suggest} bpm today` : ''}
          </p>
        )}
      </div>

      <section className="card exercise-timer">
        <div className="part-controls">
          <button
            className={`btn timer${isRunning ? ' amber' : ''}`}
            onClick={() => {
              primeAudio()
              if (isRunning) pauseAll(today)
              else startPart(today, part.id, routineId)
            }}
            aria-pressed={isRunning}
            aria-label={isRunning ? 'Pause timer' : 'Start timer'}
          >
            <Icon name={isRunning ? 'pause' : 'play'} size={22} />
            <span className="mono">{formatClock(seconds)}</span>
            <span className="small muted" style={{ marginLeft: 'auto' }}>
              / {part.minutes}:00
            </span>
            <span className="timer-bar" aria-hidden>
              <span style={{ width: `${pct}%`, background: seconds >= target ? 'var(--accent)' : undefined }} />
            </span>
          </button>
          <button className={`btn done-btn${done ? ' on' : ''}`} onClick={() => toggleDone(today, part.id, routineId)} aria-pressed={done}>
            <Icon name="check" size={20} />
            {done ? 'Done' : 'Done?'}
          </button>
        </div>
        <div className="row-between small">
          <label className="row" style={{ gap: 6, alignItems: 'center' }}>
            <span className="muted">Tempo</span>
            <input
              className="input mono"
              style={{ width: 90, textAlign: 'center' }}
              type="number"
              inputMode="numeric"
              min={30}
              max={240}
              placeholder="bpm"
              value={tempo ?? ''}
              onChange={(e) => setPartTempo(today, part.id, e.target.value ? Number(e.target.value) : null)}
            />
            <span className="muted">bpm {ref?.kind === 'lab' ? '· fills in from the Lab click' : ''}</span>
          </label>
          {seconds > 0 && !isRunning && (
            <button className="linklike small" onClick={() => resetPartClock(today, part.id)}>
              Reset timer
            </button>
          )}
        </div>
      </section>

      {ref?.kind !== 'song' &&
        (() => {
          const bars = vampFor(part.vamp, part.title, part.sub ?? '')
          return bars.length ? <VampPlayer key={part.id} initial={bars} bpm={part.vampBpm ?? 80} label={`Loop it · ${bars.map((b) => b.chord.symbol).join(' ')}`} /> : null
        })()}

      {ref?.kind === 'lab' && <LabTool query={ref.id} label={part.title} onBpm={(b) => setPartTempo(today, part.id, b)} />}
      {ref?.kind === 'song' && <SongTool id={ref.id} />}
      {ref && ref.kind !== 'lab' && ref.kind !== 'song' && (
        <a className="btn block" href={href(refHref(part.ref, found.item.id)!)}>
          <Icon name={ref.kind === 'lesson' ? 'lessons' : ref.kind === 'gig' ? 'gig' : ref.kind === 'concept' ? 'plan' : 'play'} size={18} /> {openLabel(ref.kind)} · {refLabel(part.ref, data).split(' · ').slice(1).join(' · ')}
        </a>
      )}

      <div className="row guided-nav">
        <a className="btn" href={href(routineHref)}>
          Routine
        </a>
        <button className="btn primary grow big" onClick={moveOn}>
          <Icon name="check" /> {next ? `Done · move on to ${next.title}` : 'Done · finish session'}
        </button>
      </div>
    </div>
  )
}

const openLabel = (kind: string) => (kind === 'lesson' ? 'Open the lesson video' : kind === 'gig' ? 'Open the chart' : kind === 'concept' ? 'Open the concept page' : kind === 'ear' ? 'Open the learn-by-ear page' : 'Open')

/** The Lab, full width, with its click tempo reported back to the session. */
function LabTool({ query, label, onBpm }: { query: string; label: string; onBpm: (bpm: number) => void }) {
  const theme = effectiveTheme(useData().settings.theme)
  const frameRef = useRef<HTMLIFrameElement>(null)
  useLabTimer(frameRef, (bpm) => onBpm(bpm))
  useLabHeight(frameRef)
  const src = labFileUrl(new URLSearchParams(query), { theme, embed: '1' })
  return (
    <section className="card exercise-tool">
      <span className="label">{label}</span>
      <LabKeys query={new URLSearchParams(query)} frameRef={frameRef} />
      <iframe ref={frameRef} key={src} className="exercise-lab" src={src} title={`Fretboard Lab: ${label}`} scrolling="no" />
    </section>
  )
}

/** A song part: the in-app viewer (video search, looper). */
function SongTool({ id }: { id: string }) {
  const [current, setCurrent] = useState(() => splitSong(id))
  if (!current.title) return null
  return (
    <section className="card exercise-tool">
      <h3 style={{ margin: '4px 0 0' }}>
        {current.title} <span className="muted small">{current.artist}</span>
      </h3>
      <SongViewer key={`${current.title}|${current.artist}`} title={current.title} artist={current.artist} onNewSong={(s) => setCurrent(s)} />
    </section>
  )
}

