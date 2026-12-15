/**
 * Practice time the app counts on its own.
 *
 * Rule (Clay, Dec 15): time on a learning page counts. After five quiet minutes
 * (no touch, no video playing, no clock running) it is idle until the next touch.
 * The pure parts live here so they can be tested; the DOM listener is in
 * activeTime.ts, the per-day record in the store's `timeLog`.
 */
import { conceptBySlug } from '../content/conceptMap'
import { lessonById } from '../content/lessons'
import { findItem, findPart, unslug } from '../plan/plans'
import type { AppData, Session, TimeLog } from '../store/store'
import type { DayKey } from './dates'

export const IDLE_MS = 5 * 60_000
/** A day counts as practiced with this many counted minutes, even with no logged session. */
export const PRACTICE_DAY_MIN = 10

/**
 * Which learning page a path is, or null when time there is not practice
 * (lists, settings, progress). A generic page (the Lab, a song, a learn-by-ear
 * piece) opened from a plan item carries `pi=<itemId>` and counts on that
 * item instead (Dec 15 plans); pages that are already one thing keep their key.
 */
export function practiceKey(path: string, query?: URLSearchParams | null): string | null {
  const seg = path.split('/').filter(Boolean)
  const pi = query?.get('pi')
  const generic = (key: string) => (pi && /^[A-Za-z0-9_-]{1,60}$/.test(pi) ? `item:${pi}` : key)
  switch (seg[0]) {
    case 'practice':
      return seg[1] === 'exercise' && seg[2] ? `exercise:${seg[2]}` : null
    case 'lessons':
      return seg[1] ? `lesson:${decodeURIComponent(seg[1])}` : null
    case 'concept':
      return seg[1] ? `concept:${decodeURIComponent(seg[1])}` : null
    case 'lab':
      return generic('lab')
    case 'song':
      return generic('song')
    case 'ear':
      return generic('ear')
    case 'gig':
      if (seg[1] === 'song' && seg[2]) return `gig:${seg[2]}`
      if (seg[1] === 'perform') return 'perform'
      return null
    default:
      return null
  }
}

/**
 * Active seconds in one visit from `start` to `end`, given when the player
 * touched it. Arrival counts as a touch. Time counts until `idle` ms after each
 * touch, then stops until the next one, so a three-minute pause counts and a
 * twenty-minute one counts five.
 */
export function activeSeconds(touches: number[], start: number, end: number, idle = IDLE_MS): number {
  let last = start
  let total = 0
  for (const t of [...touches].sort((a, b) => a - b)) {
    if (t < last) continue
    if (t > end) break
    total += Math.min(t - last, idle)
    last = t
  }
  total += Math.min(Math.max(0, end - last), idle)
  return Math.round(total / 1000)
}

const PART_NAMES: Record<string, string> = { triads: 'Chords', arps: 'Arpeggios', concept: 'Concept', application: 'Application' }

export type LabelData = Pick<AppData, 'gig' | 'plans' | 'planDraft'>

export function labelFor(key: string, data: LabelData): string {
  const i = key.indexOf(':')
  const kind = i < 0 ? key : key.slice(0, i)
  const id = i < 0 ? '' : key.slice(i + 1)
  switch (kind) {
    case 'exercise':
      return findPart(data, id)?.part.title ?? PART_NAMES[id] ?? 'Exercise'
    case 'item':
      return findItem(data, id)?.item.title ?? 'Plan item'
    case 'concept':
      return conceptBySlug(id)?.title ?? unslug(id)
    case 'lesson':
      return lessonById(id)?.title ?? 'Lesson'
    case 'gig':
      return data.gig.songs[id]?.title ?? 'Gig song'
    case 'lab':
      return 'Fretboard Lab'
    case 'song':
      return 'Song videos'
    case 'ear':
      return 'Learn by ear'
    case 'perform':
      return 'Gig performance'
    default:
      return key
  }
}

const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0)

/** Counted minutes on a day, by key, from the time log alone. */
export function autoMinutes(log: TimeLog, day: DayKey): { total: number; exercise: number; byKey: Record<string, number> } {
  const row = log[day]
  if (!row) return { total: 0, exercise: 0, byKey: {} }
  const byKey: Record<string, number> = {}
  let secs = 0
  let ex = 0
  for (const [k, s] of Object.entries(row.auto)) {
    byKey[k] = s / 60
    secs += s
    if (k.startsWith('exercise:')) ex += s
  }
  return { total: secs / 60, exercise: ex / 60, byKey }
}

/**
 * The day's practice minutes: everything the app counted, plus whatever a
 * logged session says beyond the exercise pages it was timed on (so a session
 * never counts twice), plus the player's correction. Never below zero.
 */
export function dayMinutes(log: TimeLog, sessions: Session[], day: DayKey): number {
  const auto = autoMinutes(log, day)
  const logged = sum(sessions.filter((s) => s.date === day).map((s) => s.minutes))
  const raw = auto.total + Math.max(0, logged - auto.exercise) + (log[day]?.adjust ?? 0)
  return Math.max(0, Math.round(raw))
}

/** Lines for the day's card: the counted pages, biggest first, with a line for a logged session's extra minutes. */
export function dayLines(log: TimeLog, sessions: Session[], day: DayKey, data: LabelData): { key: string; label: string; minutes: number }[] {
  const auto = autoMinutes(log, day)
  const lines = Object.entries(auto.byKey).map(([key, m]) => ({ key, label: labelFor(key, data), minutes: Math.round(m) }))
  const logged = sum(sessions.filter((s) => s.date === day).map((s) => s.minutes))
  const extra = Math.round(Math.max(0, logged - auto.exercise))
  if (extra > 0) lines.push({ key: 'session', label: 'Logged session', minutes: extra })
  const adjust = log[day]?.adjust ?? 0
  if (adjust !== 0) lines.push({ key: 'adjust', label: 'Your correction', minutes: adjust })
  return lines.filter((l) => l.minutes !== 0).sort((a, b) => b.minutes - a.minutes)
}

/** Days with a logged session or enough counted time to count as practice. */
export function practicedDays(log: TimeLog, sessions: Session[]): Set<DayKey> {
  const days = new Set<DayKey>()
  for (const s of sessions) days.add(s.date)
  for (const d of Object.keys(log) as DayKey[]) if (dayMinutes(log, sessions, d) >= PRACTICE_DAY_MIN) days.add(d)
  return days
}
