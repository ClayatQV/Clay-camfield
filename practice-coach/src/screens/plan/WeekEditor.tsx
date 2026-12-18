import { useState } from 'react'
import { draftPlan } from '../../ai/client'
import { EditableText } from '../../components/EditableText'
import { Icon } from '../../components/Icon'
import { ConceptField, ModuleConcept } from '../../components/ModuleConcept'
import { toast } from '../../components/Toast'
import { useToday } from '../../lib/hooks'
import { href, navigate } from '../../lib/router'
import { addItem, addPart, deferItem, extendWeek, finishWeek, moveItem, movePart, removeItem, removePart, setParts, toggleItemDone, updateItem, updatePart, updateWeek } from '../../plan/edit'
import { draftRequest, weekFromDraft } from '../../plan/fromDraft'
import { ITEM_KINDS, itemHref, KIND_NAMES, refLabel, routineMinutes, scaleRoutine, type Item, type ItemKind, type Part, type Plan, type Week } from '../../plan/plans'
import { useData, type AppData } from '../../store/store'
import { AddSheet } from './AddSheet'

/**
 * One week, every line editable (plan-editor sketch, screen 2): title and
 * why, each item's title / sub / minutes / kind / what it opens, a routine's
 * parts, add from anywhere, extend by a week, done with this week, or ask the
 * coach to fill it. Works on a running plan, a paused one or the draft.
 */
export function WeekEditor({ weekId, query }: { weekId: string; query: URLSearchParams }) {
  const data = useData()
  const today = useToday()
  const planId = query.get('p')
  const candidates = [...data.plans, ...(data.planDraft ? [data.planDraft] : [])]
  const plan = (planId ? candidates.find((p) => p.id === planId) : undefined) ?? candidates.find((p) => p.weeks.some((w) => w.id === weekId))
  const week = plan?.weeks.find((w) => w.id === weekId)
  const [adding, setAdding] = useState(false)
  const [open, setOpen] = useState<string | null>(query.get('item'))
  const [filling, setFilling] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  if (!plan || !week) {
    return (
      <div className="screen">
        <a className="back-link" href={href('/plan')}>
          <Icon name="back" size={16} /> Plan
        </a>
        <div className="card empty">
          <p>That module is not here any more.</p>
        </div>
      </div>
    )
  }
  const isDraft = data.planDraft?.id === plan.id
  const index = plan.weeks.indexOf(week)
  const back = isDraft ? '/plan/draft' : '/plan'
  const minutes = week.items.reduce((s, i) => s + (i.kind === 'routine' ? routineMinutes(i) : (i.minutes ?? 0)), 0)

  const fill = async () => {
    setFilling(true)
    setErr(null)
    try {
      const res = await draftPlan(draftRequest(data, [plan.title, plan.goal].filter(Boolean).join(' — '), { fill: { title: week.title, why: week.why } }))
      const fresh = weekFromDraft(res.weeks[0])
      const replace = week.items.length > 0 && confirm('Replace what is in this week with the coach’s items? Cancel keeps yours and adds the coach’s after them.')
      updateWeek(plan.id, week.id, (w) => ({ ...w, title: w.title.trim() || fresh.title, why: w.why.trim() || fresh.why, concept: w.concept ?? fresh.concept, items: replace ? fresh.items : [...w.items, ...fresh.items] }))
      toast(`${fresh.items.length} items from the coach · every one editable`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'The coach could not write it.')
    } finally {
      setFilling(false)
    }
  }

  return (
    <div className="screen">
      <a className="back-link" href={href(back)}>
        <Icon name="back" size={16} /> {isDraft ? 'Draft' : plan.title}
      </a>
      <div className="screen-head">
        <span className="eyebrow">
          Module {index + 1} of {plan.weeks.length}
          {index === plan.current && plan.status === 'active' ? ' · now' : week.done ? ' · done' : ''} · {minutes} min planned
        </span>
        <EditableText as="h1" value={week.title} onSave={(v) => updateWeek(plan.id, week.id, (w) => ({ ...w, title: v || w.title }))} label="Module title" placeholder="Name the module" />
        <EditableText as="p" className="muted" value={week.why} onSave={(v) => updateWeek(plan.id, week.id, (w) => ({ ...w, why: v }))} label="Why this module" placeholder="Why this module? (tap to write)" multiline />
        <ConceptField value={week.concept} onChange={(slug) => updateWeek(plan.id, week.id, (w) => ({ ...w, concept: slug }))} />
      </div>
      {week.concept && <ModuleConcept week={week} data={data} days={[today]} />}

      <section className="stack-sm" aria-label="Items">
        {week.items.length === 0 && (
          <div className="card empty">
            <p>Nothing in this module yet. Add from the library, your gig songs, the Lab, any concept, or ask the coach.</p>
          </div>
        )}
        {week.items.map((it, k) => (
          <ItemEditor key={it.id} plan={plan} week={week} item={it} index={k} count={week.items.length} data={data} open={open === it.id} onToggle={() => setOpen(open === it.id ? null : it.id)} />
        ))}
        <button className="btn block primary" onClick={() => setAdding(true)}>
          <Icon name="plus" size={16} /> Add
        </button>
      </section>

      {adding && (
        <AddSheet
          data={data}
          onClose={() => setAdding(false)}
          onPick={(item) => {
            addItem(plan.id, week.id, item)
            setAdding(false)
            setOpen(item.kind === 'routine' ? item.id : null)
            toast(`Added · ${item.title}`)
          }}
        />
      )}

      <section className="card flat stack-sm" aria-label="This module">
        <div className="row">
          <button
            className="btn grow"
            onClick={() => {
              const w = extendWeek(plan.id, week.id)
              if (w) {
                toast('Added a module after this one')
                navigate(`/plan/week/${w.id}${isDraft ? `?p=${plan.id}` : ''}`)
              }
            }}
          >
            Add a module after this
          </button>
          {!isDraft && plan.status === 'active' && index === plan.current && !week.done && (
            <button
              className="btn grow done-btn"
              onClick={() => {
                finishWeek(plan.id, week.id, today)
                toast('Module done')
                navigate('/plan')
              }}
            >
              <Icon name="check" size={16} /> Done with this module
            </button>
          )}
        </div>
        <button className="btn block" onClick={fill} disabled={filling}>
          {filling ? 'The coach is writing… about a minute' : 'Ask the coach to fill it'}
        </button>
        {err && <p className="small" style={{ color: 'var(--danger, #b4473a)' }}>{err}</p>}
        <p className="small muted">The coach writes from the module’s title and why, your profile and your library. Everything it adds is yours to change.</p>
      </section>
    </div>
  )
}

