import { useNow, useStats, useToday } from '../../lib/hooks'
import { findItem, type Item, type Part } from '../../plan/plans'
import { draftHasContent } from '../../store/actions'
import { useData, type Draft } from '../../store/store'

/**
 * Everything the routine page and an exercise page need: the routine item
 * (from any plan, the draft included), its parts, and today's draft when it
 * belongs to this routine. A draft for another routine is reported too, so
 * the page can say it will be logged on the first start here.
 */
export function useRoutine(itemId: string | null) {
  const data = useData()
  const today = useToday()
  const hit = itemId ? findItem(data, itemId) : null
  const item: Item | null = hit && hit.item.kind === 'routine' ? hit.item : null
  const parts: Part[] = item?.parts ?? []
  const d = data.draft
  const stale = d && d.date !== today && draftHasContent(d) ? d : null
  const live = d && d.date === today ? d : null
  const active = stale ?? live
  const draft: Draft | null = active && item && (active.routineId === item.id || active.routineId === null) ? active : null
  const otherDraft = active && !draft && draftHasContent(active) ? active : null
  const running = draft?.running ?? null
  const now = useNow(!!running, 500)
  const stats = useStats(data, today)
  const doneCount = parts.filter((p) => draft?.done[p.id]).length
  const targetTotal = parts.reduce((s, p) => s + p.minutes, 0)
  return { data, today, hit, item, parts, draft, otherDraft, running, now, stats, doneCount, targetTotal }
}
