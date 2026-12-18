import { useState } from 'react'
import { draftPlan } from '../../ai/client'
import { EditableText } from '../../components/EditableText'
import { Icon } from '../../components/Icon'
import { ModuleConcept } from '../../components/ModuleConcept'
import { toast } from '../../components/Toast'
import { useToday } from '../../lib/hooks'
import { href, navigate } from '../../lib/router'
import { addWeek, removeWeek, setPlanDraft, setPlanGoal, setPlanTitle, startPlan } from '../../plan/edit'
import { draftRequest, planFromDraft } from '../../plan/fromDraft'
import { KIND_NAMES, routineMinutes } from '../../plan/plans'
import { useData } from '../../store/store'

/**
 * The draft (plan-editor sketch, screen 4): the coach's or a starter's first
 * pass, every week and item in view, each week opening in the editor. Start
 * it, send it back with a note, or drop it.
 */
export function DraftScreen() {
  const data = useData()
  const today = useToday()
  const plan = data.planDraft
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  if (!plan) {
    return (
      <div className="screen">
        <a className="back-link" href={href('/plan/start')}>
          <Icon name="back" size={16} /> Start a plan
        </a>
        <div className="card empty">
          <p>No draft waiting. Type what you want to work on, or take a suggested start.</p>
          <a className="btn primary" href={href('/plan/start')}>
            Start a plan
          </a>
        </div>
      </div>
    )
  }
  const again = async () => {
    setBusy(true)
    setErr(null)
    try {
      const res = await draftPlan(draftRequest(data, [plan.title, plan.goal].filter(Boolean).join(' — '), { weeks: plan.weeks.length, note }))
      setPlanDraft(planFromDraft(res, plan.source === 'starter' ? 'typed' : plan.source, today))
      setNote('')
      toast('A new draft')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'The coach could not write it.')
    } finally {
      setBusy(false)
    }
  }
  const total = plan.weeks.reduce((s, w) => s + w.items.length, 0)

  return (
    <div className="screen">
      <a className="back-link" href={href('/plan/start')}>
        <Icon name="back" size={16} /> Start a plan
      </a>
      <div className="screen-head">
        <span className="eyebrow">Draft · {plan.source === 'starter' ? 'a suggested start' : plan.source === 'assessment' ? 'from your assessment' : 'from what you typed'} · not running yet</span>
        <EditableText as="h1" value={plan.title} onSave={(v) => setPlanTitle(plan.id, v)} label="Plan title" placeholder="Name the plan" />
        <EditableText as="p" className="muted" value={plan.goal ?? ''} onSave={(v) => setPlanGoal(plan.id, v)} label="Goal" placeholder="What can you do when it is done? (tap to write)" multiline />
      </div>

      <div className="row">
        <button
          className="btn primary big grow"
          onClick={() => {
            startPlan(plan, today)
            toast(`Started · ${plan.title}`)
            navigate('/plan')
          }}
        >
          Start this plan
        </button>
      </div>
      <p className="small muted" style={{ marginTop: -6 }}>
        {plan.weeks.length} {plan.weeks.length === 1 ? 'module' : 'modules'} · {total} items · tap a module to change anything in it.
      </p>

      <section className="stack-sm" aria-label="Modules">
        {plan.weeks.map((w, k) => (
          <div key={w.id} className="card week-card">
            <div className="row-between" style={{ alignItems: 'flex-start' }}>
              <a className="grow" href={href(`/plan/week/${w.id}?p=${plan.id}`)} style={{ textDecoration: 'none', minWidth: 0 }}>
                <span className="small muted">Module {k + 1}</span>
                <h2 style={{ margin: '2px 0' }}>{w.title}</h2>
                {w.why && <p className="small muted">{w.why}</p>}
              </a>
              <a className="btn sm" href={href(`/plan/week/${w.id}?p=${plan.id}`)}>
                Edit
              </a>
            </div>
            <ModuleConcept week={w} data={data} days={[today]} compact />
            <ul className="item-list compact">
              {w.items.map((it) => (
                <li key={it.id} className="item-row">
                  <span className="item-main">
                    <span className="tag">{KIND_NAMES[it.kind]}</span>
                    <strong>{it.title}</strong>
                    {(it.kind === 'routine' ? `${routineMinutes(it)} min · ${(it.parts ?? []).length} parts` : it.sub) && <span className="small muted">{it.kind === 'routine' ? `${routineMinutes(it)} min · ${(it.parts ?? []).length} parts` : it.sub}</span>}
                  </span>
                </li>
              ))}
            </ul>
            {plan.weeks.length > 1 && (
              <button className="linklike small" onClick={() => removeWeek(plan.id, w.id)}>
                Remove this module
              </button>
            )}
          </div>
        ))}
        <button className="btn block" onClick={() => { const w = addWeek(plan.id); navigate(`/plan/week/${w.id}?p=${plan.id}`) }}>
          <Icon name="plus" size={16} /> Add a module
        </button>
      </section>

      <section className="card flat stack-sm" aria-label="Try again">
        <span className="eyebrow">Not quite it?</span>
        <textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="A note for the coach: “less Lab, more songs”, “slower”, “all in one module”…" aria-label="Note for the coach" />
        <div className="row">
          <button className="btn grow" onClick={again} disabled={busy}>
            {busy ? 'Writing…' : 'Try again with the note'}
          </button>
          <button
            className="btn ghost"
            onClick={() => {
              if (confirm('Drop this draft?')) {
                setPlanDraft(null)
                navigate('/plan/start')
              }
            }}
          >
            Discard
          </button>
        </div>
        {err && <p className="small" style={{ color: 'var(--danger, #b4473a)' }}>{err}</p>}
      </section>
    </div>
  )
}
