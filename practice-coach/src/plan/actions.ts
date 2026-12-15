import { todayKey } from '../lib/dates'
import type { AssessmentResult } from '../assessment/scoring'
import { startPlan } from './edit'
import { buildPlan } from './generate'
import { planFromGenerated } from './migrate'

/** Build a plan from the tap assessment's results and start it (whatever was running is paused, not lost). */
export function replacePlanFrom(result: AssessmentResult) {
  const generated = buildPlan(result)
  const plan = planFromGenerated(generated, { sessionMinutes: result.goals.minutes, sessionLength: result.goals.minutes >= 60 ? 60 : 30 }, todayKey())
  startPlan(plan, todayKey())
  return plan
}