/** One item: collapsed it is a row; open it shows every field. */
function ItemEditor({ plan, week, item, index, count, data, open, onToggle }: { plan: Plan; week: Week; item: Item; index: number; count: number; data: AppData; open: boolean; onToggle: () => void }) {
  const [refPick, setRefPick] = useState<null | { partId: string | null }>(null)
  const [menu, setMenu] = useState(false)
  const to = itemHref(item)
  const set = (fn: (i: Item) => Item) => updateItem(plan.id, week.id, item.id, fn)
  const isRoutine = item.kind === 'routine'
  const sub = isRoutine ? `${routineMinutes(item)} min · ${(item.parts ?? []).length} parts` : [item.sub, item.minutes ? `${item.minutes} min` : null].filter(Boolean).join(' · ')

  return (
    <div className={`card item-edit${open ? ' open' : ''}${item.done ? ' done' : ''}`}>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <button className={`tick${item.done ? ' on' : ''}`} onClick={() => toggleItemDone(plan.id, week.id, item.id)} aria-pressed={item.done} aria-label={item.done ? `Untick ${item.title}` : `Tick ${item.title}`}>
          <Icon name="check" size={16} />
        </button>
        <button className="grow item-main as-text" onClick={onToggle} aria-expanded={open} style={{ textAlign: 'left' }}>
          <span className="tag">{KIND_NAMES[item.kind]}</span>
          <strong>{item.title}</strong>
          {sub && <span className="small muted">{sub}</span>}
        </button>
        <button className="btn icon sm" aria-label="Item options" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
          <Icon name="menu" size={16} />
        </button>
      </div>
      {menu && (
        <div className="chips wrap" role="menu">
          {to && (
            <a className="chip" href={href(to)}>
              Open
            </a>
          )}
          <button className="chip" disabled={index === 0} onClick={() => moveItem(plan.id, week.id, item.id, -1)}>
            Move up
          </button>
          <button className="chip" disabled={index === count - 1} onClick={() => moveItem(plan.id, week.id, item.id, 1)}>
            Move down
          </button>
          <button className="chip" onClick={() => { deferItem(plan.id, week.id, item.id); toast('Moved to the next module'); setMenu(false) }}>
            Not this module
          </button>
          {!isRoutine && (
            <button className="chip" onClick={() => { setRefPick({ partId: null }); setMenu(false) }}>
              Change what it opens
            </button>
          )}
          <button className="chip" onClick={() => { removeItem(plan.id, week.id, item.id); setMenu(false) }}>
            Remove
          </button>
        </div>
      )}
      {open && (
        <div className="stack-sm item-fields">
          <label className="field">
            <span className="label">Title</span>
            <input className="input" value={item.title} onChange={(e) => set((i) => ({ ...i, title: e.target.value }))} aria-label="Title" />
          </label>
          <label className="field">
            <span className="label">{isRoutine ? 'One line' : 'What to do'}</span>
            <input className="input" value={item.sub ?? ''} onChange={(e) => set((i) => ({ ...i, sub: e.target.value || undefined }))} placeholder="One line, optional" aria-label="What to do" />
          </label>
          <div className="row">
            <label className="field grow">
              <span className="label">Kind</span>
              <select className="input" value={item.kind} onChange={(e) => set((i) => ({ ...i, kind: e.target.value as ItemKind, parts: e.target.value === 'routine' ? (i.parts ?? []) : i.parts }))} aria-label="Kind">
                {ITEM_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {KIND_NAMES[k]}
                  </option>
                ))}
              </select>
            </label>
            {!isRoutine && (
              <label className="field" style={{ width: 110 }}>
                <span className="label">Minutes</span>
                <input className="input mono" type="number" inputMode="numeric" min={1} max={240} value={item.minutes ?? ''} placeholder="—" onChange={(e) => set((i) => ({ ...i, minutes: e.target.value ? Math.max(1, Math.round(Number(e.target.value))) : undefined }))} aria-label="Minutes" />
              </label>
            )}
          </div>
          {!isRoutine && (
            <div className="row-between">
              <span className="small">
                <span className="muted">Opens: </span>
                {refLabel(item.ref, data)}
              </span>
              <span className="row">
                <button className="btn sm" onClick={() => setRefPick({ partId: null })}>
                  Change
                </button>
                {item.ref && (
                  <button className="btn sm ghost" onClick={() => set((i) => ({ ...i, ref: null }))}>
                    Clear
                  </button>
                )}
              </span>
            </div>
          )}
          {isRoutine && <RoutineEditor plan={plan} week={week} item={item} data={data} onPickRef={(partId) => setRefPick({ partId })} />}
        </div>
      )}
      {refPick && (
        <AddSheet
          data={data}
          mode="ref"
          onClose={() => setRefPick(null)}
          onPick={(picked) => {
            if (refPick.partId) updatePart(plan.id, week.id, item.id, refPick.partId, (p) => ({ ...p, ref: picked.ref }))
            else set((i) => ({ ...i, ref: picked.ref, kind: picked.kind === 'routine' ? i.kind : picked.kind }))
            setRefPick(null)
          }}
        />
      )}
    </div>
  )
}

