import { href } from '../lib/router'

export type PracticeFace = 'today' | 'library' | 'plan'

const FACES: { id: PracticeFace; to: string; label: string }[] = [
  { id: 'today', to: '/practice', label: 'Today' },
  { id: 'library', to: '/lessons', label: 'Library' },
  { id: 'plan', to: '/plan', label: 'Plan' },
]

/** The three faces of the one Practice tab: what to do now, everything learnable, the plan. */
export function PracticeTabs({ current }: { current: PracticeFace }) {
  return (
    <nav className="seg full practice-tabs" aria-label="Practice">
      {FACES.map((f) => (
        <a key={f.id} href={href(f.to)} aria-current={f.id === current ? 'page' : undefined}>
          {f.label}
        </a>
      ))}
    </nav>
  )
}
