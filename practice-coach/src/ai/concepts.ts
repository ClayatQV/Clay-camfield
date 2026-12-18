/**
 * Concept pages (Dec 18): what to ask the coach for, and how the answer is
 * kept. A page is written once per concept and stored; any layer can be
 * rewritten alone with a note; layers the player folds away stay folded.
 */
import type { ConceptLayer, ConceptRequest, ConceptWrite } from '../../api/_lib/schemas'
import { CONCEPT_LAYERS } from '../../api/_lib/schemas'
import { findTranscription } from '../../api/_lib/transcriptions'
import { LESSONS } from '../content/lessons'
import { earRef, songRef } from '../plan/plans'
import { getData, update, type AppData, type ConceptPage } from '../store/store'

export const ALL_LAYERS: ConceptLayer[] = [...CONCEPT_LAYERS]

/** The six layers as the player sees them, in order; 'licks' has no coach layer yet (step 2). */
export type Slot = ConceptLayer | 'licks'
export const LAYER_SLOTS: { id: Slot; n: number; title: string }[] = [
  { id: 'head', n: 0, title: 'What it is' },
  { id: 'shapes', n: 1, title: 'Under the fingers' },
  { id: 'uses', n: 2, title: 'Comping use cases' },
  { id: 'licks', n: 3, title: 'Licks' },
  { id: 'cases', n: 4, title: 'On the record' },
  { id: 'backing', n: 5, title: 'Apply it' },
]

/** The player's genres from the assessment, best first; empty when there is none. */
export function playerGenres(data: AppData): string[] {
  const g = data.ai.result?.taste.genres ?? []
  return [...g].sort((a, b) => a.rank - b.rank).map((x) => x.name).slice(0, 4)
}

export function conceptRequest(slug: string, title: string, layers: ConceptLayer[], note: string | null, data: AppData = getData()): ConceptRequest {
  const existing = data.concepts[slug]
  return {
    slug,
    title,
    layers,
    genres: playerGenres(data),
    note,
    existing: existing ? { title: existing.title, group: existing.group, head: existing.head, shapes: existing.shapes, uses: existing.uses, cases: existing.cases, backing: existing.backing } : null,
    library: LESSONS.map((l) => ({ id: l.id, title: l.title, artist: l.artist, concepts: l.concepts })),
  }
}

/** Keep the layers the coach just wrote; the others stay as they were. */
export function saveConceptLayers(slug: string, layers: ConceptLayer[], out: ConceptWrite) {
  const now = new Date().toISOString()
  update((d) => {
    const prev: ConceptPage = d.concepts[slug] ?? { slug, title: out.title, group: out.group, head: null, shapes: null, uses: null, cases: null, backing: null, writtenAt: {}, hidden: [] }
    const next: ConceptPage = { ...prev, title: out.title || prev.title, group: out.group || prev.group, writtenAt: { ...prev.writtenAt } }
    for (const k of layers) {
      ;(next as Record<ConceptLayer, unknown>)[k] = out[k]
      next.writtenAt[k] = now
    }
    return { ...d, concepts: { ...d.concepts, [slug]: next } }
  })
}

/** Fold a layer away (or back): the player's "skip", remembered per concept. */
export function toggleConceptLayer(slug: string, layer: ConceptLayer | 'licks') {
  update((d) => {
    const c = d.concepts[slug]
    if (!c) return d
    const hidden = c.hidden as (ConceptLayer | 'licks')[]
    const next = hidden.includes(layer) ? hidden.filter((x) => x !== layer) : [...hidden, layer]
    return { ...d, concepts: { ...d.concepts, [slug]: { ...c, hidden: next as ConceptLayer[] } } }
  })
}

export function forgetConcept(slug: string) {
  update((d) => {
    const { [slug]: _gone, ...rest } = d.concepts
    return { ...d, concepts: rest }
  })
}

/** Where a case study opens: the library lesson when the recording is one of ours, else the ear or song page. */
export function caseRef(c: { title: string; artist: string; how: 'transcription' | 'ear' | null }): string {
  const t = findTranscription(c.title, c.artist)
  const lesson = t && LESSONS.find((l) => l.id === t.id || l.youtubeId === t.youtubeId)
  if (lesson) return `lesson:${lesson.id}`
  return c.how === 'ear' ? earRef(c.title, c.artist) : songRef(c.title, c.artist)
}
