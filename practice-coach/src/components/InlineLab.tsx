import { useRef } from 'react'
import { labFileUrl } from '../lib/lab'
import { useLabHeight } from '../lib/labTimer'
import { effectiveTheme } from '../lib/theme'
import { useData } from '../store/store'
import { Icon } from './Icon'
import { LabKeys } from './LabKeys'

/**
 * Fretboard Lab opened inside the practice page, so a drill doesn't take you
 * off your routine. `labUrl` is the app route form ("/lab?mode=…"). The frame
 * grows to the Lab's own height, so the page scrolls as one.
 */
export function InlineLab({ labUrl, label, onClose }: { labUrl: string; label: string; onClose: () => void }) {
  const { settings } = useData()
  const theme = effectiveTheme(settings.theme)
  const query = new URLSearchParams(labUrl.split('?')[1] ?? '')
  const src = labFileUrl(query, { theme, embed: '1' })
  const frameRef = useRef<HTMLIFrameElement>(null)
  useLabHeight(frameRef)
  return (
    <div className="inline-lab">
      <div className="row-between inline-lab-bar">
        <strong className="small">{label}</strong>
        <button className="btn sm ghost" onClick={onClose} aria-label="Close drill">
          <Icon name="close" size={16} />
        </button>
      </div>
      <LabKeys query={query} frameRef={frameRef} />
      <iframe ref={frameRef} className="inline-lab-frame" src={src} title={`Fretboard Lab: ${label}`} scrolling="no" />
    </div>
  )
}
