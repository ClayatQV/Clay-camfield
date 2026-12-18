import { useEffect, useState, type ReactNode } from 'react'
import { Icon } from '../components/Icon'
import { InlineLab } from '../components/InlineLab'
import { LickCard } from '../components/LickCard'
import { toast } from '../components/Toast'
import { VampPlayer } from '../components/VampPlayer'
import { conceptBySlug, conceptLabLinks, groupLabel } from '../content/conceptMap'
import { DOMINANTS, lessonFor, shapesFor } from '../content/concepts/diminished'
import { STEPS, type StepId } from '../content/steps'
import type { Concept } from '../content/types'
import { useToday } from '../lib/hooks'
import { href } from '../lib/router'
import { parseVamp } from '../lib/vamp'
import { addItem, finishWeek, newItem, updateWeek } from '../plan/edit'
import { activePlanOf, conceptRef, currentWeek, unslug } from '../plan/plans'
import { setStepState } from '../store/actions'
import { useData, type AppData } from '../store/store'
import { chordNotes, diminishedFor, noteName, parseChord, prettySymbol } from '../theory/index'
import { ItemRows } from './plan/ItemRows'

/**
 * A concept page (v0.2). Two tiers: a generated, checked lesson shows the six
 * steps (rule, under the fingers, demo lines, licks, on the record, apply it),
 * self-paced with a progress bar across steps and every step skippable; any
 * other slug shows what the engine and the seed map can give (Lab shapes) and
 * says the lesson is not written yet. No AI call happens here. Time on this
 * page counts under `concept:<slug>`.
 */
export function ConceptPage({ slug, query }: { slug: string; query?: URLSearchParams }) {
  const data = useData()
  const today = useToday()
  const lesson = lessonFor(slug)
  const seed = conceptBySlug(slug)
  const title = lesson?.title ?? seed?.title ?? unslug(slug)
  const group = lesson?.group ?? seed?.group
  const plan = activePlanOf(data)
  const week = currentWeek(plan)
  const isModule = !!week && week.concept === slug
  const already = isModule || !!week?.items.some((i) => i.ref === conceptRef(slug))

  const layer = query?.get('layer') ?? query?.get('step') ?? null
  useEffect(() => {
    if (!layer) return
    const t = window.setTimeout(() => document.getElementById(`step-${layer}`)?.scrollIntoView({ block: 'start' }), 80)
    return () => window.clearTimeout(t)
  }, [layer, slug])

  if (!slug) {
    return (
      <div className="screen">
        <div className="card empty">
          <h2>Which concept?</h2>
          <a className="btn primary" href={href('/plan')}>
            Browse the map
          </a>
        </div>
      </div>
    )
  }

  return (
    <div className="screen concept">
      <a className="back-link" href={href('/practice')}>
        <Icon name="back" size={20} /> Practice
      </a>
      <div className="screen-head">
        <span className="eyebrow">{group ? groupLabel(group) : 'Concept'}</span>
        <h1>{title}</h1>
        {lesson ? <p className="lede">{lesson.rule.line}</p> : seed ? <p className="muted">{seed.sub}</p> : null}
      </div>

      {isModule && plan && week && (
        <section className="card this-week" aria-label="Your module">
          <div className="row-between">
            <div className="grow" style={{ minWidth: 0 }}>
              <span className="eyebrow">
                Your module · {plan.current + 1} of {plan.weeks.length}
              </span>
              <strong>{week.title}</strong>
              {week.why && <p className="small muted" style={{ margin: '2px 0 0' }}>{week.why}</p>}
            </div>
            <a className="btn sm" href={href(`/plan/week/${week.id}`)}>
              Edit
            </a>
          </div>
          {week.items.length > 0 ? <ItemRows plan={plan} week={week} data={data} days={[today]} today={today} /> : <p className="small muted">The lesson is the module. Add a routine, a song or a done-when note under Edit if you want more on it.</p>}
          <button className="btn sm done-btn" onClick={() => { finishWeek(plan.id, week.id, today); toast('Module done') }}>
            <Icon name="check" size={14} /> Done with this module
          </button>
        </section>
      )}

      <div className="row wrap">
        {plan && week && !isModule && !week.concept && (
          <button
            className="btn sm"
            onClick={() => {
              updateWeek(plan.id, week.id, (w) => ({ ...w, concept: slug, items: w.items.filter((i) => i.ref !== conceptRef(slug)) }))
              toast(`${week.title} is now about ${title}`)
            }}
          >
            <Icon name="plus" size={14} /> Make this the module’s concept
          </button>
        )}
        {plan && week && !(!isModule && !week.concept) && (
          already ? (
            <span className="pill">
              <Icon name="check" size={14} /> {isModule ? 'This is your module' : 'In this module'}
            </span>
          ) : (
            <button className="btn sm" onClick={() => { addItem(plan.id, week.id, newItem('concept', title, conceptRef(slug), { sub: lesson?.rule.line ?? seed?.sub, minutes: 15 })); toast(`Added to ${week.title}`) }}>
              <Icon name="plus" size={14} /> Add to this module
            </button>
          )
        )}
        <a className="btn sm ghost" href={href(`/plan/start?concept=${encodeURIComponent(slug)}`)}>
          Plan a module on this
        </a>
      </div>

      {lesson ? <Lesson concept={lesson} data={data} /> : <ShapesOnly slug={slug} />}
    </div>
  )
}

