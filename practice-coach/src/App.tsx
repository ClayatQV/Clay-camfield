import { useEffect, useState } from 'react'
import { Shell } from './components/Shell'
import { ToastHost } from './components/Toast'
import { useRoute } from './lib/router'
import { applyTheme } from './lib/theme'
import { useData } from './store/store'
import { Today } from './screens/Today'
import { Home } from './screens/Home'
import { Progress } from './screens/Progress'
import { Plan } from './screens/Plan'
import { Lessons } from './screens/Lessons'
import { LessonPage } from './screens/LessonPage'
import { Lab } from './screens/Lab'
import { Settings } from './screens/Settings'
import { NotFound } from './screens/NotFound'
import { Assessment } from './screens/Assessment'
import { AssessmentResults } from './screens/AssessmentResults'
import { AssessmentHub } from './screens/AssessmentHub'
import { AiAssessment } from './screens/AiAssessment'
import { AiResults } from './screens/AiResults'
import { BuildPlan } from './screens/BuildPlan'
import { EarGuide } from './screens/EarGuide'
import { SongPage } from './screens/SongPage'
import { ExercisePage } from './screens/practice/ExercisePage'
import { RoutinePage } from './screens/practice/RoutinePage'
import { ConceptPage } from './screens/ConceptPage'
import { Gig } from './screens/gig/Gig'
import { GigSetlist } from './screens/gig/GigSetlist'
import { GigSong } from './screens/gig/GigSong'
import { GigPerform } from './screens/gig/GigPerform'
import { GigPrintSet } from './screens/gig/GigPrintSet'
import { installPageTracking, trackPage } from './lib/events'
import { installActiveTracking, setEngaged, trackActive } from './lib/activeTime'
import { settleStaleDraft } from './lib/settle'
import { useToday } from './lib/hooks'
import { formatShort } from './lib/dates'
import { toast } from './components/Toast'
import { applyUpdate } from './lib/sw'

export function App() {
  const route = useRoute()
  const { settings, draft } = useData()
  const today = useToday()
  const [updateReady, setUpdateReady] = useState(false)

  useEffect(() => {
    applyTheme(settings.theme)
    if (settings.theme !== 'system') return
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    const on = () => applyTheme('system')
    mq?.addEventListener?.('change', on)
    return () => mq?.removeEventListener?.('change', on)
  }, [settings.theme])

  useEffect(() => {
    const on = () => setUpdateReady(true)
    window.addEventListener('pc:update-ready', on)
    return () => window.removeEventListener('pc:update-ready', on)
  }, [])

  // Scroll to top on route change (but not on query-only changes within the Lab).
  useEffect(() => {
    window.scrollTo(0, 0)
    trackPage(route.path)
  }, [route.path])
  // Counted time follows the page, and the plan item it was opened from (`pi`).
  const pi = route.query.get('pi')
  useEffect(() => {
    trackActive(route.path, pi ? new URLSearchParams({ pi }) : null)
  }, [route.path, pi])
  useEffect(() => {
    installPageTracking()
    installActiveTracking()
  }, [])

  // A running clock keeps the practice-time counter awake even with no touch.
  useEffect(() => setEngaged('timer', !!draft?.running), [draft?.running])

  // A session left running on an earlier day is settled quietly: logged when it had real time on it, dropped otherwise.
  useEffect(() => {
    const r = settleStaleDraft(today)
    if (r?.outcome === 'logged') toast(`Logged your session from ${formatShort(r.date)}`)
  }, [today])

  const [first, second] = route.segments
  let screen
  switch (first) {
    case undefined:
      screen = <Home />
      break
    case 'practice':
      screen =
        second === 'exercise' && route.segments[2] ? (
          <ExercisePage partId={route.segments[2]} query={route.query} />
        ) : second === 'routine' && route.segments[2] ? (
          <RoutinePage itemId={route.segments[2]} query={route.query} />
        ) : (
          <Today query={route.query} />
        )
      break
    case 'progress':
      screen = <Progress />
      break
    case 'plan':
      screen = <Plan segments={route.segments.slice(1)} query={route.query} />
      break
    case 'concept':
      screen = <ConceptPage slug={decodeURIComponent(second ?? '')} query={route.query} />
      break
    case 'lessons':
      screen = second ? <LessonPage id={decodeURIComponent(second)} query={route.query} /> : <Lessons query={route.query} />
      break
    case 'lab':
      screen = <Lab query={route.query} />
      break
    case 'ear':
      screen = <EarGuide query={route.query} />
      break
    case 'song':
      screen = <SongPage query={route.query} />
      break
    case 'gig':
      screen =
        second === 'set' && route.segments[2] ? (
          <GigSetlist id={route.segments[2]} />
        ) : second === 'song' && route.segments[2] ? (
          <GigSong id={route.segments[2]} query={route.query} />
        ) : second === 'perform' ? (
          <GigPerform setId={route.segments[2] === 'set' ? route.segments[3] : undefined} songId={route.segments[2] === 'song' ? route.segments[3] : undefined} query={route.query} />
        ) : second === 'print' && route.segments[2] === 'set' && route.segments[3] ? (
          <GigPrintSet id={route.segments[3]} />
        ) : (
          <Gig />
        )
      break
    case 'settings':
      screen = <Settings />
      break
    case 'assessment':
      screen =
        second === 'results' ? (
          <AssessmentResults id={route.segments[2]} />
        ) : second === 'tap' ? (
          <Assessment />
        ) : second === 'ai' ? (
          route.segments[2] === 'results' ? (
            <AiResults />
          ) : (
            <AiAssessment />
          )
        ) : second === 'build' ? (
          <BuildPlan />
        ) : (
          <AssessmentHub />
        )
      break
    default:
      screen = <NotFound />
  }

  const fullscreen = (first === 'assessment' && (second === 'tap' || (second === 'ai' && route.segments[2] !== 'results'))) || (first === 'gig' && (second === 'perform' || second === 'print'))
  return (
    <div className={fullscreen ? 'app fullscreen' : 'app'}>
      {!fullscreen && <Shell path={route.path} />}
      <main className="main">{screen}</main>
      <ToastHost />
      {updateReady && !fullscreen && (
        <div className="banner" role="status">
          <span>A new version is ready.</span>
          <button className="btn sm" onClick={() => applyUpdate()}>
            Reload
          </button>
        </div>
      )}
    </div>
  )
}
