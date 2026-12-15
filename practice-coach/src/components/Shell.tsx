import { useEffect, useState } from 'react'
import { formatClock } from '../lib/dates'
import { useNow } from '../lib/hooks'
import { href } from '../lib/router'
import { findPart } from '../plan/plans'
import { elapsedOf, totalElapsed } from '../store/actions'
import { useData } from '../store/store'
import { Icon } from './Icon'

type NavItem = { to: string; label: string; icon: string; match: (p: string) => boolean }

/**
 * Six tabs (Dec 15). Practice holds three faces, Today / Library / Plan, plus the
 * song and learn-by-ear pages; the assessment is reached from Plan and Settings.
 */
export const NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: 'home', match: (p) => p === '/' },
  { to: '/practice', label: 'Practice', icon: 'today', match: (p) => /^\/(practice|lessons|plan|song|ear|concept)(\/|$)/.test(p) },
  { to: '/lab', label: 'Fretboard Lab', icon: 'lab', match: (p) => p.startsWith('/lab') },
  { to: '/gig', label: 'Gig', icon: 'gig', match: (p) => p.startsWith('/gig') },
  { to: '/progress', label: 'Progress', icon: 'progress', match: (p) => p.startsWith('/progress') },
  { to: '/settings', label: 'Settings', icon: 'settings', match: (p) => p.startsWith('/settings') },
]

/** The phone's top bar names the face of Practice you're on. */
export function pageTitle(path: string): string {
  if (/^\/lessons(\/|$)/.test(path)) return 'Library'
  if (/^\/plan(\/|$)/.test(path)) return 'Plan'
  if (/^\/assessment(\/|$)/.test(path)) return 'Assessment'
  if (/^\/concept(\/|$)/.test(path)) return 'Concept'
  return NAV.find((n) => n.match(path))?.label ?? 'Practice Coach'
}

const PART_NAMES: Record<string, string> = { triads: 'Chords', arps: 'Arpeggios', concept: 'Concept', application: 'Application' }

/** The running practice timer, visible from every page. */
export function RunningTimer({ compact }: { compact?: boolean }) {
  const data = useData()
  const { draft } = data
  const running = draft?.running ?? null
  const now = useNow(!!running, 1000)
  if (!draft || !running) return null
  const total = totalElapsed(draft, now)
  const hit = findPart(data, running)
  const name = hit?.part.title ?? PART_NAMES[running] ?? 'Exercise'
  return (
    <a className={`run-pill${compact ? ' compact' : ''}`} href={href(hit ? `/practice/routine/${hit.item.id}` : '/practice')} aria-label={`Timer running: ${name}`}>
      <span className="run-dot" aria-hidden />
      <span className="run-name">{name}</span>
      <span className="mono">{formatClock(elapsedOf(draft, running, now))}</span>
      {!compact && <span className="muted small mono">· {formatClock(total)} total</span>}
    </a>
  )
}

function NavList({ path, onPick }: { path: string; onPick?: () => void }) {
  return (
    <nav className="nav-list" aria-label="Main">
      {NAV.map((n) => {
        const active = n.match(path)
        return (
          <a key={n.to} href={href(n.to)} className={active ? 'nav-item active' : 'nav-item'} aria-current={active ? 'page' : undefined} onClick={onPick}>
            <Icon name={n.icon} size={20} />
            <span>{n.label}</span>
          </a>
        )
      })}
    </nav>
  )
}

/** Desktop: fixed left sidebar. Phone: a top bar with a menu that slides in from the left. */
export function Shell({ path }: { path: string }) {
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [path])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  return (
    <>
      <aside className="sidebar">
        <a className="brand" href={href('/')}>
          <img src="./icons/icon.svg" alt="" width={28} height={28} />
          <span>Practice Coach</span>
        </a>
        <NavList path={path} />
        <div className="sidebar-foot">
          <RunningTimer />
        </div>
      </aside>

      <header className="topbar">
        <button className="btn icon ghost" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}>
          <Icon name="menu" />
        </button>
        <span className="topbar-title">{pageTitle(path)}</span>
        <RunningTimer compact />
      </header>

      {open && (
        <div className="drawer-backdrop" onClick={() => setOpen(false)}>
          <div className="drawer" role="dialog" aria-label="Menu" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <a className="brand" href={href('/')} onClick={() => setOpen(false)}>
                <img src="./icons/icon.svg" alt="" width={28} height={28} />
                <span>Practice Coach</span>
              </a>
              <button className="btn icon ghost" onClick={() => setOpen(false)} aria-label="Close menu">
                <Icon name="close" />
              </button>
            </div>
            <NavList path={path} onPick={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  )
}