/* ---------------- tier 2: the engine's shapes only ---------------- */

function ShapesOnly({ slug }: { slug: string }) {
  const seed = conceptBySlug(slug)
  const shapes = seed ? conceptLabLinks(seed).map((l) => ({ label: l.label, lab: l.query })) : []
  const [open, setOpen] = useState<number | null>(null)
  return (
    <>
      <div className="card flat">
        <p className="small muted">This lesson is not written yet. What is here comes from the Fretboard Lab; the full lesson (the rule, demo lines, checked licks, creator moments, a tune to apply it to) arrives once it has been generated and checked.</p>
      </div>
      {shapes.length > 0 && (
        <section className="card" aria-label="Under the fingers">
          <h2>
            <span className="layer-num">1</span> Under the fingers
          </h2>
          <div className="chips wrap" role="group" aria-label="Lab presets">
            {shapes.map((s, i) => (
              <button key={s.lab + i} className="chip" aria-pressed={open === i} onClick={() => setOpen(open === i ? null : i)}>
                {s.label}
              </button>
            ))}
          </div>
          {open !== null && shapes[open] && <InlineLab labUrl={`/lab?${shapes[open].lab}`} label={shapes[open].label} onClose={() => setOpen(null)} />}
        </section>
      )}
    </>
  )
}

/* ---------------- tier 1: the six-step lesson ---------------- */

