import { Icon } from '../components/Icon'
import { PracticeTabs } from '../components/PracticeTabs'
import { allLessons, type ResolvedLesson } from '../lib/lessons'
import { href, navigate } from '../lib/router'
import { ytThumb } from '../lib/youtube'
import { useData } from '../store/store'

/**
 * The Library face of Practice: everything learnable in the app. A song or solo
 * is listed once its video shows the tabs on screen with the recording; the
 * rest wait below, plainly, until a video is checked on the lesson page.
 * (Dec 15: the Approved / To review / Rejected filters were a curation tool,
 * not something a player should see.)
 */
export function Lessons({ query }: { query: URLSearchParams }) {
  const data = useData()
  const lessons = allLessons(data)
  const tag = query.get('tag') || ''

  const ready = lessons.filter((l) => l.effectiveStatus === 'approved')
  const waiting = lessons.filter((l) => l.effectiveStatus === 'candidate')
  const tags = [...new Set(ready.flatMap((l) => l.concepts))].sort((a, b) => a.localeCompare(b))
  if (tag && !tags.includes(tag)) tags.unshift(tag)
  const shown = tag ? ready.filter((l) => l.concepts.includes(tag)) : ready

  const go = (t: string) => navigate('/lessons' + (t ? '?tag=' + encodeURIComponent(t) : ''), { replace: true })

  return (
    <div className="screen">
      <PracticeTabs current="library" />
      <div className="screen-head">
        <span className="eyebrow">Practice</span>
        <h1>Library</h1>
      </div>

      {tags.length > 0 && (
        <div className="chips" role="group" aria-label="Concept">
          <button className="chip" aria-pressed={!tag} onClick={() => go('')}>
            All concepts
          </button>
          {tags.map((t) => (
            <button key={t} className="chip" aria-pressed={tag === t} onClick={() => go(tag === t ? '' : t)}>
              {t}
            </button>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <div className="card empty">
          <Icon name="lessons" size={32} />
          <p>Nothing tagged “{tag}” yet.</p>
          <button className="btn" onClick={() => go('')}>
            Show all concepts
          </button>
        </div>
      ) : (
        <div className="stack lesson-card-grid">
          {shown.map((l) => (
            <LessonCard key={l.id} l={l} />
          ))}
        </div>
      )}

      {waiting.length > 0 && !tag && (
        <section className="stack-sm lesson-waiting-list" aria-label="No checked video yet">
          <h2>No checked video yet</h2>
          <p className="small muted">These are waiting on a video that shows the tabs on screen with the recording. Open one to check a candidate.</p>
          {waiting.map((l) => (
            <a key={l.id} className="card flat lesson-waiting" href={href(`/lessons/${l.id}`)}>
              <strong>{l.title}</strong>
              <span className="small muted">
                {l.artist}
                {l.verification ? ` · ${l.verification}` : ''}
              </span>
            </a>
          ))}
        </section>
      )}
    </div>
  )
}

function LessonCard({ l }: { l: ResolvedLesson }) {
  return (
    <article className="card lesson-card">
      <a href={href(`/lessons/${l.id}`)} className="lesson-link">
        <div className="thumb">
          <img src={ytThumb(l.effectiveVideo)} alt="" loading="lazy" onError={(e) => ((e.currentTarget as HTMLImageElement).style.visibility = 'hidden')} />
          <span className="thumb-kind">{l.kind === 'concept' ? 'Concept' : 'Song'}</span>
        </div>
        <div className="stack-sm" style={{ gap: 2, minWidth: 0 }}>
          <strong className="lesson-title">{l.title}</strong>
          <span className="small muted">
            {l.artist}
            {l.year ? ` · ${l.year}` : ''}
          </span>
          <span className="small muted">
            {l.barMap?.length ? `Bar map · ${l.moments?.length ?? 0} loops` : l.kind === 'concept' ? 'Concept video' : 'Analysis coming'}
          </span>
        </div>
      </a>
      <div className="row" style={{ gap: 4 }}>
        {l.concepts.slice(0, 4).map((c) => (
          <span key={c} className="tag">
            {c}
          </span>
        ))}
        {l.concepts.length > 4 && <span className="tag">+{l.concepts.length - 4}</span>}
      </div>
    </article>
  )
}
