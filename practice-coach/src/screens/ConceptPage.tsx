import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { ConceptLayer } from '../../api/_lib/schemas'
import { writeConceptPage } from '../ai/client'
import { ALL_LAYERS, caseRef, conceptRequest, LAYER_SLOTS, saveConceptLayers, toggleConceptLayer, type Slot } from '../ai/concepts'
import { useAiStatus } from '../ai/hooks'
import { Icon } from '../components/Icon'
import { InlineLab } from '../components/InlineLab'
import { toast } from '../components/Toast'
import { VampPlayer } from '../components/VampPlayer'
import { conceptBySlug, conceptLabLinks, groupLabel } from '../content/conceptMap'
import { LESSONS } from '../content/lessons'
import { href } from '../lib/router'
import { parseVamp } from '../lib/vamp'
import { addItem, finishWeek, newItem, updateWeek } from '../plan/edit'
import { activePlanOf, conceptRef, currentWeek, refHref, unslug } from '../plan/plans'
import { useToday } from '../lib/hooks'
import { ItemRows } from './plan/ItemRows'
import { useData, type ConceptPage as Page } from '../store/store'

/**
 * A concept page (Dec 18, the MVP module): one concept, the same for every
 * player, in six layers from the ground up, every layer foldable: 0 what it
 * is, 1 the shapes under the fingers (Lab), 2 comping use cases you can loop,
 * 3 licks (the tab renderer comes next), 4 case-study recordings, 5 a
 * backing form to apply it over. The coach writes the layers on first open
 * and stores them; any layer can be rewritten alone with a note. Time here
 * counts under `concept:<slug>`.
 */
const SLOTS = LAYER_SLOTS