function RoutineEditor({ plan, week, item, data, onPickRef }: { plan: Plan; week: Week; item: Item; data: AppData; onPickRef: (partId: string) => void }) {
  const parts = item.parts ?? []
  const total = routineMinutes(item)
  const [len, setLen] = useState('')
  return (
    <div className="stack-sm routine-edit">
      <div className="row-between">
        <span className="label">Parts · {total} min</span>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            const n = Math.round(Number(len))
            if (n >= 5 && n <= 720 && parts.length) {
              setParts(plan.id, week.id, item.id, scaleRoutine(parts, n))
              setLen('')
            }
          }}
        >
          <input className="input mono" style={{ width: 86 }} type="number" inputMode="numeric" min={5} max={720} placeholder={String(total)} value={len} onChange={(e) => setLen(e.target.value)} aria-label="Whole routine, minutes" />
          <button className="btn sm" type="submit" disabled={!len}>
            Scale
          </button>
        </form>
      </div>
      {parts.map((p, k) => (
        <PartEditor key={p.id} part={p} index={k} count={parts.length} data={data} onChange={(fn) => updatePart(plan.id, week.id, item.id, p.id, fn)} onMove={(d) => movePart(plan.id, week.id, item.id, p.id, d)} onRemove={() => removePart(plan.id, week.id, item.id, p.id)} onPickRef={() => onPickRef(p.id)} />
      ))}
      <button className="btn sm" onClick={() => addPart(plan.id, week.id, item.id)}>
        <Icon name="plus" size={14} /> Add a part
      </button>
    </div>
  )
}

