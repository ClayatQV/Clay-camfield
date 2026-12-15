/**
 * Every change a player makes to a plan goes through here: plans, weeks,
 * items and a routine's parts. The same functions edit the draft (a plan
 * being made before it starts), so the editor is one piece of code.
 */
import { todayKey, type DayKey } from '../lib/dates'
import { logEvent } from '../lib/events'
import { getData, update, type AppData } from '../store/store'
import { clonePlan, makeItem, makePart, makeWeek, uid, type Item, type ItemKind, type Part, type Plan, type Week } from './plans'

/* ---------------- plans ---------------- */

function mapPlan(data: AppData, planId: string, fn: (p: Plan) => Plan): AppData {
  if (data.planDraft?.id === planId) return { ...data, planDraft: fn(data.planDraft) }
  return { ...data, plans: data.plans.map((p) => (p.id === planId ? fn(p) : p)) }
}

export function updatePlan(planId: string, fn: (p: Plan) => Plan) {
  update((d) => mapPlan(d, planId, fn))
}

export function setPlanTitle(planId: string, title: string) {
  updatePlan(planId, (p) => ({ ...p, title: title.trim() || p.title }))
}
export function setPlanGoal(planId: string, goal: string) {
  updatePlan(planId, (p) => ({ ...p, goal: goal.trim() || null }))
}
export function setPlanNudge(planId: string, nudgeDays: number | null) {
  updatePlan(planId, (p) => ({ ...p, nudgeDays }))
}

/** Add a plan and make it the one running; whatever was running is paused. */
export function startPlan(plan: Plan, today: DayKey = todayKey()): Plan {
  const fresh: Plan = { ...plan, status: 'active', startedAt: new Date().toISOString(), currentSince: today }
  update((d) => ({
    ...d,
    plans: [...d.plans.map((p) => (p.status === 'active' ? { ...p, status: 'paused' as const } : p)), fresh],
    activePlanId: fresh.id,
    planDraft: d.planDraft?.id === plan.id ? null : d.planDraft,
  }))
  logEvent('plan-start', { plan: fresh.title, source: fresh.source, weeks: fresh.weeks.length })
  return fresh
}

/** Resume a paused plan where it was left; the running one is paused. */
export function activatePlan(planId: string, today: DayKey = todayKey()) {
  update((d) => ({
    ...d,
    plans: d.plans.map((p) => (p.id === planId ? { ...p, status: 'active' as const, currentSince: p.currentSince ?? today } : p.status === 'active' ? { ...p, status: 'paused' as const } : p)),
    activePlanId: planId,
  }))
  logEvent('plan-resume', { plan: planId })
}

export function pausePlan(planId: string) {
  update((d) => ({ ...d, plans: d.plans.map((p) => (p.id === planId ? { ...p, status: 'paused' as const } : p)), activePlanId: d.activePlanId === planId ? null : d.activePlanId }))
  logEvent('plan-pause', { plan: planId })
}

export function finishPlan(planId: string) {
  update((d) => ({ ...d, plans: d.plans.map((p) => (p.id === planId ? { ...p, status: 'done' as const } : p)), activePlanId: d.activePlanId === planId ? null : d.activePlanId }))
}

export function deletePlan(planId: string) {
  update((d) => ({ ...d, plans: d.plans.filter((p) => p.id !== planId), activePlanId: d.activePlanId === planId ? null : d.activePlanId }))
}

/* ---------------- the draft ---------------- */

export function setPlanDraft(plan: Plan | null) {
  update((d) => ({ ...d, planDraft: plan }))
}

/** Copy a starter (or any plan) into a draft of the player's own. */
export function draftFrom(plan: Plan, source: Plan['source'], today: DayKey = todayKey()): Plan {
  const draft = clonePlan(plan, today, { source, status: 'paused', current: 0 })
  setPlanDraft(draft)
  return draft
}

/* ---------------- weeks ---------------- */

export function updateWeek(planId: string, weekId: string, fn: (w: Week) => Week) {
  updatePlan(planId, (p) => ({ ...p, weeks: p.weeks.map((w) => (w.id === weekId ? fn(w) : w)) }))
}