export function ConceptPage({ slug, query }: { slug: string; query?: URLSearchParams }) {
  const data = useData()
  const st = useAiStatus()
  const seed = conceptBySlug(slug)
  const page: Page | undefined = data.concepts[slug]
  const title = page?.title ?? seed?.title ?? unslug(slug)
  const group = page?.group ?? seed?.group
  const canWrite = st.configured && st.hasPasscode
  const [busy, setBusy] = useState<ConceptLayer[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const tried = useRef(false)

  async function write(layers: ConceptLayer[], note: string | null = null) {
    if (busy) return
    setBusy(layers)
    setErr(null)
    try {
      const out = await writeConceptPage(conceptRequest(slug, title, layers, note))
      saveConceptLayers(slug, layers, out)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'The coach could not write this page.')
    } finally {
      setBusy(null)
    }
  }

  // First open: write the whole page once. A page that exists is never rewritten by itself.
  useEffect(() => {
    if (!slug || page || !canWrite || tried.current) return
    tried.current = true
    void write(ALL_LAYERS)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, page, canWrite])

  const today = useToday()
  const plan = activePlanOf(data)
  const week = currentWeek(plan)
  const isModule = !!week && week.concept === slug
  const already = isModule || !!week?.items.some((i) => i.ref === conceptRef(slug))

  // Opened at a layer (the module card's chips): scroll there once the page has rendered,
  // and again when the coach's text lands and the layout shifts.
  const layer = query?.get('layer') ?? null
  const written = page ? Object.keys(page.writtenAt).length : 0
  useEffect(() => {
    if (!layer) return
    const t = window.setTimeout(() => document.getElementById(`layer-${layer}`)?.scrollIntoView({ block: 'start' }), 80)
    return () => window.clearTimeout(t)
  }, [layer, slug, written])
  const words = title
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3)
  const lessons = LESSONS.filter((l) => (data.lessonState[l.id]?.status ?? l.status) !== 'rejected' && (seed?.lessons?.includes(l.id) || l.concepts.some((c) => words.some((w) => c.toLowerCase().includes(w)))))
  const hidden = new Set<Slot>(page?.hidden ?? [])
  const jump = (id: Slot) => document.getElementById(`layer-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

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

  // Before the coach has written anything, the seed's presets stand in for layer 1.
  const shapes = page?.shapes?.length ? page.shapes : seed ? conceptLabLinks(seed).map((l) => ({ label: l.label, lab: l.query, note: null })) : []
  const writingAll = !!busy && busy.length === ALL_LAYERS.length

  return (
    <div className="screen concept">
      <a className="back-link" href={href('/practice')}>
        <Icon name="back" size={20} /> Practice
      </a>
      <div className="screen-head">
        <span className="eyebrow">{group ? groupLabel(group) : 'Concept'}</span>
        <h1>{title}</h1>
        {page?.head ? <p className="lede">{page.head.line}</p> : seed ? <p className="muted">{seed.sub}</p> : null}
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
          {week.items.length > 0 ? (
            <ItemRows plan={plan} week={week} data={data} days={[today]} today={today} />
          ) : (
            <p className="small muted">The page is the module. Add a routine, a song or a done-when note under Edit if you want more on it.</p>
          )}
          <button
            className="btn sm done-btn"
            onClick={() => {
              finishWeek(plan.id, week.id, today)
              toast('Module done')
            }}
          >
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
            <button
              className="btn sm"
              onClick={() => {
                addItem(plan.id, week.id, newItem('concept', title, conceptRef(slug), { sub: page?.head?.line ?? seed?.sub, minutes: 15 }))
                toast(`Added to ${week.title}`)
              }}
            >
              <Icon name="plus" size={14} /> Add to this module
            </button>
          )
        )}
        <a className="btn sm ghost" href={href(`/plan/start?concept=${encodeURIComponent(slug)}`)}>
          Plan a module on this
        </a>
      </div>

      {writingAll && (
        <div className="card ai-thinking" role="status">
          <span className="ai-dots" aria-hidden />
          <div>
            <strong>The coach is writing this page.</strong>
            <div className="small muted">What it is, the shapes, the use cases, the recordings, a form to apply it over. About a minute.</div>
          </div>
        </div>
      )}
      {!page && !canWrite && !st.loading && (
        <div className="card flat">
          <p className="small muted">The coach writes this page the first time it opens, once the AI coach is set up (Settings). Until then: the Lab presets below and the Library.</p>
        </div>
      )}
      {err && (
        <div className="card">
          <p className="small" style={{ color: 'var(--red)' }}>{err}</p>
          <button className="btn sm" onClick={() => void write(page ? ALL_LAYERS.filter((k) => !page.writtenAt[k]) : ALL_LAYERS)}>
            Try again
          </button>
        </div>
      )}

      <nav className="layer-nav" aria-label="Layers">
        {SLOTS.map((s) => (
          <button key={s.id} className={`chip${hidden.has(s.id) ? ' folded' : ''}`} onClick={() => jump(s.id)}>
            <span className="layer-num">{s.n}</span> {s.title}
          </button>
        ))}
      </nav>

      <Layer slot={SLOTS[0]} hidden={hidden.has('head')} page={page} slug={slug} busy={busy} onWrite={write} empty={!page?.head}>
        {page?.head && (
          <ul className="bullets">
            {page.head.bullets.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        )}
      </Layer>

      <Layer slot={SLOTS[1]} hidden={hidden.has('shapes')} page={page} slug={slug} busy={busy} onWrite={write} empty={!shapes.length}>
        <Shapes shapes={shapes} />
      </Layer>

      <Layer slot={SLOTS[2]} hidden={hidden.has('uses')} page={page} slug={slug} busy={busy} onWrite={write} empty={!page?.uses?.length}>
        {page?.uses && <Uses uses={page.uses} />}
      </Layer>

      <Layer slot={SLOTS[3]} hidden={hidden.has('licks')} page={page} slug={slug} busy={busy} onWrite={write} empty={false} fixed>
        <p className="small muted">Two-bar licks as tabs you can hear, a few per genre, each with the recording it comes from. The tab renderer is the next build; the case studies below carry the lines until then.</p>
      </Layer>

      <Layer slot={SLOTS[4]} hidden={hidden.has('cases')} page={page} slug={slug} busy={busy} onWrite={write} empty={!page?.cases?.length && !lessons.length}>
        <Cases cases={page?.cases ?? []} lessons={lessons.map((l) => ({ id: l.id, title: l.title, artist: l.artist }))} />
      </Layer>

      <Layer slot={SLOTS[5]} hidden={hidden.has('backing')} page={page} slug={slug} busy={busy} onWrite={write} empty={!page?.backing?.length}>
        {page?.backing && <Backing forms={page.backing} />}
      </Layer>
    </div>
  )
}

/* ---------------- one layer: a numbered card you can fold, and rewrite with a note ---------------- */

function Layer({ slot, hidden, page, slug, busy, onWrite, empty, fixed, children }: { slot: { id: Slot; n: number; title: string }; hidden: boolean; page: Page | undefined; slug: string; busy: ConceptLayer[] | null; onWrite: (layers: ConceptLayer[], note: string | null) => Promise<void>; empty: boolean; fixed?: boolean; children: ReactNode }) {
  const [redo, setRedo] = useState(false)
  const [note, setNote] = useState('')
  const writing = !!busy && slot.id !== 'licks' && busy.includes(slot.id)
  const canFold = !!page
  return (
    <section id={`layer-${slot.id}`} className={`card layer${hidden ? ' folded' : ''}`} aria-labelledby={`layer-${slot.id}-h`}>
      <div className="row-between layer-head">
        <h2 id={`layer-${slot.id}-h`}>
          <span className="layer-num">{slot.n}</span> {slot.title}
        </h2>
        <div className="row">
          {!fixed && page && !hidden && (
            <button className="btn sm ghost" aria-label={`Rewrite ${slot.title}`} onClick={() => setRedo(!redo)} disabled={writing}>
              <Icon name="reset" size={14} /> {writing ? 'Writing…' : 'Rewrite'}
            </button>
          )}
          {canFold && (
            <button className="btn sm ghost" onClick={() => toggleConceptLayer(slug, slot.id)} aria-pressed={hidden} aria-label={hidden ? `Show ${slot.title}` : `Skip ${slot.title}`}>
              {hidden ? 'Show' : 'Skip'}
            </button>
          )}
        </div>
      </div>
      {!hidden && redo && (
        <form
          className="row layer-redo"
          onSubmit={(e) => {
            e.preventDefault()
            setRedo(false)
            void onWrite([slot.id as ConceptLayer], note.trim() || null)
            setNote('')
          }}
        >
          <input className="input grow" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tell the coach what to change (optional)" aria-label="Note for the rewrite" />
          <button className="btn sm primary" type="submit">
            Rewrite
          </button>
        </form>
      )}
      {!hidden && (writing && empty ? <p className="small muted">Writing…</p> : empty ? <p className="small muted">Nothing here yet.</p> : children)}
    </section>
  )
}

function Shapes({ shapes }: { shapes: { label: string; lab: string | null; note: string | null }[] }) {
  const [open, setOpen] = useState<number | null>(null)
  const list = shapes.filter((s) => s.lab)
  return (
    <>
      <div className="chips wrap" role="group" aria-label="Lab presets">
        {list.map((s, i) => (
          <button key={s.lab! + i} className="chip" aria-pressed={open === i} onClick={() => setOpen(open === i ? null : i)}>
            {s.label}
          </button>
        ))}
      </div>
      {open !== null && list[open] && (
        <>
          {list[open].note && <p className="small muted">{list[open].note}</p>}
          <InlineLab labUrl={`/lab?${list[open].lab}`} label={list[open].label} onClose={() => setOpen(null)} />
        </>
      )}
    </>
  )
}

function Uses({ uses }: { uses: NonNullable<Page['uses']> }) {
  const [open, setOpen] = useState<number | null>(0)
  const [lab, setLab] = useState(false)
  return (
    <div className="stack-sm">
      {uses.map((u, i) => (
        <div key={i} className={`use${open === i ? ' open' : ''}`}>
          <button className="link-row as-button" onClick={() => { setOpen(open === i ? null : i); setLab(false) }} aria-expanded={open === i}>
            <span className="grow">
              <strong>{u.title}</strong>
              {u.genre && <span className="small muted"> · {u.genre}</span>}
              <div className="small mono muted">{u.progression}</div>
            </span>
            <span aria-hidden>{open === i ? '–' : '+'}</span>
          </button>
          {open === i && (
            <div className="use-body">
              <p className="small">{u.what}</p>
              <VampPlayer key={u.progression} initial={parseVamp(u.progression)} bpm={u.bpm ?? 80} label={`Loop it · ${u.progression}`} />
              {u.lab && (
                <>
                  <button className="chip" aria-pressed={lab} onClick={() => setLab(!lab)}>
                    Voicings in the Lab
                  </button>
                  {lab && <InlineLab labUrl={`/lab?${u.lab}`} label={u.title} onClose={() => setLab(false)} />}
                </>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function Cases({ cases, lessons }: { cases: NonNullable<Page['cases']>; lessons: { id: string; title: string; artist: string }[] }) {
  const covered = new Set(cases.map((c) => caseRef(c)))
  const extra = lessons.filter((l) => !covered.has(`lesson:${l.id}`))
  return (
    <div className="stack-sm">
      {cases.map((c, i) => {
        const ref = caseRef(c)
        const to = refHref(ref)
        return (
          <div key={i} className="case">
            <div className="row-between">
              <div className="grow">
                <strong>{c.title}</strong> <span className="small muted">· {c.artist}</span>
                {c.genre && <span className="small muted"> · {c.genre}</span>}
              </div>
              {to && (
                <a className="btn sm" href={href(to)}>
                  {ref.startsWith('lesson:') ? 'Open the tabs' : c.how === 'ear' ? 'By ear' : 'Find the video'}
                </a>
              )}
            </div>
            <div className="small">
              <span className="pill">{c.where}</span> {c.what}
            </div>
          </div>
        )
      })}
      {extra.length > 0 && (
        <>
          <p className="small muted">In the Library</p>
          {extra.map((l) => (
            <a key={l.id} className="link-row as-button" href={href(`/lessons/${l.id}`)}>
              <Icon name="lessons" size={18} />
              <span className="grow">
                <strong>{l.title}</strong> <span className="small muted">· {l.artist}</span>
              </span>
              <span aria-hidden>›</span>
            </a>
          ))}
        </>
      )}
    </div>
  )
}

function Backing({ forms }: { forms: NonNullable<Page['backing']> }) {
  const [open, setOpen] = useState(0)
  return (
    <div className="stack-sm">
      {forms.length > 1 && (
        <div className="chips wrap" role="group" aria-label="Forms">
          {forms.map((f, i) => (
            <button key={i} className="chip" aria-pressed={open === i} onClick={() => setOpen(i)}>
              {f.form}
            </button>
          ))}
        </div>
      )}
      {forms[open] && (
        <>
          <p className="small">
            <strong>{forms[open].form}.</strong> {forms[open].task}
          </p>
          <VampPlayer key={forms[open].progression} initial={parseVamp(forms[open].progression)} bpm={forms[open].bpm ?? 90} label={`Backing · ${forms[open].progression}`} />
        </>
      )}
    </div>
  )
}
