/**
 * The concept page route (Dec 18): one concept, written in layers that are the
 * same for every player. The coach writes the layers asked for; everything is
 * checked here before it reaches the app: Lab presets against the vocabulary,
 * progressions as chord symbols the vamp can loop, sizes capped, duplicates
 * dropped. The app stores the result per concept and shows it in order.
 */
import { ask } from './claude.js'
import { cleanLabQuery } from './lab-vocab.js'
import { conceptSystem, conceptUser } from './prompts.js'
import { ConceptWriteSchema, type ConceptRequest, type ConceptWrite } from './schemas.js'

const CHORD = /^[A-G](#|b|♯|♭)?[^|\s]*$/
const trim = (s: string | null | undefined, max: number) => (s ?? '').trim().slice(0, max)
const bpm = (b: number | null | undefined) => (b && b >= 40 && b <= 200 ? Math.round(b) : null)

/** "C6 | C#dim7 | Dm7 G7" → the same, tidied; null when any bar is not chord symbols or the form is empty or too long. */
export function cleanProgression(p: string | null | undefined): string | null {
  if (!p) return null
  const bars = p
    .replace(/♯/g, '#')
    .replace(/♭/g, 'b')
    .split('|')
    .map((b) => b.trim().split(/[\s,]+/).filter(Boolean))
    .filter((b) => b.length)
  if (!bars.length || bars.length > 16) return null
  if (!bars.every((b) => b.length <= 2 && b.every((c) => CHORD.test(c)))) return null
  return bars.map((b) => b.join(' ')).join(' | ')
}

/** Drops what cannot be stood behind and caps every list; pure, so it is tested without the AI. */
export function cleanConceptWrite(out: ConceptWrite, req: Pick<ConceptRequest, 'title' | 'layers'>): ConceptWrite {
  const want = new Set(req.layers)
  const seen = new Set<string>()
  const cases = (out.cases ?? [])
    .map((c) => ({ ...c, title: trim(c.title, 120), artist: trim(c.artist, 120), where: trim(c.where, 160), what: trim(c.what, 300), genre: trim(c.genre, 40) || null }))
    .filter((c) => {
      const k = `${c.title}|${c.artist}`.toLowerCase()
      if (!c.title || seen.has(k)) return false
      seen.add(k)
      return true
    })
    .slice(0, 8)
  return {
    title: trim(out.title, 80) || req.title,
    group: out.group,
    head: want.has('head') && out.head ? { line: trim(out.head.line, 300), bullets: out.head.bullets.map((b) => trim(b, 240)).filter(Boolean).slice(0, 8) } : null,
    shapes: want.has('shapes')
      ? (out.shapes ?? [])
          .map((s) => ({ label: trim(s.label, 100), lab: cleanLabQuery(s.lab), note: trim(s.note, 200) || null }))
          .filter((s) => s.label && s.lab)
          .slice(0, 6)
      : null,
    uses: want.has('uses')
      ? (out.uses ?? [])
          .map((u) => ({ title: trim(u.title, 100), genre: trim(u.genre, 40) || null, progression: cleanProgression(u.progression) ?? '', bpm: bpm(u.bpm), what: trim(u.what, 300), lab: cleanLabQuery(u.lab) }))
          .filter((u) => u.title && u.progression)
          .slice(0, 6)
      : null,
    cases: want.has('cases') ? cases : null,
    backing: want.has('backing')
      ? (out.backing ?? [])
          .map((b) => ({ form: trim(b.form, 80), progression: cleanProgression(b.progression) ?? '', bpm: bpm(b.bpm), task: trim(b.task, 240) }))
          .filter((b) => b.form && b.progression)
          .slice(0, 3)
      : null,
  }
}

export async function writeConcept(req: ConceptRequest): Promise<ConceptWrite> {
  // A full page is 2–4k tokens of JSON; thinking counts against the budget too.
  const out = await ask({ system: conceptSystem(), user: conceptUser(req), schema: ConceptWriteSchema, effort: 'medium', maxTokens: 16_000, fast: true })
  return cleanConceptWrite(out, req)
}