export function addWeek(planId: string, title = 'New module', why = ''): Week {
  const w = makeWeek(title, why)
  updatePlan(planId, (p) => ({ ...p, weeks: [...p.weeks, w] }))
  return w
}

export function removeWeek(planId: string, weekId: string) {
  updatePlan(planId, (p) => {
    const i = p.weeks.findIndex((w) => w.id === weekId)
    if (i < 0 || p.weeks.length <= 1) return p
    const weeks = p.weeks.filter((w) => w.id !== weekId)
    const current = p.current > i ? p.current - 1 : Math.min(p.current, weeks.length - 1)
    return { ...p, weeks, current }
  })
}

export function moveWeek(planId: string, weekId: string, dir: -1 | 1) {
  updatePlan(planId, (p) => {
    const i = p.weeks.findIndex((w) => w.id === weekId)
    const j = i + dir
    if (i < 0 || j < 0 || j >= p.weeks.length) return p
    const weeks = [...p.weeks]
    ;[weeks[i], weeks[j]] = [weeks[j], weeks[i]]
    const cur = p.weeks[p.current]?.id
    return { ...p, weeks, current: Math.max(0, weeks.findIndex((w) => w.id === cur)) }
  })
}

/** Make a week the current one (ticks nothing; "done with this week" is separate). */
export function setCurrentWeek(planId: string, index: number, today: DayKey = todayKey()) {
  updatePlan(planId, (p) => ({ ...p, current: Math.min(Math.max(0, index), Math.max(0, p.weeks.length - 1)), currentSince: today }))
}

/** Tick the week and move on to the next (the last week ticked marks the plan done, but keeps it open to extend). */
export function finishWeek(planId: string, weekId: string, today: DayKey = todayKey()) {
  updatePlan(planId, (p) => {
    const i = p.weeks.findIndex((w) => w.id === weekId)
    if (i < 0) return p
    const weeks = p.weeks.map((w) => (w.id === weekId ? { ...w, done: true } : w))
    const next = weeks.findIndex((w, k) => k > i && !w.done)
    const current = next >= 0 ? next : weeks.findIndex((w) => !w.done)
    return { ...p, weeks, current: current >= 0 ? current : i, currentSince: today }
  })
  logEvent('week-done', { plan: planId, week: weekId })
}

export function reopenWeek(planId: string, weekId: string) {
  updateWeek(planId, weekId, (w) => ({ ...w, done: false }))
}

/** Duplicate a week right after itself ("extend this week by a week"); the copy is untouched by ticks. */
export function extendWeek(planId: string, weekId: string): Week | null {
  let copy: Week | null = null
  updatePlan(planId, (p) => {
    const i = p.weeks.findIndex((w) => w.id === weekId)
    if (i < 0) return p
    const w = p.weeks[i]
    copy = {
      ...w,
      id: uid('w'),
      title: /\bweek \d+$/i.test(w.title) ? w.title.replace(/\d+$/, (n) => String(Number(n) + 1)) : `${w.title} · again`,
      done: false,
      items: w.items.map((it) => ({ ...it, id: uid('i'), done: false, parts: it.parts?.map((pt) => ({ ...pt, id: uid('p') })) })),
    }
    const weeks = [...p.weeks]
    weeks.splice(i + 1, 0, copy)
    return { ...p, weeks }
  })
  return copy
}

/* ---------------- items ---------------- */

export function updateItem(planId: string, weekId: string, itemId: string, fn: (i: Item) => Item) {
  updateWeek(planId, weekId, (w) => ({ ...w, items: w.items.map((i) => (i.id === itemId ? fn(i) : i)) }))
}

export function addItem(planId: string, weekId: string, item: Item): Item {
  updateWeek(planId, weekId, (w) => ({ ...w, items: [...w.items, item] }))
  logEvent('item-add', { plan: planId, kind: item.kind, title: item.title })
  return item
}

export function newItem(kind: ItemKind, title: string, ref: string | null = null, extra: Partial<Item> = {}): Item {
  return makeItem(kind, title, ref, extra)
}

