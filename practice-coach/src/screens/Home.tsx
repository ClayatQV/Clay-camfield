import { AssessmentCard } from '../components/AssessmentCard'
import { CoachReview } from '../components/CoachReview'
import { Icon } from '../components/Icon'
import { WeekStrip } from '../components/WeekStrip'
import { LESSONS } from '../content/lessons'
import { diffDays, formatLong, weekStart } from '../lib/dates'
import { useStats, useToday } from '../lib/hooks'
import { href } from '../lib/router'
import { ytThumb } from '../lib/youtube'
import { activePlanOf, currentWeek, itemHref, KIND_NAMES } from '../plan/plans'
import { useData } from '../store/store'

/** Day-of-year style rotation so picks change daily but stay stable all day. */
const dayIndex = (key: string) => Math.abs(diffDays('2026-01-01', key))

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export function Home() {
  const data = useData()
  const today = useToday()
  const plan = activePlanOf(data)
  const week = currentWeek(plan)
  const stats = useStats(data, today)
  const latest = data.assessment.results[data.assessment.results.length - 1]
  const vision = data.ai.result?.vision ?? latest?.vision
  const todays = stats.byDay.get(today) ?? []
  const minutesToday = todays.reduce((s, x) => s + x.minutes, 0)
  const items = week?.items ?? []

  // Song of the day: rotate through the plan's songs.
  const songs = plan ? plan.weeks.flatMap((w) => w.items.filter((i) => i.kind === 'song')) : []
  const songOfDay = songs.length ? songs[dayIndex(today) % songs.length] : null

  // Our pick: an approved song lesson, rotating daily.
  const lessons = LESSONS.filter((l) => (data.lessonState[l.id]?.status ?? l.status) === 'approved' && l.kind === 'song')
  const pick = lessons.length ? lessons[dayIndex(today) % lessons.length] : null

  // Listen this week: this week's listen items → the AI results' list → the assessment's list; rotating weekly.
  const wk = Math.floor(dayIndex(weekStart(today)) / 7)
  type Listen = { artist: string; album?: string; genre?: string; sub?: string; why?: string }
  const listenItems = items.filter((i) => i.kind === 'listen')
  const pool: Listen[] = listenItems.length
    ? listenItems.map((i) => {
        const [artist, album] = i.title.split(/\s+[—–-]\s+/)
        return { artist, album, why: i.sub }
      })
    : data.ai.result?.taste.listening.length
      ? data.ai.result.taste.listening.map((l) => ({ artist: l.artist, album: l.album ?? undefined, genre: l.genre, why: l.why }))
      : (latest?.listening ?? []).map((l) => ({ artist: l.artist, genre: l.genre, sub: l.era }))
  const listen = listenItems.length ? pool : pool.length ? [pool[wk % pool.length], pool[(wk + 1) % pool.length]].filter((x, i, a) => a.indexOf(x) === i) : []
  const labItems = items.filter((i) => i.kind === 'lab' && i.ref)

  return (
    <div className="screen home">
      <header className="screen-head">
        <span className="eyebrow">{formatLong(today)}</span>
        <h1>{greeting()}.</h1>
      </header>

      <div className="home-grid">
        <div className="home-main">
          {vision?.statement ? (
            <section className="card vision-card">
              <span className="eyebrow">Your vision</span>
              <blockquote className="vision-quote">“{vision.statement}”</blockquote>
            </section>
          ) : (
            <AssessmentCard />
          )}

          {plan && week ? (
            <section className="card jump">
              <span className="eyebrow">
                {plan.title} · module {plan.current + 1} of {plan.weeks.length}
              </span>
              <h2>{week.title}</h2>
              {items.length > 0 ? (
                <ul className="today-parts">
                  {items.slice(0, 7).map((it) => (
                    <li key={it.id} className={it.done ? 'done' : ''}>
                      <Icon name={it.done ? 'check' : 'play'} size={14} />
                      <span>
                        <strong>{KIND_NAMES[it.kind]}:</strong> {it.title}
                      </span>
                    </li>
                  ))}
                  {items.length > 7 && <li className="small muted">and {items.length - 7} more</li>}
                </ul>
              ) : (
                <p className="small muted">Nothing in this module yet.</p>
              )}
              <a className="btn primary big block" href={href('/practice')}>
                <Icon name="play" /> {minutesToday ? `Today · ${minutesToday} min so far` : 'Open today'}
              </a>
            </section>
          ) : (
            <section className="card jump">
              <span className="eyebrow">No plan running</span>
              <h2>Practice anything, or start a plan</h2>
              <p className="small muted">Open a song, a lesson, a concept or the Lab and the time counts. A plan is modules of things to open; every line of it is yours to change.</p>
              <div className="row">
                <a className="btn primary grow" href={href('/plan/start')}>
                  Start a plan
                </a>
                <a className="btn grow" href={href('/practice')}>
                  Today
                </a>
              </div>
            </section>
          )}

          {labItems.length > 0 && (
            <section className="card">
              <h2>This module’s drills</h2>
              <div className="chips wrap">
                {labItems.map((l) => (
                  <a key={l.id} className="chip" href={href(itemHref(l)!)}>
                    {l.title}
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="home-side">
          <section className="card">
            <div className="row-between">
              <h2>Streak</h2>
              <span className="pill fire">
                <Icon name="fire" size={16} /> {stats.current} days
              </span>
            </div>
            <WeekStrip practiced={(d) => stats.practiced.has(d)} frozen={stats.frozen} today={today} />
          </section>

          <CoachReview />

          {songOfDay && (
            <section className="card">
              <span className="eyebrow">Song of the day</span>
              <h3>{songOfDay.title}</h3>
              {songOfDay.sub && <p className="small muted">{songOfDay.sub}</p>}
              {itemHref(songOfDay) && (
                <a className="btn sm" href={href(itemHref(songOfDay)!)}>
                  <Icon name="play" size={16} /> Open in the app
                </a>
              )}
            </section>
          )}

          {pick && (
            <a className="card-link" href={href(`/lessons/${pick.id}`)}>
              <section className="card pick">
                <span className="eyebrow">Our pick</span>
                <div className="thumb">
                  <img src={ytThumb(data.lessonState[pick.id]?.youtubeId ?? pick.youtubeId)} alt="" loading="lazy" onError={(e) => ((e.currentTarget as HTMLImageElement).style.visibility = 'hidden')} />
                </div>
                <h3>{pick.title}</h3>
                <p className="small muted">
                  {pick.artist}
                  {pick.summary ? ` — ${pick.summary}` : ''}
                </p>
              </section>
            </a>
          )}

          {listen.length > 0 && (
            <section className="card">
              <span className="eyebrow">Listen this week</span>
              {listen.map((l) => (
                <div key={`${l.artist}|${l.album ?? ''}`} className="listen-row">
                  <div className="grow">
                    <strong>{l.artist}</strong>
                    {l.album && <span> — {l.album}</span>}
                    <div className="small muted">
                      {[l.genre, l.sub, l.why].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <a className="btn sm" href={`https://open.spotify.com/search/${encodeURIComponent(`${l.artist} ${l.album ?? ''}`.trim())}`} target="_blank" rel="noreferrer">
                    Spotify
                  </a>
                </div>
              ))}
            </section>
          )}

          {vision?.statement && <AssessmentCard />}
        </div>
      </div>
    </div>
  )
}
