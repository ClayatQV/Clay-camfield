/**
 * Counts practice time on learning pages without a start button (see time.ts
 * for the rule). Installed once by the app shell; the router tells it the path,
 * the document tells it about touches and visibility, and long-running things
 * (a playing video, a running clock, the Lab's click) keep it awake through
 * `setEngaged`. Each visit is written to the store's `timeLog` when the page
 * changes or the app goes to the background.
 */
import { addAutoTime } from '../store/actions'
import { todayKey } from './dates'
import { logEvent } from './events'
import { IDLE_MS, practiceKey } from './time'

type Visit = { key: string; last: number; acc: number; hidden: boolean }

let visit: Visit | null = null
const engaged = new Set<string>()
let ticker: number | null = null

/** Note a touch on the current page: the time since the last one counts, up to the idle limit. */
export function touchActive(now = Date.now()) {
  if (!visit || visit.hidden) return
  visit.acc += Math.min(Math.max(0, now - visit.last), IDLE_MS)
  visit.last = now
}

function commit() {
  if (!visit) return
  touchActive()
  const secs = Math.round(visit.acc / 1000)
  visit.acc = 0
  if (secs >= 1) {
    addAutoTime(todayKey(), visit.key, secs)
    logEvent('active', { key: visit.key, seconds: secs })
  }
}

/** Called on every route change (and when the `pi` item param changes). */
export function trackActive(path: string, query?: URLSearchParams | null) {
  commit()
  const key = practiceKey(path, query)
  visit = key ? { key, last: Date.now(), acc: 0, hidden: document.visibilityState === 'hidden' } : null
}

/** Something that counts as practising even without a touch: a playing video, a running clock. */
export function setEngaged(source: string, on: boolean) {
  if (on) engaged.add(source)
  else engaged.delete(source)
  if (engaged.size && ticker === null) {
    touchActive()
    ticker = window.setInterval(() => touchActive(), 15_000)
  } else if (!engaged.size && ticker !== null) {
    touchActive()
    clearInterval(ticker)
    ticker = null
  }
}

function onVisibility() {
  if (!visit) return
  if (document.visibilityState === 'hidden') {
    commit()
    visit.hidden = true
  } else {
    visit.hidden = false
    visit.last = Date.now()
  }
}

export function installActiveTracking() {
  const touch = () => touchActive()
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const) document.addEventListener(ev, touch, { passive: true, capture: true })
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', () => {
    commit()
    visit = null
  })
}
