import { useRef, useState } from 'react'
import { activePlanOf } from '../plan/plans'
import { toast } from '../components/Toast'
import { CLICK_TONES, getClick, setClick, testClick } from '../lib/click'
import { setPasscode } from '../ai/actions'
import { verifyPasscode } from '../ai/client'
import { useAiStatus } from '../ai/hooks'
import { formatLong } from '../lib/dates'
import { href } from '../lib/router'
import {
  buildBackup,
  exportFileName,
  importBackup,
  resetAll,
  storageHealthy,
  update,
  updateSettings,
  useData,
  type Theme,
} from '../store/store'

export function Settings() {
  const data = useData()
  const s = data.settings
  const plan = activePlanOf(data)
  const fileRef = useRef<HTMLInputElement>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [click, setClickState] = useState(getClick)
  const changeClick = (patch: Partial<typeof click>) => {
    setClick(patch)
    setClickState((c) => ({ ...c, ...patch }))
  }

  function doExport() {
    const blob = new Blob([JSON.stringify(buildBackup(), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = exportFileName()
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
    toast('Backup downloaded')
  }

  async function onImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      const msg = importBackup(await f.text())
      setClickState(getClick())
      toast(msg, 3200)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Import failed', 4000)
    }
  }


  return (
    <div className="screen">
      <div className="screen-head">
        <span className="eyebrow">Settings</span>
        <h1>Settings</h1>
      </div>

      {!storageHealthy() && (
        <div className="card" style={{ borderColor: 'var(--red)' }}>
          <strong>Your browser isn't saving data.</strong>
          <p className="small muted">Private browsing or full storage can block saving. Export a backup before closing the app.</p>
        </div>
      )}

      <section className="card">
        <h2>Plan</h2>
        {plan ? (
          <p className="small">
            Running: <strong>{plan.title}</strong> · module {plan.current + 1} of {plan.weeks.length}
            {plan.currentSince ? `, on it since ${formatLong(plan.currentSince)}` : ''}. <a href={href('/plan')}>Open the plan</a>
          </p>
        ) : (
          <p className="small muted">
            No plan running. <a href={href('/plan/start')}>Start one</a>; paused plans wait there.
          </p>
        )}
        <p className="small muted">Modules have no dates: a module is done when you say so. The Plan page reminds you after {plan?.nudgeDays ?? 10} days on one module (change it there).</p>
      </section>

      <section className="card">
        <h2>Session</h2>
        <div className="field">
          <span className="label">Session length</span>
          <p className="small muted">Each routine has its own length: on the routine page tap Edit next to the minutes, or Scale in the module editor. The parts keep their shares at any length, 10 minutes or 3 hours.</p>
        </div>
        <div className="field">
          <span className="label">Practice page</span>
          <div className="seg full" role="group" aria-label="Practice page mode">
            <button aria-pressed={!s.guided} onClick={() => updateSettings({ guided: false })}>
              List · all four parts
            </button>
            <button aria-pressed={s.guided} onClick={() => updateSettings({ guided: true })}>
              Guided · one part at a time
            </button>
          </div>
        </div>
        <div className="field">
          <span className="label">Chime when a part reaches its minutes</span>
          <div className="seg full" role="group" aria-label="Chime">
            <button aria-pressed={!s.chime} onClick={() => updateSettings({ chime: false })}>
              Off
            </button>
            <button aria-pressed={s.chime} onClick={() => updateSettings({ chime: true })}>
              On
            </button>
          </div>
          <p className="small muted">Sounds only at the moment the clock crosses the target while you're on the page. Nothing plays when you open a tab.</p>
        </div>
        <div className="field">
          <label htmlFor="ladder">Speed ladder: passes per speed</label>
          <input
            id="ladder"
            className="input"
            type="number"
            inputMode="numeric"
            min={1}
            max={20}
            value={s.ladderPasses}
            onChange={(e) => updateSettings({ ladderPasses: Math.min(20, Math.max(1, Math.round(Number(e.target.value) || 1))) })}
          />
        </div>
      </section>

      <section className="card">
        <h2>Metronome click</h2>
        <p className="small muted">Used by Fretboard Lab's click. You can also change it in the Lab under "Click".</p>
        <div className="field">
          <label htmlFor="click-vol">
            Volume <span className="muted">· {click.vol}%</span>
          </label>
          <input
            id="click-vol"
            className="range"
            type="range"
            min={0}
            max={100}
            step={5}
            value={click.vol}
            onChange={(e) => changeClick({ vol: Number(e.target.value) })}
          />
        </div>
        <div className="field">
          <span className="label">Tone</span>
          <div className="seg full" role="group" aria-label="Click tone">
            {CLICK_TONES.map((t) => (
              <button key={t.id} aria-pressed={click.tone === t.id} onClick={() => changeClick({ tone: t.id })}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <button className="btn" onClick={() => testClick()}>
          Test click
        </button>
      </section>

      <section className="card">
        <h2>Assessment</h2>
        <p className="small muted">The questions the coach writes plans from. Retake it any time; Start a plan can draft from it.</p>
        <a className="btn" href={href('/assessment')}>
          Open the assessment
        </a>
      </section>

      <AiCoachSettings />

      <section className="card">
        <h2>Activity log</h2>
        <p className="small muted">
          The app records what you do in it (pages, timers, Lab tempo, loops, videos, song picks) on this device, so the coach can see how you actually practice. Nothing leaves the device except a daily summary when you ask the coach for a review.
          {' '}{data.events.length} lines kept, 60 days at most.
        </p>
        <div className="row">
          <button className="btn" onClick={() => updateSettings({ activityLog: !s.activityLog })}>
            {s.activityLog ? 'Pause recording' : 'Resume recording'}
          </button>
          <button className="btn ghost" onClick={() => update((d) => ({ ...d, events: [] }))}>
            Clear the log
          </button>
        </div>
      </section>

      <section className="card">
        <h2>Theme</h2>
        <div className="seg full" role="group" aria-label="Theme">
          {(['system', 'light', 'dark'] as Theme[]).map((t) => (
            <button key={t} aria-pressed={s.theme === t} onClick={() => updateSettings({ theme: t })}>
              {t === 'system' ? 'Auto' : t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Your data</h2>
        <p className="small muted">
          Everything lives on this phone: {data.sessions.length} session{data.sessions.length === 1 ? '' : 's'}, lesson reviews, loops and
          settings (plus Fretboard Lab's settings). Export a backup now and then.
        </p>
        <div className="row">
          <button className="btn grow" onClick={doExport}>
            Export backup
          </button>
          <button className="btn grow" onClick={() => fileRef.current?.click()}>
            Import backup
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImportFile} />
        </div>
        {!confirmReset ? (
          <button className="btn danger" onClick={() => setConfirmReset(true)}>
            Reset everything…
          </button>
        ) : (
          <div className="card flat" style={{ borderColor: 'var(--red)' }}>
            <strong>Erase all sessions, streaks, reviews and settings on this phone?</strong>
            <p className="small muted">This can't be undone unless you have a backup.</p>
            <div className="row">
              <button className="btn grow" onClick={() => setConfirmReset(false)}>
                Cancel
              </button>
              <button
                className="btn danger grow"
                onClick={() => {
                  resetAll()
                  setClickState(getClick())
                  setConfirmReset(false)
                  toast('All data erased')
                }}
              >
                Erase
              </button>
            </div>
          </div>
        )}
      </section>

      <p className="small muted" style={{ textAlign: 'center' }}>
        Practice Coach v0.1 · local-first, no accounts, no tracking
      </p>
    </div>
  )
}

function AiCoachSettings() {
  const data = useData()
  const st = useAiStatus()
  const [code, setCode] = useState(data.ai.passcode)
  const [busy, setBusy] = useState(false)
  return (
    <section className="card">
      <h2>AI coach</h2>
      <p className="small muted">
        {st.loading
          ? 'Checking…'
          : !st.server
            ? 'Not available on this address. The coach runs on the Vercel version of the app.'
            : !st.configured
              ? 'The server is missing its API key or passcode.'
              : st.keyDead
                ? 'The server has a key, but Anthropic rejects it: it has expired or been revoked.'
                : data.ai.passcode
                  ? 'Ready.'
                  : 'Enter the passcode to unlock it.'}
      </p>
      {st.keyDead && (
        <p className="small" style={{ color: 'var(--danger, #b4473a)' }}>
          To bring the coach back: make a new key in the Anthropic Console, replace ANTHROPIC_API_KEY in the Vercel project, then redeploy. The passcode stays as it is.
        </p>
      )}
      {!st.loading && st.server && st.health?.key === 'unreachable' && <p className="small muted">Could not reach Anthropic to check the key just now; the coach may still work.</p>}
      <div className="field">
        <label htmlFor="ai-pc">Passcode</label>
        <div className="row">
          <input id="ai-pc" className="input grow" type="password" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} />
          <button
            className="btn"
            disabled={!code.trim() || busy || !st.server}
            onClick={async () => {
              setBusy(true)
              try {
                await verifyPasscode(code.trim())
                setPasscode(code)
                toast('Passcode saved')
              } catch (e) {
                toast(e instanceof Error ? e.message : 'Wrong passcode', 3200)
              } finally {
                setBusy(false)
              }
            }}
          >
            {busy ? 'Checking…' : 'Save'}
          </button>
        </div>
        <p className="small muted">Stored on this device only. It keeps strangers from using the coach on your account.</p>
      </div>
    </section>
  )
}
