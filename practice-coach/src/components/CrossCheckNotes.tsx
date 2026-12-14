import { doubtText } from '../gig/crosscheck'
import { sectionName } from '../lib/nashville'
import type { CrossCheckNote } from '../store/store'

/**
 * What a cross-check rested on: the summary, the pages it read (links, since
 * these are chord sites, not videos), and every bar still in doubt with how
 * to settle it by ear. Shown while reviewing a check and kept on the song.
 */
export function CrossCheckNotes({ note }: { note: CrossCheckNote }) {
  const pages = note.sources.length
  return (
    <div className="cc-notes stack-sm">
      <p className="cc-summary">{note.summary}</p>
      <div className="meta">
        {note.mode === 'memory'
          ? 'From memory: the web tools were unavailable, so no published chart was read.'
          : pages
            ? `Read ${pages} page${pages === 1 ? '' : 's'} (${note.searches} search${note.searches === 1 ? '' : 'es'}).`
            : `Searched the web (${note.searches} search${note.searches === 1 ? '' : 'es'}) and found nothing usable.`}
        {' '}Confidence {note.confidence}.
      </div>
      {pages > 0 && (
        <div>
          <strong>Sources</strong>
          <ul className="cc-sources">
            {note.sources.map((s, i) => (
              <li key={i}>
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.title || s.url}
                </a>
                {s.used && <span className="used"> · {s.used}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <strong>{note.doubts.length ? `${note.doubts.length} bar${note.doubts.length === 1 ? '' : 's'} still in doubt` : 'No bars in doubt'}</strong>
        {note.doubts.length > 0 && (
          <ul className="cc-doubts">
            {note.doubts.map((d, i) => (
              <li key={i}>
                <strong>
                  {sectionName(d.section)}, bar {d.bar}
                </strong>
                : {doubtText(d)}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
