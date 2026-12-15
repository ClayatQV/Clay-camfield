/**
 * A session left running on an earlier day is settled without asking (Clay,
 * Dec 15: the "Unfinished session" card had to go). With five minutes on the
 * clock or a part checked it is logged for its own day the way the finish card
 * would have filled it in; with less it is dropped and the note kept in the log.
 */
import { logDraft } from '../store/actions'
import { getData } from '../store/store'
import type { DayKey } from './dates'

export function settleStaleDraft(today: DayKey): { outcome: 'logged' | 'dropped'; date: DayKey } | null {
  const d = getData().draft
  if (!d || d.date === today) return null
  const session = logDraft(d)
  return { outcome: session ? 'logged' : 'dropped', date: d.date }
}
