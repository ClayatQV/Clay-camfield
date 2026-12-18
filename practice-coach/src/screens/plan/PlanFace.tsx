import { useState } from 'react'
import { EditableText } from '../../components/EditableText'
import { Icon } from '../../components/Icon'
import { conceptTitle, ModuleConcept } from '../../components/ModuleConcept'
import { PracticeTabs } from '../../components/PracticeTabs'
import { toast } from '../../components/Toast'
import { CoachReview } from '../../components/CoachReview'
import { formatShort, type DayKey } from '../../lib/dates'
import { useToday } from '../../lib/hooks'
import { href, navigate } from '../../lib/router'
import { activatePlan, addWeek, deletePlan, finishPlan, finishWeek, moveWeek, pausePlan, removeWeek, reopenWeek, setCurrentWeek, setPlanGoal, setPlanNudge, setPlanTitle } from '../../plan/edit'
import { activePlanOf, currentWeek, daysBetween, routineMinutes, weekDays, weekMinutes as minutesOnWeek, type Plan, type Week } from '../../plan/plans'
import { useData, type AppData } from '../../store/store'
import { ItemRows } from './ItemRows'
import { StartPlan } from './StartPlan'

/**
 * The Plan face: the plan that is running, this module's items with their
 * counted minutes, every module in order with a progress bar across them, and
 * the paused plans. Every line is
 * tap-to-edit (Clay, Dec 15). No plan running → the Start screen.
 */
export function PlanFace() {
  const data = useData()
  const today = useToday()
  const plan = activePlanOf(data)
  if (!plan) return <StartPlan query={new URLSearchParams()} />
  return <RunningPlan plan={plan} data={data} today={today} />
}

