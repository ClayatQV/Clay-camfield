import { DraftScreen } from './plan/DraftScreen'
import { PlanFace } from './plan/PlanFace'
import { StartPlan } from './plan/StartPlan'
import { WeekEditor } from './plan/WeekEditor'

/**
 * /plan            the plan that is running (or the Start screen)
 * /plan/start      start a plan: type, map, suggested starts, resume
 * /plan/draft      the draft before it starts
 * /plan/week/<id>  one week, every line editable (?p=<planId>&item=<itemId>)
 */
export function Plan({ segments, query }: { segments: string[]; query: URLSearchParams }) {
  const [a, b] = segments
  if (a === 'start') return <StartPlan query={query} />
  if (a === 'draft') return <DraftScreen />
  if (a === 'week' && b) return <WeekEditor weekId={b} query={query} />
  return <PlanFace />
}