function Lesson({ concept, data }: { concept: Concept; data: AppData }) {
  const st = data.lesson[concept.id] ?? { done: [], skipped: [] }
  const done = new Set<StepId>([...st.done, ...st.skipped] as StepId[])
  const skipped = new Set<StepId>(st.skipped as StepId[])
  const jump = (id: StepId) => document.getElementById(`step-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const mark = (id: StepId, how: 'done' | 'skipped' | 'open') => setStepState(concept.id, id, how)

  return (
    <>
      <div className="modbar" role="progressbar" aria-valuemin={0} aria-valuemax={STEPS.length} aria-valuenow={done.size} aria-label={`${done.size} of ${STEPS.length} steps`}>
        <div className="track">
          <i style={{ width: `${Math.round((done.size / STEPS.length) * 100)}%` }} />
        </div>
        <span className="small muted">
          {done.size} of {STEPS.length} steps · self-paced, skip anything
        </span>
      </div>
      <nav className="layer-nav" aria-label="Steps">
        {STEPS.map((s) => (
          <button key={s.id} className={`chip${skipped.has(s.id) ? ' folded' : done.has(s.id) ? ' on' : ''}`} onClick={() => jump(s.id)}>
            <span className="layer-num">{s.n}</span> {s.title}
          </button>
        ))}
      </nav>

      <Step id="rule" done={done} skipped={skipped} mark={mark}>
        <RuleStep concept={concept} />
      </Step>
      <Step id="fingers" done={done} skipped={skipped} mark={mark}>
        <FingersStep />
      </Step>
      <Step id="demos" done={done} skipped={skipped} mark={mark}>
        <p className="small muted">The rule, stated plainly: the °7 arpeggio over the V7, the ♭9 heard, one resolution. Three lines, simple to simpler.</p>
        {concept.demos.map((l) => (
          <LickCard key={l.id} lick={l} compact />
        ))}
      </Step>
      <Step id="licks" done={done} skipped={skipped} mark={mark}>
        <p className="small muted">
          {concept.licks.length} lines, simple to complex, each checked by code: every note over the V7 is a chord tone or in its half-whole scale, the ♭9 is there, the line lands on a chord tone of the target on a strong beat, and it sits under the hand. The degree under each note is computed.
        </p>
        {concept.licks.map((l) => (
          <LickCard key={l.id} lick={l} />
        ))}
      </Step>
      <Step id="record" done={done} skipped={skipped} mark={mark}>
        {concept.moments.length === 0 ? (
          <p className="small muted">Moments from trusted creators’ videos, at the timestamp, with the loop and half speed, arrive with the next build. Nothing is claimed about a recording until a creator has said it.</p>
        ) : null}
      </Step>
      <Step id="apply" done={done} skipped={skipped} mark={mark}>
        {concept.application && <ApplyStep app={concept.application} />}
      </Step>
    </>
  )
}

function Step({ id, done, skipped, mark, children }: { id: StepId; done: Set<StepId>; skipped: Set<StepId>; mark: (id: StepId, how: 'done' | 'skipped' | 'open') => void; children: ReactNode }) {
  const s = STEPS.find((x) => x.id === id)!
  const isSkipped = skipped.has(id)
  const isDone = done.has(id) && !isSkipped
  return (
    <section id={`step-${id}`} className={`card layer${isSkipped ? ' folded' : ''}`} aria-labelledby={`step-${id}-h`}>
      <div className="row-between layer-head">
        <h2 id={`step-${id}-h`}>
          <span className="layer-num">{s.n}</span> {s.title}
          {isDone && <Icon name="check" size={16} />}
        </h2>
        <div className="row">
          {isSkipped ? (
            <button className="btn sm ghost" onClick={() => mark(id, 'open')}>
              Show
            </button>
          ) : (
            <>
              <button className="btn sm ghost" onClick={() => mark(id, 'skipped')} aria-label={`Skip ${s.title}`}>
                Skip
              </button>
              <button className={`btn sm${isDone ? ' ghost' : ''}`} onClick={() => mark(id, isDone ? 'open' : 'done')} aria-pressed={isDone} aria-label={isDone ? `Reopen ${s.title}` : `Done with ${s.title}`}>
                {isDone ? 'Reopen' : 'Done'}
              </button>
            </>
          )}
        </div>
      </div>
      {!isSkipped && children}
    </section>
  )
}

/* ---------------- step 0: the rule ---------------- */

function RuleStep({ concept }: { concept: Concept }) {
  const [why, setWhy] = useState(false)
  const g7 = parseChord('G7')!
  const dim = diminishedFor('G7')!
  return (
    <>
      <p className="rule-example">{concept.rule.example}</p>
      <RuleDiagram top={{ label: prettySymbol('G7♭9'), notes: chordNotes(parseChord('G7b9')!) }} bottom={{ label: `${noteName(dim.root)}°7`, notes: chordNotes(dim) }} shared={chordNotes(dim)} root={noteName(g7.root)} />
      <button className="linklike small" onClick={() => setWhy(!why)} aria-expanded={why}>
        {why ? 'Hide why' : 'Why it works'}
      </button>
      {why && (
        <ul className="bullets small">
          {concept.rule.why.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}
    </>
  )
}

/** Two rows of note cells: the 7♭9 on top, the °7 below, shared notes lit, the dropped root dimmed. */
function RuleDiagram({ top, bottom, shared, root }: { top: { label: string; notes: string[] }; bottom: { label: string; notes: string[] }; shared: string[]; root: string }) {
  const set = new Set(shared)
  return (
    <div className="rule-diagram" role="img" aria-label={`${top.label} is ${top.notes.join(' ')}; ${bottom.label} is ${bottom.notes.join(' ')}`}>
      {[top, bottom].map((row) => (
        <div key={row.label} className="rule-row">
          <span className="mono small rule-label">{row.label}</span>
          {row.notes.map((n, i) => (
            <span key={i} className={`note-cell${set.has(n) ? ' shared' : ''}${n === root ? ' root' : ''}`}>
              {n}
            </span>
          ))}
        </div>
      ))}
      <span className="small muted">Same four notes; the root is the only difference.</span>
    </div>
  )
}

/* ---------------- step 1: under the fingers, in any key ---------------- */

function FingersStep() {
  const [dominant, setDominant] = useState('G7')
  const [open, setOpen] = useState<number | null>(null)
  const shapes = shapesFor(dominant)
  const dim = diminishedFor(dominant)!
  return (
    <>
      <div className="row wrap" style={{ alignItems: 'center' }}>
        <span className="small muted">Over</span>
        <div className="chips wrap" role="group" aria-label="Key">
          {DOMINANTS.map((d) => (
            <button key={d} className={`chip${d === dominant ? ' on' : ''}`} aria-pressed={d === dominant} onClick={() => { setDominant(d); setOpen(null) }}>
              {d}
            </button>
          ))}
        </div>
      </div>
      <p className="rule-example small">
        {dominant} → {noteName(dim.root)}°7 ({chordNotes(dim).join(' ')})
      </p>
      <ul className="item-list compact shapes">
        {shapes.map((s, i) => (
          <li key={s.label} className="item-row">
            <span className="grow item-main">
              <strong>{s.label}</strong>
              <span className="small mono muted">{s.notes}</span>
            </span>
            <button className="btn sm" aria-pressed={open === i} onClick={() => setOpen(open === i ? null : i)}>
              {open === i ? 'Close' : 'Open in Lab'}
            </button>
          </li>
        ))}
      </ul>
      {open !== null && shapes[open] && <InlineLab labUrl={`/lab?${shapes[open].lab}`} label={shapes[open].label} onClose={() => setOpen(null)} />}
    </>
  )
}

/* ---------------- step 5: apply it to a tune ---------------- */

function ApplyStep({ app }: { app: NonNullable<Concept['application']> }) {
  const bars = app.changes.split('|').map((b) => b.trim())
  const playFor = (sym: string) => app.map.find((m) => m.over === sym)
  return (
    <>
      <p className="small">
        <strong>{app.tune}</strong> · key of {app.key}. {app.note}
      </p>
      <ol className="changes" aria-label="Changes">
        {bars.map((bar, i) => (
          <li key={i} className="bar">
            <span className="small muted">{i + 1}</span>
            {bar.split(/\s+/).map((sym, k) => {
              const p = playFor(sym)
              return (
                <span key={k} className={`chg${p ? ' dom' : ''}`}>
                  <span className="mono">{prettySymbol(sym)}</span>
                  {p && <span className="small play-dim">→ {p.play}</span>}
                </span>
              )
            })}
          </li>
        ))}
      </ol>
      <ul className="item-list compact" aria-label="What to play">
        {[...new Map(app.map.map((m) => [m.over, m])).values()].map((m) => (
          <li key={m.over} className="item-row">
            <span className="grow item-main">
              <strong>
                {prettySymbol(m.over)} → {m.play}
              </strong>
              <span className="small mono muted">{m.notes}</span>
            </span>
          </li>
        ))}
      </ul>
      <VampPlayer initial={parseVamp(app.changes)} bpm={app.bpm} label={`${app.tune} · A section`} />
    </>
  )
}
