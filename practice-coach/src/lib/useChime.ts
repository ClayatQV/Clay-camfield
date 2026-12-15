import { useEffect, useRef } from 'react'
import { chime } from './feedback'

/**
 * Chime once at the moment `seconds` crosses `target` while the clock is live
 * on this page. Never on arrival: the first reading only sets the baseline, so
 * opening the Practice page with an old clock already past its time stays
 * silent (Dec 15: "the chime plays every time I click the practice tab").
 */
export function useTargetChime(seconds: number, target: number, live: boolean, enabled: boolean) {
  const prev = useRef<number | null>(null)
  useEffect(() => {
    const before = prev.current
    prev.current = live ? seconds : null
    if (!live || !enabled || before === null || target <= 0) return
    if (before < target && seconds >= target && document.visibilityState === 'visible') chime()
  }, [seconds, target, live, enabled])
}