function RunningPlan({ plan, data, today }: { plan: Plan; data: AppData; today: DayKey }) {
  const week = currentWeek(plan)
  const paused = data.plans.filter((p) => p.status === 'paused')
  const done = data.plans.filter((p) => p.status === 'done')
  const days = weekDays(plan, today)
  const weekMinutes = week ? minutesOnWeek(data.timeLog, week, days) : 0
  const since = plan.currentSince ? daysBetween(plan.currentSince, today).length - 1 : 0
  const nudge = plan.nudgeDays !== null && since >= plan.nudgeDays
  const allDone = plan.weeks.every((w) => w.done)
  const [showNudge, setShowNudge] = useState(false)

  return (
    <div className="screen">
      <PracticeTabs current="plan" />
      <div className="screen-head">
        <span className="eyebrow">Plan · {plan.source === 'migrated' ? 'from before' : plan.source === 'starter' ? 'a suggested start' : plan.source === 'assessment' ? 'from your assessment' : plan.source === 'typed' ? 'from what you typed' : 'yours'}</span>
        <EditableText as="h1" value={plan.title} onSave={(v) => setPlanTitle(plan.id, v)} label="Plan title" placeholder="Name the plan" />
        <EditableText as="p" className="muted" value={plan.goal ?? ''} onSave={(v) => setPlanGoal(plan.id, v)} label="Goal" placeholder="What can you do when it is done?" multiline />
        <ModuleBar plan={plan} />
      </div>

      {week && (
        <section className="card this-week" aria-label="This module">
          <div className="row-between">
            <div className="grow" style={{ minWidth: 0 }}>
              <span className="eyebrow">
                Module {plan.current + 1} of {plan.weeks.length}
                {plan.currentSince ? ` · since ${formatShort(plan.currentSince)}` : ''}
              </span>
              <h2 style={{ margin: '2px 0' }}>{week.title}</h2>
              {week.why && <p className="small muted">{week.why}</p>}
            </div>
            <a className="btn sm" href={href(`/plan/week/${week.id}`)}>
              Edit
            </a>
          </div>
          <ModuleConcept week={week} data={data} days={days} />
          <ItemRows plan={plan} week={week} data={data} days={days} today={today} />
          <div className="row-between small muted">
            <span>{weekMinutes ? `${weekMinutes} min on this module so far` : 'Nothing counted on this module yet'}</span>
            {week.items.length > 0 && (
              <span>
                {week.items.filter((i) => i.done).length}/{week.items.length} ticked
              </span>
            )}
          </div>
          <div className="row">
            <button className="btn grow" onClick={() => navigate(`/plan/week/${week.id}`)}>
              <Icon name="plus" size={16} /> Add to this module
            </button>
            <button
              className="btn grow done-btn"
              onClick={() => {
                finishWeek(plan.id, week.id, today)
                toast(plan.weeks.findIndex((w, k) => k > plan.current && !w.done) >= 0 ? 'Module done · on to the next' : 'Module done')
              }}
            >
              <Icon name="check" size={16} /> Done with this module
            </button>
          </div>
          {nudge && !showNudge && (
            <p className="small muted">
              {since} days on this module.{' '}
              <button className="linklike" onClick={() => setShowNudge(true)}>
                Still on it?
              </button>
            </p>
          )}
          {showNudge && (
            <div className="card flat stack-sm">
              <p className="small">No dates on modules: you say when one is done. Keep going, move on, or stop the reminder.</p>
              <div className="row">
                <button className="btn sm" onClick={() => { setCurrentWeek(plan.id, plan.current, today); setShowNudge(false) }}>
                  Keep going
                </button>
                <button className="btn sm" onClick={() => { finishWeek(plan.id, week.id, today); setShowNudge(false) }}>
                  Done with it
                </button>
                <button className="btn sm ghost" onClick={() => { setPlanNudge(plan.id, null); setShowNudge(false) }}>
                  Don’t remind me
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {allDone && (
        <section className="card">
          <span className="eyebrow">Every module is ticked</span>
          <p className="small">Extend a module, add one, or finish the plan and start another.</p>
          <div className="row">
            <button className="btn" onClick={() => { const w = addWeek(plan.id, 'Next module', ''); setCurrentWeek(plan.id, plan.weeks.length, today); navigate(`/plan/week/${w.id}`) }}>
              Add a module
            </button>
            <button className="btn primary" onClick={() => { finishPlan(plan.id); toast('Plan finished'); navigate('/plan/start') }}>
              Finish the plan
            </button>
          </div>
        </section>
      )}

      <CoachReview />

      <section className="stack-sm" aria-label="Modules">
        <span className="eyebrow">Modules</span>
        {plan.weeks.map((w, k) => (
          <WeekRow key={w.id} plan={plan} week={w} index={k} today={today} />
        ))}
        <button className="btn block" onClick={() => { const w = addWeek(plan.id); navigate(`/plan/week/${w.id}`) }}>
          <Icon name="plus" size={16} /> Add a module
        </button>
      </section>

      <section className="card flat stack-sm" aria-label="This plan">
        <span className="eyebrow">This plan</span>
        <div className="row-between">
          <span className="small">Remind me after days on one module</span>
          <div className="seg" role="group" aria-label="Nudge">
            {[7, 10, 14].map((n) => (
              <button key={n} aria-pressed={plan.nudgeDays === n} onClick={() => setPlanNudge(plan.id, n)}>
                {n}
              </button>
            ))}
            <button aria-pressed={plan.nudgeDays === null} onClick={() => setPlanNudge(plan.id, null)}>
              never
            </button>
          </div>
        </div>
        <div className="row">
          <button className="btn sm" onClick={() => { pausePlan(plan.id); toast('Paused · pick it up any time'); navigate('/plan/start') }}>
            <Icon name="pause" size={14} /> Pause
          </button>
          <a className="btn sm" href={href('/plan/start')}>
            Switch plan
          </a>
          <button className="btn sm ghost" onClick={() => { if (confirm('Delete this plan? Your practice time stays logged.')) { deletePlan(plan.id); navigate('/plan/start') } }}>
            Delete
          </button>
        </div>
        {plan.notes && <p className="small muted">{plan.notes}</p>}
      </section>

      {paused.length > 0 && (
        <section className="stack-sm" aria-label="Paused plans">
          <span className="eyebrow">Paused</span>
          {paused.map((p) => (
            <div key={p.id} className="link-row">
              <span className="grow" style={{ minWidth: 0 }}>
                <strong>{p.title}</strong>
                <span className="small muted"> · module {p.current + 1} of {p.weeks.length}</span>
              </span>
              <button className="btn sm" onClick={() => { activatePlan(p.id, today); toast(`Back on “${p.title}”`) }}>
                Resume
              </button>
            </div>
          ))}
        </section>
      )}
      {done.length > 0 && (
        <p className="small muted">
          Finished: {done.map((p) => p.title).join(' · ')}
        </p>
      )}
    </div>
  )
}

function WeekRow({ plan, week, index, today }: { plan: Plan; week: Week; index: number; today: DayKey }) {
  const data = useData()
  const [open, setOpen] = useState(false)
  const current = index === plan.current
  const minutes = week.items.reduce((s, i) => s + (i.kind === 'routine' ? routineMinutes(i) : (i.minutes ?? 0)), 0)
  return (
    <div className={`week-card card flat${current ? ' current' : ''}${week.done ? ' done' : ''}`}>
      <div className="row-between" style={{ alignItems: 'flex-start' }}>
        <a className="grow" href={href(`/plan/week/${week.id}`)} style={{ textDecoration: 'none', minWidth: 0 }}>
          <span className="small muted">
            Module {index + 1}
            {current ? ' · now' : week.done ? ' · done' : ''}
          </span>
          <div>
            <strong>{week.title}</strong>
          </div>
          <span className="small muted">
            {week.concept ? `${conceptTitle(data, week.concept)} · ` : ''}
            {week.items.length} {week.items.length === 1 ? 'item' : 'items'}
            {minutes ? ` · ${minutes} min` : ''}
          </span>
        </a>
        <button className="btn icon sm" aria-label="Module options" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <Icon name="menu" size={16} />
        </button>
      </div>
      {open && (
        <div className="chips wrap" role="menu">
          {!current && (
            <button className="chip" onClick={() => { setCurrentWeek(plan.id, index, today); setOpen(false) }}>
              Make this the current module
            </button>
          )}
          {week.done ? (
            <button className="chip" onClick={() => { reopenWeek(plan.id, week.id); setOpen(false) }}>
              Reopen
            </button>
          ) : (
            <button className="chip" onClick={() => { finishWeek(plan.id, week.id, today); setOpen(false) }}>
              Mark done
            </button>
          )}
          <button className="chip" disabled={index === 0} onClick={() => moveWeek(plan.id, week.id, -1)}>
            Move up
          </button>
          <button className="chip" disabled={index === plan.weeks.length - 1} onClick={() => moveWeek(plan.id, week.id, 1)}>
            Move down
          </button>
          <button className="chip" disabled={plan.weeks.length <= 1} onClick={() => { if (confirm(`Remove “${week.title}”?`)) removeWeek(plan.id, week.id); setOpen(false) }}>
            Remove
          </button>
        </div>
      )}
    </div>
  )
}


/** How far through the plan: modules done over modules in it (Clay, Dec 15: "a progress bar of how far you've made it"). */
function ModuleBar({ plan }: { plan: Plan }) {
  const total = plan.weeks.length
  const done = plan.weeks.filter((w) => w.done).length
  if (!total) return null
  return (
    <div className="modbar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={`${done} of ${total} modules done`}>
      <div className="track">
        <i style={{ width: `${Math.round((done / total) * 100)}%` }} />
      </div>
      <span className="small muted">
        {done} of {total} {total === 1 ? 'module' : 'modules'} done
      </span>
    </div>
  )
}