function PartEditor({ part, index, count, data, onChange, onMove, onRemove, onPickRef }: { part: Part; index: number; count: number; data: AppData; onChange: (fn: (p: Part) => Part) => void; onMove: (d: -1 | 1) => void; onRemove: () => void; onPickRef: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={`card flat part-edit${open ? ' open' : ''}`}>
      <div className="row">
        <button className="grow as-text" style={{ textAlign: 'left' }} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <span className="small muted mono">{index + 1}</span> <strong>{part.title}</strong>
          <span className="small muted"> · {part.minutes} min</span>
          {part.sub && <div className="small muted">{part.sub}</div>}
        </button>
        <span className="row" style={{ gap: 2 }}>
          <button className="btn icon sm" aria-label="Move up" disabled={index === 0} onClick={() => onMove(-1)}>
            ↑
          </button>
          <button className="btn icon sm" aria-label="Move down" disabled={index === count - 1} onClick={() => onMove(1)}>
            ↓
          </button>
          <button className="btn icon sm" aria-label="Remove part" onClick={onRemove}>
            <Icon name="close" size={14} />
          </button>
        </span>
      </div>
      {open && (
        <div className="stack-sm">
          <input className="input" value={part.title} onChange={(e) => onChange((p) => ({ ...p, title: e.target.value }))} aria-label="Part title" />
          <input className="input" value={part.sub ?? ''} placeholder="What to do, one line" onChange={(e) => onChange((p) => ({ ...p, sub: e.target.value || undefined }))} aria-label="What to do" />
          <div className="row">
            <label className="field" style={{ width: 100 }}>
              <span className="label">Minutes</span>
              <input className="input mono" type="number" inputMode="numeric" min={1} max={120} value={part.minutes} onChange={(e) => onChange((p) => ({ ...p, minutes: Math.max(1, Math.round(Number(e.target.value) || 1)) }))} aria-label="Minutes" />
            </label>
            <label className="field grow">
              <span className="label">Vamp (chords to loop)</span>
              <input className="input" value={part.vamp ?? ''} placeholder="G7 | G7 | Cmaj7 | Cmaj7" onChange={(e) => onChange((p) => ({ ...p, vamp: e.target.value || null }))} aria-label="Vamp" />
            </label>
            <label className="field" style={{ width: 90 }}>
              <span className="label">BPM</span>
              <input className="input mono" type="number" inputMode="numeric" min={30} max={240} value={part.vampBpm ?? ''} placeholder="80" onChange={(e) => onChange((p) => ({ ...p, vampBpm: e.target.value ? Math.round(Number(e.target.value)) : null }))} aria-label="Vamp tempo" />
            </label>
          </div>
          <div className="row-between">
            <span className="small">
              <span className="muted">Opens: </span>
              {refLabel(part.ref, data)}
            </span>
            <span className="row">
              <button className="btn sm" onClick={onPickRef}>
                Change
              </button>
              {part.ref && (
                <button className="btn sm ghost" onClick={() => onChange((p) => ({ ...p, ref: null }))}>
                  Clear
                </button>
              )}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
