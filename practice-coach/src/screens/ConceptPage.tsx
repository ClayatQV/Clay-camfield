import { useState } from 'react'
import { Icon } from '../components/Icon'
import { InlineLab } from '../components/InlineLab'
import { toast } from '../components/Toast'
import { VampPlayer } from '../components/VampPlayer'
import { conceptBySlug, conceptLabLinks, groupLabel } from '../content/conceptMap'
import { LESSONS } from '../content/lessons'
import { href } from '../lib/router'
import { vampFor } from '../lib/vamp'
import { addItem, newItem } from '../plan/edit'
import { activePlanOf, conceptRef, currentWeek, unslug } from '../plan/plans'
import { useData } from '../store/store'

/**
 * A concept page, phase 1: the seed's one line, its Lab presets inline, the
 * Library lessons that show it, a vamp to loop. The coach-written page (a
 * short lecture, licks, where it goes) is the next phase; time here already
 * counts under `concept:<slug>`.
 */
export function ConceptPage({ slug }: { slug: string }) {
  const data = useData()
  const seed = conceptBySlug(slug)
  const title = seed?.title ?? unslug(slug)
  const links = seed ? conceptLabLinks(seed) : []
  const [open, setOpen] = useState<number | null>(links.length ? 0 : null)
  const words = title
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3)
  const lessons = LESSONS.filter((l) => (data.lessonState[l.id]?.status ?? l.status) !== 'rejected' && (seed?.lessons?.includes(l.id) || l.concepts.some((c) => words.some((w) => c.toLowerCase().includes(w)))))
  const plan = activePlanOf(data)
  const week = currentWeek(plan)
  const already = week?.items.some((i) => i.ref === conceptRef(slug))
  const vamp = seed?.vamp ? vampFor(seed.vamp) : []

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
    <div className="screen">
      <a className="back-link" href={href('/practice')}>
        <Icon name="back" size={20} /> Practice
      </a>
      <div className="screen-head">
        <span className="eyebrow">{seed ? groupLabel(seed.group) : 'Concept'}</span>
        <h1>{title}</h1>
        {seed ? <p className="muted">{seed.sub}</p> : <p className="muted">Not on the map yet. Work it here with the Lab and the Library; the coach's page for it comes with the next pass.</p>}
      </div>

      {plan && week && (
        <div className="row">
          {already ? (
            <span className="pill">
              <Icon name="check" size={14} /> In this module
            </span>
          ) : (
            <button
              className="btn sm"
              onClick={() => {
                addItem(plan.id, week.id, newItem('concept', title, conceptRef(slug), { sub: seed?.sub, minutes: 15 }))
                toast(`Added to ${week.title}`)
              }}
            >
              <Icon name="plus" size={14} /> Add to this module
            </button>
          )}
          <a className="btn sm ghost" href={href(`/plan/start?concept=${encodeURIComponent(slug)}`)}>
            Plan a module on this
          </a>
        </div>
      )}

      {links.length > 0 && (
        <section className="card">
          <h2>In the Lab</h2>
          <div className="chips wrap" role="group" aria-label="Lab presets">
            {links.map((l, i) => (
              <button key={l.query} className="chip" aria-pressed={open === i} onClick={() => setOpen(open === i ? null : i)}>
                {l.label}
              </button>
            ))}
          </div>
          {open !== null && links[open] && <InlineLab labUrl={`/lab?${links[open].query}`} label={links[open].label} onClose={() => setOpen(null)} />}
        </section>
      )}

      {vamp.length > 0 && <VampPlayer initial={vamp} bpm={80} label={`Loop it · ${vamp.map((b) => b.chord.symbol).join(' ')}`} />}

      {lessons.length > 0 && (
        <section className="card">
          <h2>In the Library</h2>
          <div className="stack-sm">
            {lessons.map((l) => (
              <a key={l.id} className="link-row as-button" href={href(`/lessons/${l.id}`)}>
                <Icon name="lessons" size={18} />
                <span className="grow">
                  <strong>{l.title}</strong> <span className="small muted">· {l.artist}</span>
                </span>
                <span aria-hidden>›</span>
              </a>
            ))}
          </div>
        </section>
      )}

      <section className="card flat">
        <p className="small muted">Coming next for every concept: a short page written by the coach when you first open it (what it is, what it resolves to, where it goes), licks you can hear, and the transcription that uses it. Until then this page is the Lab and the Library, and the time counts.</p>
      </section>
    </div>
  )
}
