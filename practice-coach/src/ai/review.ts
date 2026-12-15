/**
 * The weekly coach review: build the evidence from the logs, ask the coach,
 * keep its note and proposals, apply what the player accepts. Everything the
 * coach sees is a summary built here; the raw activity log stays on the device.
 * Since Dec 15 the plan is weeks of items; proposals land on the current week.
 */
import type { Proposal } from '../../api/_lib/schemas'
import { activityText } from '../lib/events'
import { addDays, type DayKey } from '../lib/dates'
import { addItem, extendWeek, finishWeek, setParts, updatePart } from '../plan/edit'
import { activePlanOf, currentWeek, findPart, itemMinutes, labRef, makeItem, routineMinutes, scaleRoutine, weekDays } from '../plan/plans'
import { getData, update, updateSettings, type AppData, type CoachReview } from '../store/store'
import { getReview } from './client'

const DAYS_BACK = 14

export function buildReviewRequest(data: AppData, today: DayKey) {
  const plan = activePlanOf(data)
  const week = currentWeek(plan)
  const from = addDays(today, -DAYS_BACK)
  const days = weekDays(plan, today)

  const planText = plan && week
    ? [
        `Plan: "${plan.title}"${plan.goal ? ` — goal: ${plan.goal}` : ''}. Module ${plan.current + 1} of ${plan.weeks.length}: "${week.title}"${week.why ? ` (${week.why})` : ''}${plan.currentSince ? `, on it since ${plan.currentSince}` : ''}. Modules have no dates; the player says when one is done.`,
        'Items in this module (kind · title · ticked? · minutes counted on it since the module began):',
        ...week.items.map((it) => {
          const line = `- ${it.kind} · "${it.title}" · ${it.done ? 'ticked' : 'open'} · ${itemMinutes(data.timeLog, it, days)} min${it.sub ? ` · ${it.sub}` : ''}`
          return it.kind === 'routine' ? `${line}\n  parts (${routineMinutes(it)} min): ${(it.parts ?? []).map((p) => `"${p.title}" ${p.minutes} min`).join('; ')}` : line
        }),
        plan.weeks[plan.current + 1] ? `Next week: "${plan.weeks[plan.current + 1].title}".` : 'This is the last week.',
      ].join('\n')
    : 'No plan running: the player is practising whatever they open (that counts; it is not a problem to fix).'

  const sessions = data.sessions.filter((s) => s.date >= from)
  const sessionsText = sessions.length
    ? sessions
        .map((s) => {
          const parts = s.partDetails?.length
            ? s.partDetails.map((d) => `${d.label} ${d.minutes}m${d.tempo ? `@${d.tempo}bpm` : ''}`).join('; ')
            : (s.partLabels ?? []).join('; ')
          return `${s.date}: ${s.minutes} min${s.routine ? ` · ${s.routine}` : ''} · ${parts || '(no part detail)'}${s.note ? ` · note: "${s.note}"` : ''}`
        })
        .join('\n')
    : `(no sessions logged in the last ${DAYS_BACK} days)`

  const recheckText = data.coach.rechecks
    .slice(-4)
    .map((r) => `${r.at.slice(0, 10)} re-check (${r.moduleId}): ${r.results.map((x) => `${x.skill}: ${x.passed ? 'passed' : 'missed'}${x.level ? ` (level ${x.level})` : ''}`).join('; ')}`)
    .join('\n')
  const notes = (week?.items ?? []).filter((i) => i.kind === 'note').map((i) => `${i.done ? '[x]' : '[ ]'} ${i.title}`)
  const checksText = [notes.join('\n'), recheckText].filter(Boolean).join('\n') || null

  const decisions = data.coach.reviews
    .slice(-3)
    .flatMap((r) => r.proposals.map((p) => `${r.at.slice(0, 10)}: "${p.title}" → ${p.status}`))
    .join('\n')

  const profile = data.ai.result ? `${data.ai.result.profile.type}. Gaps: ${data.ai.result.gaps.map((g) => g.skill).join(', ')}.` : null

  return {
    plan: planText,
    sessions: sessionsText,
    activity: activityText(data, from),
    checks: checksText,
    memory: data.coach.memory,
    decisions: decisions || null,
    profile,
    today,
  }
}

