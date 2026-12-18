import { useState } from 'react'
import { LAYER_SLOTS, type Slot } from '../ai/concepts'
import { conceptBySlug, CONCEPTS } from '../content/conceptMap'
import type { DayKey } from '../lib/dates'
import { href } from '../lib/router'
import { slugify, unslug, type Week } from '../plan/plans'
import type { AppData } from '../store/store'

/** The words for a module's concept: the written page's title, else the seed's, else the slug. */
export function conceptTitle(data: Pick<AppData, 'concepts'>, slug: string): string {
  return data.concepts[slug]?.title ?? conceptBySlug(slug)?.title ?? unslug(slug)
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
 * first line, the six layers as chips that open the page at that layer, and
 * the minutes spent on the page. One component so the screens never drift.
 */
export function ModuleConcept({ week, data, days, compact = false }: { week: Week; data: AppData; days: DayKey[]; compact?: boolean }) {
  const slug = week.concept
  if (!slug) return null
  const page = data.concepts[slug]
  const title = conceptTitle(data, slug)
  const line = page?.head?.line ?? conceptBySlug(slug)?.sub ?? null
  const hidden = new Set<Slot>(page?.hidden ?? [])
  const mins = conceptMinutes(data.timeLog, slug, days)
  const written = page ? LAYER_SLOTS.filter((s) => s.id !== 'licks' && page.writtenAt[s.id]).length : 0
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
      <div className="chips wrap layer-chips" aria-label="Layers">
        {LAYER_SLOTS.map((s) => (
          <a key={s.id} className={`chip${hidden.has(s.id) ? ' folded' : ''}`} href={href(`/concept/${encodeURIComponent(slug)}?layer=${s.id}`)}>
            <span className="layer-num">{s.n}</span> {s.title}
          </a>
        ))}
      </div>
      {!compact && (
        <span className="small muted">
          {page ? (written === 5 ? 'Page written' : `${written} of 5 layers written`) : 'The coach writes the page when it first opens'}
          {mins ? ` · ${mins} min on it` : ''}
        </span>
      )}
    </div>
  )
}

/**
 * The editor's field for a module's concept: type any concept on guitar (the
 * page is written for any slug) or pick one from the map; clear it to have a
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