export function removeItem(planId: string, weekId: string, itemId: string) {
  updateWeek(planId, weekId, (w) => ({ ...w, items: w.items.filter((i) => i.id !== itemId) }))
}

export function moveItem(planId: string, weekId: string, itemId: string, dir: -1 | 1) {
  updateWeek(planId, weekId, (w) => {
    const i = w.items.findIndex((x) => x.id === itemId)
    const j = i + dir
    if (i < 0 || j < 0 || j >= w.items.length) return w
    const items = [...w.items]
    ;[items[i], items[j]] = [items[j], items[i]]
    return { ...w, items }
  })
}

/** "Not this week": move the item to the next week (made if there is none). */
export function deferItem(planId: string, weekId: string, itemId: string) {
  updatePlan(planId, (p) => {
    const wi = p.weeks.findIndex((w) => w.id === weekId)
    const item = p.weeks[wi]?.items.find((i) => i.id === itemId)
    if (!item) return p
    let weeks = p.weeks.map((w) => (w.id === weekId ? { ...w, items: w.items.filter((i) => i.id !== itemId) } : w))
    if (wi + 1 >= weeks.length) weeks = [...weeks, makeWeek('Next module', '')]
    weeks = weeks.map((w, k) => (k === wi + 1 ? { ...w, items: [...w.items, { ...item, done: false }] } : w))
    return { ...p, weeks }
  })
}

export function toggleItemDone(planId: string, weekId: string, itemId: string) {
  updateItem(planId, weekId, itemId, (i) => ({ ...i, done: !i.done }))
}

/* ---------------- a routine's parts ---------------- */

export function updatePart(planId: string, weekId: string, itemId: string, partId: string, fn: (p: Part) => Part) {
  updateItem(planId, weekId, itemId, (i) => ({ ...i, parts: (i.parts ?? []).map((p) => (p.id === partId ? fn(p) : p)) }))
}

export function addPart(planId: string, weekId: string, itemId: string, title = 'New part', minutes = 10, ref: string | null = null): Part {
  const part = makePart(title, minutes, ref)
  updateItem(planId, weekId, itemId, (i) => ({ ...i, parts: [...(i.parts ?? []), part] }))
  return part
}

export function removePart(planId: string, weekId: string, itemId: string, partId: string) {
  updateItem(planId, weekId, itemId, (i) => ({ ...i, parts: (i.parts ?? []).filter((p) => p.id !== partId) }))
}

export function movePart(planId: string, weekId: string, itemId: string, partId: string, dir: -1 | 1) {
  updateItem(planId, weekId, itemId, (i) => {
    const parts = [...(i.parts ?? [])]
    const a = parts.findIndex((p) => p.id === partId)
    const b = a + dir
    if (a < 0 || b < 0 || b >= parts.length) return i
    ;[parts[a], parts[b]] = [parts[b], parts[a]]
    return { ...i, parts }
  })
}

export function setParts(planId: string, weekId: string, itemId: string, parts: Part[]) {
  updateItem(planId, weekId, itemId, (i) => ({ ...i, parts }))
}

/* ---------------- "also today" → an item ---------------- */

/** An item for a counted page key that is not in the week yet (a lesson, a gig song, a concept, the Lab). */
export function itemFromKey(key: string, data: Pick<AppData, 'gig'>, label: string): Item | null {
  const i = key.indexOf(':')
  const kind = i < 0 ? key : key.slice(0, i)
  const id = i < 0 ? '' : key.slice(i + 1)
  switch (kind) {
    case 'lesson':
      return makeItem('lesson', label, `lesson:${id}`)
    case 'gig':
      return makeItem('song', label, `gig:${id}`, { sub: data.gig.songs[id]?.artist || 'Gig song' })
    case 'concept':
      return makeItem('concept', label, `concept:${id}`)
    case 'lab':
      return makeItem('lab', 'Fretboard Lab', null, { sub: 'Open the Lab and work the thing you were on' })
    default:
      return null
  }
}

export const planOf = (planId: string): Plan | undefined => {
  const d = getData()
  return d.planDraft?.id === planId ? d.planDraft : d.plans.find((p) => p.id === planId)
}
