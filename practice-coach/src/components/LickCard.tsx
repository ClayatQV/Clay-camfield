import { useEffect, useRef, useState } from 'react'
import { LickEngine } from '../audio/lickEngine'
import type { Lick } from '../content/types'
import { logEvent } from '../lib/events'
import { Icon } from './Icon'
import { TabView } from './TabView'

const RATES = [0.5, 0.75, 1] as const

/**
 * One lick: tab with the chords over it and the computed degree under every
 * note, play / loop / speed, the jobs, the technique note and the rule to take
 * away. Every word here is from the generated JSON; the degrees were computed.
 */
export function LickCard({ lick, compact = false }: { lick: Lick; compact?: boolean }) {
  const [beat, setBeat] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [loop, setLoop] = useState(true)
  const [rate, setRate] = useState<(typeof RATES)[number]>(1)
  const [chords, setChords] = useState(true)
  const eng = useRef<LickEngine | null>(null)
  useEffect(() => {
    eng.current = new LickEngine(setBeat, () => setPlaying(false))
    return () => eng.current?.stop()
  }, [])
  const toggle = () => {
    if (!eng.current) return
    if (playing) {
      eng.current.stop()
      setPlaying(false)
    } else {
      eng.current.start({ chords: lick.chords, notes: lick.notes, tempo: lick.tempo }, { rate, loop, countIn: true, chords })
      setPlaying(true)
      logEvent('lick', { id: lick.id, rate, loop })
    }
  }
  // changing speed or loop while playing restarts with the new setting
  useEffect(() => {
    if (playing && eng.current) eng.current.start({ chords: lick.chords, notes: lick.notes, tempo: lick.tempo }, { rate, loop, countIn: false, chords })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rate, loop, chords])

  return (
    <article className={`card lick${compact ? ' compact' : ''}`} aria-label={lick.title}>
      <div className="row-between" style={{ alignItems: 'flex-start' }}>
        <div className="grow" style={{ minWidth: 0 }}>
          <strong>{lick.title}</strong>
          <div className="small muted">
            {lick.styleTag} · {lick.tempo} bpm · {'●'.repeat(lick.level)}{'○'.repeat(3 - lick.level)}
          </div>
        </div>
        <button className={`btn sm${playing ? ' primary' : ''}`} onClick={toggle} aria-pressed={playing} aria-label={playing ? 'Stop' : 'Play'}>
          <Icon name={playing ? 'pause' : 'play'} size={14} /> {playing ? 'Stop' : 'Play'}
        </button>
      </div>
      <TabView chords={lick.chords} notes={lick.notes} analysis={lick.analysis} beat={beat} />
      <div className="row wrap small" style={{ alignItems: 'center' }}>
        <div className="seg" role="group" aria-label="Speed">
          {RATES.map((r) => (
            <button key={r} aria-pressed={rate === r} onClick={() => setRate(r)}>
              {r === 1 ? 'full' : `${r}×`}
            </button>
          ))}
        </div>
        <button className={`chip${loop ? ' on' : ''}`} aria-pressed={loop} onClick={() => setLoop(!loop)}>
          <Icon name="loop" size={12} /> loop
        </button>
        <button className={`chip${chords ? ' on' : ''}`} aria-pressed={chords} onClick={() => setChords(!chords)}>
          chords
        </button>
      </div>
      <p className="small">
        <span className="muted">Computed:</span> {lick.summary}
      </p>
      {!compact && (
        <>
          <div className="chips wrap small" aria-label="Jobs">
            {lick.jobs.map((j) => (
              <span key={j} className="tag">
                {j}
              </span>
            ))}
          </div>
          {lick.technique && <p className="small">{lick.technique}</p>}
          {lick.takeaway && (
            <p className="small takeaway">
              <strong>Take away:</strong> {lick.takeaway}
            </p>
          )}
        </>
      )}
    </article>
  )
}
