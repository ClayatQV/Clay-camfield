import { useEffect, useState } from 'react'
import type { PartId } from '../../content/types'
import { Icon } from '../../components/Icon'
import { ShareCard } from '../../components/ShareCard'
import { formatClock, formatShort } from '../../lib/dates'
import { useTargetChime } from '../../lib/useChime'
import { href, navigate } from '../../lib/router'
import { lastDetail } from '../../lib/sessionScale'
import { setParts } from '../../plan/edit'
import { scaleRoutine, type Part } from '../../plan/plans'
import { draftHasContent, elapsedOf, finishSession, pauseAll, setNote, toggleDone, totalElapsed } from '../../store/actions'
import type { Draft } from '../../store/store'
import { useRoutine } from './useRoutine'

/**
 * A routine item as today's session: its parts as a list (or one at a time),
 * each opening its own exercise page with the timer and the tool. Leaving
 * half-way loses nothing: the parts done count, and it resumes where it was.
 */
export function RoutinePage({ itemId, query }: { itemId: string; query: URLSearchParams }) {
  const { data, today, hit, item, parts, draft, otherDraft, running, now, stats, doneCount, targetTotal } = useRoutine(itemId)
  const [finishing, setFinishing] = useState(query.get('finish') === '1')
  const [editingLength, setEditingLength] = useState(false)
  const todaysSessions = stats.byDay.get(today) ?? []

  useEffect(() => {
    if (query.get('finish') === '1') navigate(`/practice/routine/${itemId}`, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const runningPart = running ? parts.find((p) => p.id === running) : undefined
  useTargetChime(runningPart ? elapsedOf(draft, runningPart.id, now) : 0, runningPart ? runningPart.minutes * 60 : 0, !!runningPart, data.settings.chime)

  const guided = data.settings.guided
  const firstOpen = Math.max(0, parts.findIndex((p) => !draft?.done[p.id]))
  const [step, setStep] = useState(firstOpen)

  if (!hit || !item) {
    return (
      <div className="screen">
        <a className="back-link" href={href('/practice')}>
          <Icon name="back" size={20} /> Practice
        </a>
        <div className="card empty">
          <h2>No such routine</h2>
          <p className="small">It may have been removed from the plan.</p>
          <a className="btn primary" href={href('/practice')}>
            Back to Today
          </a>
        </div>
      </div>
    )
  }

  const total = totalElapsed(draft, now)
  const live = draft && draft.date === today ? draft : null

  return (
    <div className="screen">
      <a className="back-link" href={href('/practice')}>
        <Icon name="back" size={20} /> Today
      </a>
      <header className="screen-head">
        <span className="eyebrow">
          {hit.plan.title} · {hit.week.title}
        </span>
        <h1>{item.title}</h1>
        {item.sub && <p className="muted small">{item.sub}</p>}
      </header>

      {otherDraft && (
        <div className="card flat small">
          You have {Math.round(totalElapsed(otherDraft, now) / 60)} min on another routine {otherDraft.date === today ? 'today' : `from ${formatShort(otherDraft.date)}`}. Starting here logs it as a session; nothing is lost.
        </div>
      )}

      {todaysSessions.length > 0 && !live && <ShareCard sessions={todaysSessions} streak={stats.current} today={today} />}

      <div className="row-between practice-bar">
        <div className="row" style={{ alignItems: 'center', gap: 8 }}>
          <strong>Session · {targetTotal} min</strong>
          <button className="btn sm" onClick={() => setEditingLength((e) => !e)} aria-expanded={editingLength}>
            Edit
          </button>
          <a className="btn sm ghost" href={href(`/plan/week/${hit.week.id}?p=${hit.plan.id}&item=${item.id}`)}>
            Parts
          </a>
        </div>
        <div className="mono small muted" aria-label="Total time">
          {formatClock(total)} / {targetTotal}:00
        </div>
      </div>
      {editingLength && (
        <LengthEditor
          current={targetTotal}
          onPick={(m) => {
            setParts(hit.plan.id, hit.week.id, item.id, scaleRoutine(parts, m))
            setEditingLength(false)
          }}
          onDone={() => setEditingLength(false)}
        />
      )}

      {parts.length === 0 && (
        <div className="card empty">
          <p>This routine has no parts yet.</p>
          <a className="btn primary" href={href(`/plan/week/${hit.week.id}?p=${hit.plan.id}&item=${item.id}`)}>
            Add parts
          </a>
        </div>
      )}

      {guided && parts.length > 0 ? (
        <div className="stack guided">
          <ol className="stepper" aria-label="Session parts">
            {parts.map((p, k) => (
              <li key={p.id}>
                <button className={`step${k === step ? ' current' : ''}${draft?.done[p.id] ? ' done' : ''}${running === p.id ? ' running' : ''}`} onClick={() => setStep(k)} aria-current={k === step ? 'step' : undefined}>
                  <span className="step-n">{draft?.done[p.id] ? <Icon name="check" size={14} /> : k + 1}</span>
                  <span className="step-t">{p.title}</span>
                  <span className="step-m small muted">{p.minutes} min</span>
                </button>
              </li>
            ))}
          </ol>
          {parts[step] && <PartCard index={step + 1} part={parts[step]} draft={draft} now={now} sessions={data.sessions} onToggleDone={() => toggleDone(today, parts[step].id, item.id)} />}
        </div>
      ) : (
        <div className="stack parts-grid">
          {parts.map((p, i) => (
            <PartCard key={p.id} index={i + 1} part={p} draft={draft} now={now} sessions={data.sessions} onToggleDone={() => toggleDone(today, p.id, item.id)} />
          ))}
        </div>
      )}

      {!finishing && parts.length > 0 && (
        <button
          className="btn primary big block"
          onClick={() => {
            if (running) pauseAll(today)
            setFinishing(true)
          }}
          disabled={!draftHasContent(draft)}
        >
          <Icon name="check" /> Finish session{doneCount ? ` · ${doneCount}/${parts.length}` : ''}
        </button>
      )}
      {!finishing && !draftHasContent(draft) && todaysSessions.length === 0 && parts.length > 0 && (
        <p className="small muted" style={{ textAlign: 'center', marginTop: -6 }}>
          Start a part to begin. Stop any time; what you did counts.
        </p>
      )}

      {finishing && draft && (
        <FinishCard
          key={draft.date}
          parts={parts}
          draft={draft}
          now={now}
          sessions={data.sessions}
          dateLabel={draft.date === today ? 'today' : formatShort(draft.date)}
          onNote={(n) => setNote(today, n)}
          onCancel={() => setFinishing(false)}
          onLog={(rows, note) => {
            const done = Object.fromEntries(rows.map((r) => [r.part, r.done])) as Record<PartId, boolean>
            const details = rows.filter((r) => r.done || r.minutes > 0).map((r) => ({ part: r.part, label: r.label, minutes: r.minutes, tempo: r.tempo }))
            finishSession({
              minutes: Math.max(1, details.reduce((s, r) => s + r.minutes, 0)),
              note,
              parts: done,
              partLabels: details.map((r) => r.label),
              partDetails: details,
              routineId: item.id,
              routine: item.title,
            })
            setFinishing(false)
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
        />
      )}

      {todaysSessions.length > 0 && live && <ShareCard sessions={todaysSessions} streak={stats.current} today={today} compact />}
    </div>
  )
}

/** Pick a session length; the parts keep their shares (written into the routine, so it is yours). */
function LengthEditor({ current, onPick, onDone }: { current: number; onPick: (m: number) => void; onDone: () => void }) {
  const [val, setVal] = useState(String(current))
  return (
    <div className="card flat length-editor">
      <div className="seg full" role="group" aria-label="Session length">
        {[15, 30, 45, 60, 90].map((m) => (
          <button key={m} aria-pressed={current === m} onClick={() => onPick(m)}>
            {m}
          </button>
        ))}
      </div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          const n = Math.round(Number(val))
          if (n >= 5 && n <= 720) onPick(n)
        }}
      >
        <input className="input mono" style={{ width: 110, textAlign: 'center' }} type="number" inputMode="numeric" min={5} max={720} value={val} onChange={(e) => setVal(e.target.value)} aria-label="Minutes" />
        <button className="btn primary" type="submit">
          Set
        </button>
        <button type="button" className="btn ghost" onClick={onDone}>
          Keep {current}
        </button>
      </form>
      <p className="small muted">The parts keep their shares. To change one part, tap Parts.</p>
    </div>
  )
}

function PartCard({ index, part, draft, now, sessions, onToggleDone }: { index: number; part: Part; draft: Draft | null; now: number; sessions: Parameters<typeof lastDetail>[0]; onToggleDone: () => void }) {
  const seconds = elapsedOf(draft, part.id, now)
  const running = draft?.running === part.id
  const done = !!draft?.done[part.id]
  const last = lastDetail(sessions, part.title)
  const tempo = draft?.tempo?.[part.id]
  return (
    <section className={`card part${done ? ' done' : ''}${running ? ' running' : ''}`} aria-label={part.title}>
      <div className="row-between">
        <span className="eyebrow">{index}</span>
        <span className="small muted">{part.minutes} min</span>
      </div>
      <h3>{part.title}</h3>
      <p className="small muted">
        {running ? `Running · ${formatClock(seconds)}` : seconds > 0 ? `${formatClock(seconds)} on the clock` : last ? `Last time: ${last.minutes} min${last.tempo ? ` · ${last.tempo} bpm` : ''}` : (part.sub ?? '')}
        {tempo ? ` · ${tempo} bpm` : ''}
      </p>
      <div className="part-controls">
        <a className={`btn ${done ? '' : 'primary'} start-btn`} href={href(`/practice/exercise/${part.id}${done || seconds > 0 ? '' : '?go=1'}`)}>
          <Icon name={done ? 'check' : running ? 'pause' : 'play'} size={18} /> {done ? 'Open' : running ? 'Continue' : seconds > 0 ? 'Continue' : 'Start'}
        </a>
        <button className={`btn done-btn${done ? ' on' : ''}`} onClick={onToggleDone} aria-pressed={done}>
          <Icon name="check" size={20} />
          {done ? 'Done' : 'Done?'}
        </button>
      </div>
    </section>
  )
}

type Row = { part: PartId; label: string; done: boolean; minutes: number; tempo: number | null }

/** The log writes itself: per part, the minutes on the clock, the tempo reached. All editable. */
function FinishCard(props: { parts: Part[]; draft: Draft; now: number; sessions: Parameters<typeof lastDetail>[0]; dateLabel: string; onNote: (n: string) => void; onCancel: () => void; onLog: (rows: Row[], note: string) => void }) {
  const [rows, setRows] = useState<Row[]>(() =>
    props.parts.map((p) => {
      const secs = elapsedOf(props.draft, p.id, props.now)
      const done = !!props.draft.done[p.id]
      const fromClock = Math.round(secs / 60)
      const last = lastDetail(props.sessions, p.title)
      return { part: p.id, label: p.title, done, minutes: fromClock || (done ? p.minutes : 0), tempo: props.draft.tempo?.[p.id] ?? (done ? (last?.tempo ?? null) : null) }
    }),
  )
  const [note, setNoteLocal] = useState(props.draft.note)
  const total = rows.reduce((s, r) => s + (r.done || r.minutes > 0 ? r.minutes : 0), 0)
  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...patch } : r)))

  return (
    <section className="card" style={{ borderColor: 'var(--accent)' }} aria-label="Finish session">
      <h2>Log {props.dateLabel === 'today' ? "today's" : `${props.dateLabel}'s`} session</h2>
      <p className="small muted">Filled in from your timers and the Lab click. Fix anything that's off.</p>
      <div className="log-rows">
        {rows.map((r, i) => (
          <div key={r.part} className={`log-row${r.done ? ' done' : ''}`}>
            <label className="check-row" style={{ flex: 1, minWidth: 0 }}>
              <input type="checkbox" checked={r.done} onChange={() => set(i, { done: !r.done, minutes: !r.done && r.minutes === 0 ? props.parts[i].minutes : r.minutes })} />
              <span style={{ minWidth: 0 }}>
                <strong>{r.label}</strong>
              </span>
            </label>
            <label className="row" style={{ gap: 4, alignItems: 'center' }}>
              <input className="input mono" style={{ width: 64, textAlign: 'center' }} type="number" inputMode="numeric" min={0} value={r.minutes} onChange={(e) => set(i, { minutes: Math.max(0, Math.round(Number(e.target.value) || 0)) })} aria-label={`${r.label} minutes`} />
              <span className="small muted">min</span>
            </label>
            <label className="row" style={{ gap: 4, alignItems: 'center' }}>
              <input className="input mono" style={{ width: 70, textAlign: 'center' }} type="number" inputMode="numeric" min={30} max={240} placeholder="—" value={r.tempo ?? ''} onChange={(e) => set(i, { tempo: e.target.value ? Math.round(Number(e.target.value)) : null })} aria-label={`${r.label} tempo`} />
              <span className="small muted">bpm</span>
            </label>
          </div>
        ))}
      </div>
      <div className="row-between">
        <span className="label">Total</span>
        <strong className="mono">{total} min</strong>
      </div>

      <div className="field">
        <label htmlFor="note">One-line note (optional)</label>
        <input
          id="note"
          className="input"
          placeholder="e.g. bar 7 run clean at 70%"
          maxLength={160}
          value={note}
          onChange={(e) => {
            setNoteLocal(e.target.value)
            props.onNote(e.target.value)
          }}
          enterKeyHint="done"
        />
      </div>

      <div className="row">
        <button className="btn grow" onClick={props.onCancel}>
          Back
        </button>
        <button className="btn primary grow big" onClick={() => props.onLog(rows, note)} disabled={total < 1}>
          <Icon name="check" /> Log session
        </button>
      </div>
    </section>
  )
}
