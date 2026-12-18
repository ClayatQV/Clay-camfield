import { useState } from 'react'
import { lessonFor } from '../content/concepts/diminished'
import { STEPS } from '../content/steps'
import { conceptBySlug, CONCEPTS } from '../content/conceptMap'
import type { DayKey } from '../lib/dates'
import { href } from '../lib/router'
import { slugify, unslug, type Week } from '../plan/plans'
import type { AppData } from '../store/store'

/** The words for a module's concept: the generated lesson's title, else the seed's, else the slug. */
export function conceptTitle(_data: unknown, slug: string): string {
  return lessonFor(slug)?.title ?? conceptBySlug(slug)?.title ?? unslug(slug)
}

/** Minutes on a concept page over the given days. */
export function conceptMinutes(log: AppData['timeLog'], slug: string, days: DayKey[]): number {
  let secs = 0
  for (const d of days) secs += log[d]?.auto[`concept:${slug}`] ?? 0
  return Math.round(secs / 60)
}

/**
 * A module IS one concept page (Clay, Dec 18: "merge them"). This card is the
 * module's face on Today, the Plan face and the draft: the concept's name and
 * its rule, the six steps as chips that open the page at that step, and
 * the minutes spent on the page. One component so the screens never drift.
 */
export function ModuleConcept({ week, data, days, compact = false }: { week: Week; data: AppData; days: DayKey[]; compact?: boolean }) {
  const slug = week.concept
  if (!slug) return null
  const lesson = lessonFor(slug)
  const title = conceptTitle(data, slug)
  const line = lesson?.rule.line ?? conceptBySlug(slug)?.sub ?? null
  const prog = data.lesson[slug]
  const done = new Set<string>([...(prog?.done ?? []), ...(prog?.skipped ?? [])])
  const skipped = new Set<string>(prog?.skipped ?? [])
  const mins = conceptMinutes(data.timeLog, slug, days)
  return (
    <div className="module-concept">
      <a className="module-concept-head" href={href(`/concept/${encodeURIComponent(slug)}`)}>
        <span className="grow" style={{ minWidth: 0 }}>
          <span className="small muted">The concept</span>
          <strong>{title}</strong>
          {!compact && line && <span className="small muted">{line}</span>}
        </span>
        <span className="muted" aria-hidden>›</span>
      </a>
      {lesson && (
        <div className="chips wrap layer-chips" aria-label="Steps">
          {STEPS.map((s) => (
            <a key={s.id} className={`chip${skipped.has(s.id) ? ' folded' : done.has(s.id) ? ' on' : ''}`} href={href(`/concept/${encodeURIComponent(slug)}?step=${s.id}`)}>
              <span className="layer-num">{s.n}</span> {s.title}
            </a>
          ))}
        </div>
      )}
      {!compact && (
        <span className="small muted">
          {lesson ? `${done.size} of ${STEPS.length} steps` : 'Lesson not written yet · the Lab shapes are on the page'}
          {mins ? ` · ${mins} min on it` : ''}
        </span>
      )}
    </div>
  )
}

/**
 * The editor's field for a module's concept: type any concept on guitar (the
 * page shows the engine's shapes for any slug) or pick one from the map; clear it to have a
 * module that is only its items.
 */
export function ConceptField({ value, onChange }: { value: string | null; onChange: (slug: string | null) => void }) {
  const [editing, setEditing] = useState(false)
  const [q, setQ] = useState('')
  const matches = q.trim().length > 1 ? CONCEPTS.filter((c) => c.title.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : []
  const set = (text: string) => {
    const slug = slugify(text)
    if (slug) onChange(slug)
    setQ('')
    setEditing(false)
  }
  if (!editing) {
    return (
      <div className="row wrap" style={{ alignItems: 'center' }}>
        <span className="small muted">Concept:</span>
        <button className="chip" onClick={() => setEditing(true)} aria-label="Change the concept">
          {value ? (conceptBySlug(value)?.title ?? unslug(value)) : 'none · tap to set one'}
        </button>
        {value && (
          <a className="chip" href={href(`/concept/${encodeURIComponent(value)}`)}>
            Open the page
          </a>
        )}
      </div>
    )
  }
  return (
    <div className="stack-sm">
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          if (q.trim()) set(q)
        }}
      >
        <input className="input grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Any concept: “tritone substitution”, “sweep picking”…" aria-label="Concept" autoFocus />
        <button className="btn sm" type="submit" disabled={!q.trim()}>
          Set
        </button>
      </form>
      {matches.length > 0 && (
        <div className="chips wrap">
          {matches.map((c) => (
            <button key={c.slug} type="button" className="chip" onClick={() => set(c.slug)}>
              {c.title}
            </button>
          ))}
        </div>
      )}
      <div className="row">
        {value && (
          <button type="button" className="btn sm ghost" onClick={() => { onChange(null); setEditing(false) }}>
            No concept on this module
          </button>
        )}
        <button type="button" className="btn sm ghost" onClick={() => setEditing(false)}>
          Cancel
        </button>
      </div>
    </div>
  )
}
