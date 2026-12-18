import { useMemo, useState } from 'react'
import { AssessmentCard } from '../components/AssessmentCard'
import { Icon } from '../components/Icon'
import { ModuleConcept } from '../components/ModuleConcept'
import { PracticeTabs } from '../components/PracticeTabs'
import { toast } from '../components/Toast'
import { WeekStrip } from '../components/WeekStrip'
import { matchAnything } from '../lib/anything'
import { formatLong, type DayKey } from '../lib/dates'
import { useStats, useToday } from '../lib/hooks'
import { href, navigate } from '../lib/router'
import { dayLines, dayMinutes } from '../lib/time'
import { addItem, itemFromKey } from '../plan/edit'
import { activePlanOf, currentWeek, itemKeys, type Plan, type Week } from '../plan/plans'
import { ItemRows } from './plan/ItemRows'
import { setTimeAdjust } from '../store/actions'
import { useData, type AppData } from '../store/store'

/**
 * Today (Dec 15 redesign): what the app counted, a box to practise anything,
 * this week's items with the minutes on each, and what else you opened today.
 * No start button anywhere: open a thing and the time counts.
 */
export function Today({ query }: { query: URLSearchParams }) {
  const data = useData()
  const today = useToday()
  const stats = useStats(data, today)
  const plan = activePlanOf(data)
  const week = currentWeek(plan)
  const paused = data.plans.filter((p) => p.status === 'paused')
  void query

  return (
    <div className="screen">
      <PracticeTabs current="today" />
      <header className="row-between" style={{ alignItems: 'flex-start' }}>
        <div className="screen-head">
          <span className="eyebrow">{formatLong(today)}</span>
          <h1>Today</h1>
          {plan && week ? (
            <a className="muted small" href={href('/plan')} style={{ textDecoration: 'none' }}>
              {plan.title} · module {plan.current + 1} of {plan.weeks.length} ›
            </a>
          ) : (
            <a className="muted small" href={href('/plan')} style={{ textDecoration: 'none' }}>
              No plan running · start one ›
            </a>
          )}
        </div>
        <a href={href('/progress')} className="pill fire" style={{ textDecoration: 'none', marginTop: 4 }} aria-label={`Streak ${stats.current} days`}>
          <Icon name="fire" size={16} />
          {stats.current}
        </a>
      </header>

      <WeekStrip practiced={(d) => stats.practiced.has(d)} frozen={stats.frozen} today={today} />

      <TimeCard today={today} data={data} />

      {stats.pendingFreeze && !stats.practicedToday && (
        <div className="card flat small" style={{ borderColor: 'var(--freeze)' }}>
          <span>
            <Icon name="snow" size={16} /> Your weekly freeze is covering yesterday. Practice today to keep the {stats.current}-day streak.
          </span>
        </div>
      )}

      <PracticeAnything data={data} />

      {plan && week ? (
        <ThisWeek plan={plan} week={week} data={data} today={today} />
      ) : (
        <section className="card">
          <span className="eyebrow">This module</span>
          <h2>Nothing planned, which is fine</h2>
          <p className="small muted">Open anything above and it counts. When you want a thread to follow, start a plan: type a goal, pick a concept, or pick up a paused one.</p>
          <div className="row">
            <a className="btn primary grow" href={href('/plan')}>
              Start a plan
            </a>
            {paused.length > 0 && (
              <a className="btn grow" href={href('/plan')}>
                Resume · {paused[paused.length - 1].title}
              </a>
            )}
          </div>
        </section>
      )}

      <AlsoToday plan={plan} week={week} data={data} today={today} />

      <AssessmentCard dismissible />

      <p className="small muted" style={{ textAlign: 'center' }}>
        Open anything from Gig or Library; it counts here.
      </p>
    </div>
  )
}

/** A few words → the matching lesson, gig song, concept page or Lab preset; Enter opens the first. */
function PracticeAnything({ data }: { data: AppData }) {
  const [q, setQ] = useState('')
  const hits = useMemo(() => matchAnything(q, data), [q, data])
  return (
    <section className="card anything" aria-label="Practice anything">
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          if (hits[0]) navigate(hits[0].href)
        }}
      >
        <input className="input grow" placeholder="Practice anything: a song, a concept, a player…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Practice anything" enterKeyHint="go" />
        <button className="btn primary" type="submit" disabled={!hits.length}>
          Open
        </button>
      </form>
      {hits.length > 0 && (
        <div className="stack-sm anything-hits">
          {hits.map((h) => (
            <a key={h.href} className="link-row as-button anything-hit" href={href(h.href)}>
              <span className="tag">{h.kind === 'gig' ? 'Gig' : h.kind === 'lesson' ? 'Library' : h.kind === 'concept' ? 'Concept' : 'New'}</span>
              <span className="grow" style={{ minWidth: 0 }}>
                <strong>{h.title}</strong>
                <span className="small muted"> · {h.sub}</span>
              </span>
              <span aria-hidden>›</span>
            </a>
          ))}
        </div>
      )}
      {!q && <p className="small muted">A right turn any time. What you open counts, and shows below under “Also today”.</p>}
    </section>
  )
}

