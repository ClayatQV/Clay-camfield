/**
 * Today's session: timers, checks, finishing. All state lives in the store's
 * draft. Since Dec 15 a session runs a routine item's own parts (any ids), so
 * every function here works on whatever part ids the draft holds.
 */
import type { StepId } from '../content/steps'
import type { PartId } from '../content/types'
import { todayKey, type DayKey } from '../lib/dates'
import { emptyParts, getData, update, zeroElapsed, type Draft, type LabMode, type LengthMode, type Session } from './store'
import { logEvent } from '../lib/events'
import { findPart } from '../plan/plans'

export function newDraft(date: DayKey, lengthMode: LengthMode, routineId: string | null = null): Draft {
  return { date, lengthMode, routineId, elapsed: zeroElapsed(), running: null, startedAt: null, done: emptyParts(), note: '' }
}

/** The part ids a draft knows about (timed, checked or running). */
export function draftParts(d: Draft | null): PartId[] {
  if (!d) return []
  const ids = new Set<string>([...Object.keys(d.elapsed), ...Object.keys(d.done)])
  if (d.running) ids.add(d.running)
  return [...ids]
}

export function draftHasContent(d: Draft | null): boolean {
  if (!d) return false
  return d.running !== null || draftParts(d).some((p) => (d.elapsed[p] ?? 0) >= 1 || d.done[p]) || !!d.note.trim()
}

/** Seconds on a part's clock, including the running stretch. */
export function elapsedOf(d: Draft | null, p: PartId, now = Date.now()): number {
  if (!d) return 0
  const run = d.running === p && d.startedAt ? Math.max(0, (now - d.startedAt) / 1000) : 0
  return (d.elapsed[p] ?? 0) + run
}

export function totalElapsed(d: Draft | null, now = Date.now()): number {
  return draftParts(d).reduce((s, p) => s + elapsedOf(d, p, now), 0)
}

/** Stop the running clock, folding its time into elapsed. */
function settle(d: Draft, now = Date.now()): Draft {
  if (!d.running || !d.startedAt) return { ...d, running: null, startedAt: null }
  const add = Math.max(0, (now - d.startedAt) / 1000)
  return { ...d, elapsed: { ...d.elapsed, [d.running]: (d.elapsed[d.running] ?? 0) + add }, running: null, startedAt: null }
}

/**
 * Get today's draft for a routine, creating it (and replacing an empty stale
 * one) if needed. A right turn: starting another routine while today's draft
 * has time on it logs that draft as a session first, so what was done counts
 * and nothing is "incomplete".
 */
function withDraft(today: DayKey, routineId: string | null | undefined, fn: (d: Draft) => Draft) {
  let d = getData().draft
  if (d && routineId !== undefined && d.routineId !== routineId && draftHasContent(d)) {
    logDraft(d)
    d = null
  }
  update((data) => {
    let x = d ?? data.draft
    if (!x || (x.date !== today && !draftHasContent(x))) x = newDraft(today, data.settings.sessionLength, routineId ?? null)
    else if (routineId !== undefined && x.routineId !== routineId) x = { ...x, routineId: routineId ?? null }
    return { ...data, draft: fn(x) }
  })
}

export function startPart(today: DayKey, p: PartId, routineId?: string | null) {
  withDraft(today, routineId, (d) => ({ ...settle(d), running: p, startedAt: Date.now() }))
  logEvent('timer-start', { part: p })
}

export function setPartTempo(today: DayKey, p: PartId, bpm: number | null) {
  withDraft(today, undefined, (d) => {
    const tempo = { ...(d.tempo ?? {}) }
    if (bpm && bpm >= 30 && bpm <= 240) tempo[p] = Math.round(bpm)
    else delete tempo[p]
    return { ...d, tempo }
  })
  if (bpm) logEvent('tempo', { part: p, bpm: Math.round(bpm) })
}

export function pauseAll(today: DayKey) {
  withDraft(today, undefined, (d) => settle(d))
  logEvent('timer-pause')
}

export function toggleDone(today: DayKey, p: PartId, routineId?: string | null) {
  withDraft(today, routineId, (d) => {
    const s = d.running === p ? settle(d) : d
    return { ...s, done: { ...s.done, [p]: !s.done[p] } }
  })
}

export function resetPartClock(today: DayKey, p: PartId) {
  withDraft(today, undefined, (d) => {
    const s = d.running === p ? settle(d) : d
    return { ...s, elapsed: { ...s.elapsed, [p]: 0 } }
  })
}

export function setLengthMode(today: DayKey, m: LengthMode) {
  withDraft(today, undefined, (d) => ({ ...d, lengthMode: m }))
}

export function setNote(today: DayKey, note: string) {
  withDraft(today, undefined, (d) => ({ ...d, note }))
}

export function discardDraft() {
  update((data) => ({ ...data, draft: null }))
}

export function finishSession(input: {
  minutes: number
  note: string
  parts: Record<PartId, boolean>
  partLabels: string[]
  partDetails?: Session['partDetails']
  routineId?: string | null
  routine?: string | null
  block?: number
  week?: number
}): Session {
  const data = getData()
  const d = data.draft ? settle(data.draft) : newDraft(todayKey(), data.settings.sessionLength)
  const session: Session = {
    id: `${d.date}-${Date.now().toString(36)}`,
    date: d.date,
    minutes: Math.max(1, Math.round(input.minutes)),
    parts: input.parts,
    note: input.note.trim() || undefined,
    lengthMode: d.lengthMode,
    block: input.block,
    week: input.week,
    routineId: input.routineId ?? d.routineId ?? undefined,
    routine: input.routine ?? undefined,
    partLabels: input.partLabels,
    partSeconds: Object.fromEntries(Object.entries(d.elapsed).map(([p, s]) => [p, Math.round(s)])) as Record<PartId, number>,
    partDetails: input.partDetails,
    finishedAt: new Date().toISOString(),
  }
  update((x) => ({ ...x, sessions: [...x.sessions, session], draft: null }))
  logEvent('session-logged', { minutes: session.minutes, parts: input.partDetails?.map((p) => p.label) })
  return session
}