/** Enough new evidence since the last review to be worth asking? */
export function reviewDue(data: AppData, today: DayKey): boolean {
  const last = data.coach.lastReviewAt?.slice(0, 10) as DayKey | undefined
  const since = data.sessions.filter((s) => !last || s.date > last).length
  const daysSince = last ? Math.round((Date.parse(today) - Date.parse(last)) / 86400e3) : 99
  return since >= 3 && daysSince >= 6
}

export async function runReview(today: DayKey): Promise<CoachReview> {
  const data = getData()
  const req = buildReviewRequest(data, today)
  const out = await getReview(req)
  const review: CoachReview = {
    id: `rv-${Date.now().toString(36)}`,
    at: new Date().toISOString(),
    note: out.note,
    proposals: out.proposals.map((p) => ({ ...p, status: p.kind === 'note' ? 'accepted' : 'open' })),
  }
  update((d) => ({ ...d, coach: { ...d.coach, memory: out.memory || d.coach.memory, lastReviewAt: review.at, reviews: [...d.coach.reviews.slice(-11), review] } }))
  return review
}

function setStatus(reviewId: string, proposalId: string, status: 'accepted' | 'vetoed') {
  update((d) => ({
    ...d,
    coach: { ...d.coach, reviews: d.coach.reviews.map((r) => (r.id === reviewId ? { ...r, proposals: r.proposals.map((p) => (p.id === proposalId ? { ...p, status } : p)) } : r)) },
  }))
}

export function vetoProposal(reviewId: string, proposalId: string) {
  setStatus(reviewId, proposalId, 'vetoed')
}

/** Apply one accepted proposal to the current week. Returns what was done, for the toast. */
export async function acceptProposal(reviewId: string, p: Proposal, today: DayKey): Promise<string> {
  const data = getData()
  const plan = activePlanOf(data)
  const week = currentWeek(plan)
  const c = p.change
  let done = 'Noted'
  switch (p.kind) {
    case 'tempo': {
      if (c.label && c.bpm) {
        update((d) => ({ ...d, coach: { ...d.coach, tempoTargets: { ...d.coach.tempoTargets, [c.label!.trim().toLowerCase()]: c.bpm! } } }))
        done = `Target for ${c.label}: ${c.bpm} bpm`
      }
      break
    }
    case 'extend': {
      if (plan && week) {
        const w = extendWeek(plan.id, week.id)
        done = w ? `Added a week after “${week.title}”` : 'Noted'
      }
      break
    }
    case 'advance': {
      if (plan && week) {
        finishWeek(plan.id, week.id, today)
        done = plan.weeks[plan.current + 1] ? `On to “${plan.weeks[plan.current + 1].title}”` : 'Week ticked'
      }
      break
    }
    case 'swap_warmup': {
      if (plan && week && c.warmup) {
        const ref = c.warmup.lab ? labRef(c.warmup.lab) : null
        const hit = c.label ? week.items.flatMap((i) => (i.parts ?? []).map((pt) => ({ item: i, part: pt }))).find((x) => x.part.title.toLowerCase() === c.label!.toLowerCase()) : undefined
        if (hit) {
          updatePart(plan.id, week.id, hit.item.id, hit.part.id, (pt) => ({ ...pt, title: c.warmup!.label, sub: c.warmup!.instruction, ref: ref ?? pt.ref }))
          done = `Swapped in: ${c.warmup.label}`
        } else {
          addItem(plan.id, week.id, makeItem('lab', c.warmup.label, ref, { sub: c.warmup.instruction, minutes: 5 }))
          done = `Added to this module: ${c.warmup.label}`
        }
      }
      break
    }
    case 'emphasis': {
      if (plan && week && c.genre) {
        addItem(plan.id, week.id, makeItem('note', `Lean the songs toward ${c.genre}`, null, { sub: 'From the coach’s review' }))
        done = `Noted: songs toward ${c.genre}`
      }
      break
    }
    case 'session_length': {
      if (c.minutes) {
        updateSettings({ sessionMinutes: c.minutes })
        if (plan && week) for (const it of week.items) if (it.kind === 'routine' && it.parts?.length) setParts(plan.id, week.id, it.id, scaleRoutine(it.parts, c.minutes))
        done = `Routines now ${c.minutes} min`
      }
      break
    }
    case 'note':
      break
  }
  setStatus(reviewId, p.id, 'accepted')
  return done
}

/** The coach's tempo target for an exercise, if it set one. */
export function tempoTarget(data: Pick<AppData, 'coach'>, label: string): number | null {
  return data.coach.tempoTargets[label.trim().toLowerCase()] ?? null
}

export { findPart }