/** The current module's items, each with today's minutes and a tick; the routine shows its parts done. */
function ThisWeek({ plan, week, data, today }: { plan: Plan; week: Week; data: AppData; today: DayKey }) {
  return (
    <section className="card this-week" aria-label="This module">
      <div className="row-between">
        <div className="stack-sm" style={{ gap: 2 }}>
          <span className="eyebrow">This module</span>
          <h2 style={{ margin: 0 }}>{week.title}</h2>
          {week.why && <p className="small muted" style={{ margin: 0 }}>{week.why}</p>}
        </div>
        <a className="btn sm" href={href(`/plan/week/${week.id}`)}>
          Edit
        </a>
      </div>
      <ModuleConcept week={week} data={data} days={[today]} compact />
      {week.items.length === 0 ? (
        !week.concept && (
          <p className="small muted">
            Nothing in this module yet. <a href={href(`/plan/week/${week.id}`)}>Add something</a>, or ask the coach to fill it.
          </p>
        )
      ) : (
        <ItemRows plan={plan} week={week} data={data} days={[today]} today={today} />
      )}
    </section>
  )
}

/** Pages opened today that are not in this week: a detour, or one tap to keep it in the plan. */
function AlsoToday({ plan, week, data, today }: { plan: Plan | null; week: Week | null; data: AppData; today: DayKey }) {
  const inWeek = new Set((week?.items ?? []).flatMap(itemKeys))
  const lines = dayLines(data.timeLog, data.sessions, today, data).filter((l) => !inWeek.has(l.key) && !['session', 'adjust'].includes(l.key) && !/^(exercise|item):/.test(l.key))
  if (!lines.length) return null
  return (
    <section className="card" aria-label="Also today">
      <span className="eyebrow">Also today</span>
      <ul className="item-list">
        {lines.map((l) => {
          const candidate = plan && week ? itemFromKey(l.key, data, l.label) : null
          return (
            <li key={l.key} className="item-row">
              <span className="grow item-main">
                <strong>{l.label}</strong>
                <span className="small muted">{l.minutes} min today</span>
              </span>
              {candidate && (
                <button
                  className="btn sm"
                  onClick={() => {
                    addItem(plan!.id, week!.id, candidate)
                    toast(`Added to ${week!.title}`)
                  }}
                >
                  <Icon name="plus" size={14} /> This module
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * What the app counted today (lib/time.ts): time on a lesson, a song, the Lab or
 * an exercise, idle after five quiet minutes. The player can set the day's total.
 */
function TimeCard({ today, data }: { today: DayKey; data: AppData }) {
  const total = dayMinutes(data.timeLog, data.sessions, today)
  const lines = dayLines(data.timeLog, data.sessions, today, data)
  const adjust = data.timeLog[today]?.adjust ?? 0
  const started = Object.values(data.timeLog[today]?.auto ?? {}).some((s) => s > 0)
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState('')
  return (
    <section className="card time-card" aria-label="Today's practice time">
      <div className="row-between">
        <div className="stack-sm" style={{ gap: 2 }}>
          <span className="eyebrow">Today's practice</span>
          <strong className="time-total mono">{total === 0 && started ? 'Under a minute' : `${total} min`}</strong>
        </div>
        <button
          className="btn sm"
          onClick={() => {
            setVal(String(total))
            setEditing((e) => !e)
          }}
          aria-expanded={editing}
        >
          Adjust
        </button>
      </div>
      {lines.length > 0 ? (
        <p className="small muted time-lines">{lines.map((l) => `${l.label} ${l.minutes}`).join(' · ')}</p>
      ) : (
        <p className="small muted">Counts itself while you're on a lesson, a song, the Lab, a concept or an exercise. After five quiet minutes it waits until you touch the page again.</p>
      )}
      {editing && (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            const n = Math.round(Number(val))
            if (n >= 0 && n <= 1440) {
              setTimeAdjust(today, n - (total - adjust))
              setEditing(false)
            }
          }}
        >
          <input className="input mono" style={{ width: 110, textAlign: 'center' }} type="number" inputMode="numeric" min={0} max={1440} value={val} onChange={(e) => setVal(e.target.value)} aria-label="Minutes today" />
          <button className="btn primary" type="submit">
            Set
          </button>
          {adjust !== 0 && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setTimeAdjust(today, 0)
                setEditing(false)
              }}
            >
              Undo correction
            </button>
          )}
        </form>
      )}
    </section>
  )
}