/**
 * Log a draft the way the finish card would have filled it in: minutes from
 * each clock (or the part's target when it was only ticked), the part titles
 * from the routine it ran, the note, the tempo. Used when a draft is left
 * running into another day and when the player turns to another routine.
 * Returns null (and drops the draft) when there is nothing worth logging.
 */
export function logDraft(d: Draft): Session | null {
  const now = Date.now()
  const data = getData()
  const parts = draftParts(d)
  const total = parts.reduce((s, p) => s + elapsedOf(d, p, now), 0)
  const anyDone = parts.some((p) => d.done[p])
  if (total < 300 && !anyDone) {
    logEvent('draft-dropped', { date: d.date, seconds: Math.round(total), note: d.note || undefined })
    update((x) => (x.draft === d ? { ...x, draft: null } : x))
    return null
  }
  const hit = d.routineId ? findPart(data, parts.find((p) => findPart(data, p)) ?? '') : null
  const routineItem = hit?.item ?? null
  const order = routineItem?.parts?.map((p) => p.id) ?? []
  const sorted = [...parts].sort((a, b) => (order.indexOf(a) === -1 ? 99 : order.indexOf(a)) - (order.indexOf(b) === -1 ? 99 : order.indexOf(b)))
  const rows = sorted.map((p) => {
    const part = findPart(data, p)?.part
    const fromClock = Math.round(elapsedOf(d, p, now) / 60)
    const done = !!d.done[p]
    return { part: p, label: part?.title ?? p, done, minutes: fromClock || (done ? (part?.minutes ?? 0) : 0), tempo: d.tempo?.[p] ?? null }
  })
  const details = rows.filter((r) => r.done || r.minutes > 0)
  // finishSession settles the store's draft; make sure it is this one.
  update((x) => ({ ...x, draft: d }))
  return finishSession({
    minutes: Math.max(1, details.reduce((s, r) => s + r.minutes, 0)),
    note: d.note,
    parts: Object.fromEntries(parts.map((p) => [p, !!d.done[p]])) as Record<PartId, boolean>,
    partLabels: details.map((r) => r.label),
    partDetails: details.map((r) => ({ part: r.part, label: r.label, minutes: r.minutes, tempo: r.tempo })),
    routineId: d.routineId,
    routine: routineItem?.title ?? null,
  })
}

export function deleteSession(id: string) {
  update((x) => ({ ...x, sessions: x.sessions.filter((s) => s.id !== id) }))
}

/** Add active Lab seconds to a day (called by the Lab screen in small batches). */
export function addLabTime(date: DayKey, mode: LabMode, seconds: number) {
  logEvent('lab', { mode, seconds: Math.round(seconds) })
  if (seconds < 1) return
  update((x) => {
    const day = { ...(x.labTime[date] ?? {}) }
    day[mode] = Math.round((day[mode] ?? 0) + seconds)
    return { ...x, labTime: { ...x.labTime, [date]: day } }
  })
}

/** Add seconds the app counted on a learning page (see lib/activeTime.ts). */
export function addAutoTime(date: DayKey, key: string, seconds: number) {
  if (seconds < 1) return
  update((x) => {
    const row = x.timeLog[date] ?? { auto: {}, adjust: 0 }
    return { ...x, timeLog: { ...x.timeLog, [date]: { ...row, auto: { ...row.auto, [key]: Math.round((row.auto[key] ?? 0) + seconds) } } } }
  })
}

/** The player's correction for a day, in minutes (positive or negative). */
export function setTimeAdjust(date: DayKey, minutes: number) {
  const adjust = Math.max(-1440, Math.min(1440, Math.round(minutes)))
  update((x) => {
    const row = x.timeLog[date] ?? { auto: {}, adjust: 0 }
    return { ...x, timeLog: { ...x.timeLog, [date]: { ...row, adjust } } }
  })
  logEvent('time-adjust', { date, minutes: adjust })
}

/** Mark a lesson step done, skipped, or open again (v0.2 lessons are self-paced). */
export function setStepState(slug: string, step: StepId, how: 'done' | 'skipped' | 'open') {
  update((x) => {
    const cur = x.lesson[slug] ?? { done: [], skipped: [], hiddenMoments: [] }
    const done = cur.done.filter((s) => s !== step)
    const skipped = cur.skipped.filter((s) => s !== step)
    if (how === 'done') done.push(step)
    if (how === 'skipped') skipped.push(step)
    return { ...x, lesson: { ...x.lesson, [slug]: { ...cur, done, skipped } } }
  })
  logEvent('lesson-step', { slug, step, how })
}

/** Hide (👎) or show again a creator moment on a lesson; local only. */
export function toggleHiddenMoment(slug: string, momentId: string) {
  update((x) => {
    const cur = x.lesson[slug] ?? { done: [], skipped: [], hiddenMoments: [] }
    const hidden = cur.hiddenMoments.includes(momentId) ? cur.hiddenMoments.filter((m) => m !== momentId) : [...cur.hiddenMoments, momentId]
    return { ...x, lesson: { ...x.lesson, [slug]: { ...cur, hiddenMoments: hidden } } }
  })
}
