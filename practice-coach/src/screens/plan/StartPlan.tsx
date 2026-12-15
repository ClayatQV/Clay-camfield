import { useEffect, useState } from 'react'
import { draftPlan } from '../../ai/client'
import { useAiStatus } from '../../ai/hooks'
import { Icon } from '../../components/Icon'
import { PracticeTabs } from '../../components/PracticeTabs'
import { toast } from '../../components/Toast'
import { CONCEPT_GROUPS, conceptBySlug, conceptsIn, type ConceptGroup } from '../../content/conceptMap'
import { STARTS } from '../../content/starts'
import { useToday } from '../../lib/hooks'
import { href, navigate } from '../../lib/router'
import { activatePlan, draftFrom, setPlanDraft } from '../../plan/edit'
import { draftRequest, planFromDraft } from '../../plan/fromDraft'
import { useData } from '../../store/store'

/**
 * Start a plan (plan-editor sketch, screen 3). Type anything → the coach
 * drafts it; browse the concept map; take a suggested start; draft from the
 * assessment; or keep the plan you had. Everything lands in the draft first.
 */
export function StartPlan({ query }: { query: URLSearchParams }) {
  const data = useData()
  const today = useToday()
  const ai = useAiStatus()
  const [goal, setGoal] = useState(() => {
    const slug = query.get('concept')
    return slug ? (conceptBySlug(slug)?.title ?? slug.replace(/-/g, ' ')) : (query.get('q') ?? '')
  })
  const [weeks, setWeeks] = useState<number | null>(null)
  const [group, setGroup] = useState<ConceptGroup | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const paused = data.plans.filter((p) => p.status === 'paused')
  const running = data.plans.find((p) => p.status === 'active')
  useEffect(() => {
    if (query.get('concept')) window.scrollTo(0, 0)
  }, [query])

  const draftTyped = async (text: string, source: 'typed' | 'assessment' = 'typed') => {
    if (!text.trim()) return
    setBusy(source)
    setErr(null)
    try {
      const res = await draftPlan(draftRequest(data, text, { weeks }))
      setPlanDraft(planFromDraft(res, source, today))
      navigate('/plan/draft')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'The coach could not write it.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="screen">
      <PracticeTabs current="plan" />
      <div className="screen-head">
        <span className="eyebrow">Plan</span>
        <h1>Start a plan</h1>
        {running && (
          <p className="small muted">
            “{running.title}” keeps running until you start another. <a href={href('/plan')}>Back to it</a>
          </p>
        )}
      </div>

      {data.planDraft && (
        <a className="card card-link" href={href('/plan/draft')}>
          <span className="eyebrow">A draft is waiting</span>
          <strong>{data.planDraft.title}</strong>
          <span className="small muted">
            {data.planDraft.weeks.length} {data.planDraft.weeks.length === 1 ? 'module' : 'modules'} · open it to edit or start it ›
          </span>
        </a>
      )}

      <section className="card stack-sm" aria-label="What do you want to work on?">
        <h2 style={{ margin: 0 }}>What do you want to work on?</h2>
        <form
          className="stack-sm"
          onSubmit={(e) => {
            e.preventDefault()
            draftTyped(goal)
          }}
        >
          <textarea className="input" rows={2} value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Anything: “diminished sounds”, “Wes octaves”, “comping behind a singer”, “Giant Steps”…" aria-label="What do you want to work on?" />
          <div className="row-between">
            <div className="seg" role="group" aria-label="Modules">
              <button type="button" aria-pressed={weeks === null} onClick={() => setWeeks(null)} title="The coach picks how many modules">
                auto
              </button>
              {[1, 2, 3, 4].map((n) => (
                <button key={n} type="button" aria-pressed={weeks === n} onClick={() => setWeeks(n)}>
                  {n}
                </button>
              ))}
            </div>
            <button className="btn primary" type="submit" disabled={!goal.trim() || busy !== null || (!ai.loading && !ai.configured)}>
              {busy === 'typed' ? 'Writing…' : 'Draft it'}
            </button>
          </div>
        </form>
        {busy && <p className="small muted">The coach is writing a first pass: about a minute, sometimes two. You change anything after.</p>}
        {err && <p className="small" style={{ color: 'var(--danger, #b4473a)' }}>{err}</p>}
        {!ai.loading && !ai.configured && <p className="small muted">The coach is off here (no key or no passcode). The suggested starts and the map work without it.</p>}
      </section>

      <section className="stack-sm" aria-label="Concept map">
        <span className="eyebrow">Or pick from the map</span>
        <div className="chips wrap">
          {CONCEPT_GROUPS.map((g) => (
            <button key={g.id} className="chip" aria-pressed={group === g.id} onClick={() => setGroup(group === g.id ? null : g.id)}>
              {g.label}
            </button>
          ))}
        </div>
        {group && (
          <div className="card flat stack-sm">
            <p className="small muted">{CONCEPT_GROUPS.find((g) => g.id === group)?.blurb}</p>
            <div className="chips wrap">
              {conceptsIn(group).map((c) => (
                <button key={c.slug} className="chip" aria-pressed={goal === c.title} onClick={() => { setGoal(c.title); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
                  {c.title}
                </button>
              ))}
            </div>
            <p className="small muted">Tap one to put it in the box, then Draft it. Anything not on the map: type it.</p>
          </div>
        )}
      </section>

      <section className="stack-sm" aria-label="Suggested starts">
        <span className="eyebrow">Suggested starts for you</span>
        {STARTS.map((s) => (
          <div key={s.id} className="card flat row-between" style={{ alignItems: 'flex-start' }}>
            <div className="grow" style={{ minWidth: 0 }}>
              <strong>{s.title}</strong>
              <span className="small muted">
                {' '}
                · {s.weeks} {s.weeks === 1 ? 'module' : 'modules'}
              </span>
              <p className="small muted" style={{ margin: '2px 0 0' }}>
                {s.blurb}
              </p>
            </div>
            <button
              className="btn sm"
              onClick={() => {
                draftFrom(s.build(today), 'starter', today)
                navigate('/plan/draft')
              }}
            >
              Open
            </button>
          </div>
        ))}
      </section>

      {data.ai.result && (
        <section className="card flat stack-sm" aria-label="From your assessment">
          <span className="eyebrow">From your assessment</span>
          <p className="small">{data.ai.result.vision.statement}</p>
          <div className="row">
            <button className="btn sm" disabled={busy !== null || (!ai.loading && !ai.configured)} onClick={() => draftTyped(data.ai.result!.vision.statement, 'assessment')}>
              {busy === 'assessment' ? 'Writing…' : 'Draft a plan from it'}
            </button>
            <a className="btn sm ghost" href={href('/assessment/results')}>
              See the results
            </a>
          </div>
        </section>
      )}

      {paused.length > 0 && (
        <section className="stack-sm" aria-label="Your plans">
          <span className="eyebrow">{running ? 'Paused plans' : 'Keep my current plan'}</span>
          {paused.map((p) => (
            <div key={p.id} className="link-row">
              <span className="grow" style={{ minWidth: 0 }}>
                <strong>{p.title}</strong>
                <span className="small muted">
                  {' '}
                  · module {p.current + 1} of {p.weeks.length}
                  {p.source === 'migrated' ? ' · from before' : ''}
                </span>
              </span>
              <button
                className="btn sm primary"
                onClick={() => {
                  activatePlan(p.id, today)
                  toast(`Back on “${p.title}”`)
                  navigate('/plan')
                }}
              >
                Resume
              </button>
            </div>
          ))}
        </section>
      )}

      <p className="small muted">
        <Icon name="plan" size={14} /> A plan is modules of things to open; nothing in it is locked. The coach’s draft is a first pass you switch in and out of.
      </p>
    </div>
  )
}
