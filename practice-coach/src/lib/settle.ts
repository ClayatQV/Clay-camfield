/**
 * A session left running on an earlier day is settled without asking (Clay,
 * Dec 15: the "Unfinished session" card had to go). With five minutes on the
 * clock or a part checked it is logged for its own day the way the finish card
 * would have filled it in; with less it is dropped and the note kept in the log.
 */
import { PART_IDS, type PartId } from '../content/types'
import { activePlan } from '../plan/model'
import { discardDraft, elapsedOf, finishSession } from '../store/actions'
import { getData } from '../store/store'
import type { DayKey } from './dates'
import { logEvent } from './events'
import { planPosition } from './plan'
import { partsForSession } from './sessionScale'

export function settleStaleDraft(today: DayKey): { outcome: 'logged' | 'dropped'; date: DayKey } | null {
  const data = getData()
  const d = data.draft
  if (!d || d.date === today) return null
  const now = Date.now()
  const secs = Object.fromEntries(PART_IDS.map((p) => [p, elapsedOf(d, p, now)])) as Record<PartId, number>
  const total = PART_IDS.reduce((s, p) => s + secs[p], 0)
  const anyDone = PART_IDS.some((p) => d.done[p])
  if (total < 300 && !anyDone) {
    logEvent('draft-dropped', { date: d.date, seconds: Math.round(total), note: d.note || undefined })
    discardDraft()
    return { outcome: 'dropped', date: d.date }
  }
  const plan = activePlan(data)
  const pos = planPosition(data.settings, d.date, plan)
  const block = plan.blocks[pos.block - 1]
  const { parts, lengthMode } = partsForSession(block.weekParts[pos.week - 1] ?? block.weekParts[0], data.settings.sessionMinutes, d.lengthMode)
  const rows = parts.map((p) => {
    const fromClock = Math.round(secs[p.id] / 60)
    const done = !!d.done[p.id]
    return { part: p.id, label: p.shareLabel, done, minutes: fromClock || (done ? p.minutes[lengthMode] : 0), tempo: d.tempo?.[p.id] ?? null }
  })
  const details = rows.filter((r) => r.done || r.minutes > 0)
  finishSession({
    minutes: Math.max(1, details.reduce((s, r) => s + r.minutes, 0)),
    note: d.note,
    parts: Object.fromEntries(PART_IDS.map((p) => [p, !!d.done[p]])) as Record<PartId, boolean>,
    partLabels: details.map((r) => r.label),
    partDetails: details.map((r) => ({ part: r.part, label: r.label, minutes: r.minutes, tempo: r.tempo })),
    block: pos.block,
    week: pos.week,
  })
  return { outcome: 'logged', date: d.date }
}
