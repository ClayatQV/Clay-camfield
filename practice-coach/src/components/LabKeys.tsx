import { useState, type RefObject } from 'react'
import { touchActive } from '../lib/activeTime'
import { LAB_ROOTS, niceRoot } from '../lib/lab'

/**
 * The twelve keys above a Lab frame (Clay, Dec 15: "it's not a chord, it's a
 * chord shape. You should be able to play everything in all 12 keys"). A tap
 * re-keys the Lab in place through its hash, so nothing reloads and the click
 * and the counted time carry on; "Cycle 4ths" turns on the Lab's own key
 * cycling (chords and arpeggios). Hidden for technique drills, which have no key.
 */
export function LabKeys({ query, frameRef, onChange }: { query: URLSearchParams; frameRef: RefObject<HTMLIFrameElement | null>; onChange?: (root: string) => void }) {
  const [root, setRoot] = useState<string | null>(query.get('root'))
  const [move, setMove] = useState<string | null>(query.get('move'))
  const mode = query.get('mode')
  if (!mode || mode === 'technique') return null
  const cycles = mode !== 'scales'
  const apply = (next: { root: string | null; move: string | null }) => {
    const h = new URLSearchParams()
    if (next.root) h.set('root', next.root)
    if (cycles && next.move) h.set('move', next.move)
    try {
      const win = frameRef.current?.contentWindow
      if (win && h.toString()) win.location.hash = h.toString()
    } catch {
      /* the frame is not ours to steer; nothing to do */
    }
    touchActive()
  }
  return (
    <div className="chips lab-keys" role="group" aria-label="Key">
      {LAB_ROOTS.map((r) => (
        <button
          key={r}
          type="button"
          className="chip"
          aria-pressed={root === r}
          onClick={() => {
            setRoot(r)
            apply({ root: r, move })
            onChange?.(r)
          }}
        >
          {niceRoot(r)}
        </button>
      ))}
      {cycles && (
        <button
          type="button"
          className="chip"
          aria-pressed={move === 'c4'}
          title="Move through all twelve keys in fourths, on the Lab's beat count"
          onClick={() => {
            const m = move === 'c4' ? 'static' : 'c4'
            setMove(m)
            apply({ root, move: m })
          }}
        >
          Cycle 4ths
        </button>
      )}
    </div>
  )
}
