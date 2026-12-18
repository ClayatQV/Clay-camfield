import { useEffect, useRef, useState } from 'react'
import { logEvent } from '../lib/events'
import { midiHz, parseVamp, voice, type VampBar } from '../lib/vamp'
import { Icon } from './Icon'

/**
 * A looping backing vamp made in the browser: bass on beat one, a chord stab
 * on beats one and three, a quiet click on every beat. Enough to practise
 * "half-whole diminished over G7, resolve on beat one" without a record.
 */
export function VampPlayer({ initial, bpm: initialBpm = 80, label }: { initial: VampBar[]; bpm?: number; label?: string }) {
  const [text, setText] = useState(initial.map((b) => b.chord.symbol).join(' | '))
  const [bars, setBars] = useState<VampBar[]>(initial)
  const [bpm, setBpm] = useState(initialBpm)
  const [on, setOn] = useState(false)
  const [cur, setCur] = useState(-1)
  const eng = useRef<Engine | null>(null)

  useEffect(() => {
    const parsed = parseVamp(text)
    setBars(parsed)
    eng.current?.setBars(parsed)
  }, [text])
  useEffect(() => {
    eng.current?.setBpm(bpm)
  }, [bpm])
  useEffect(() => () => eng.current?.stop(), [])

  const toggle = () => {
    if (on) {
      eng.current?.stop()
      setOn(false)
      setCur(-1)
      return
    }
    if (!bars.length) return
    if (!eng.current) eng.current = new Engine(setCur)
    eng.current.setBars(bars)
    eng.current.setBpm(bpm)
    eng.current.start()
    setOn(true)
    logEvent('vamp', { chords: bars.map((b) => b.chord.symbol).join(' '), bpm })
  }

  return (
    <section className="card vamp">
      <div className="row-between">
        <span className="label">{label ?? 'Vamp'}</span>
        <span className="small muted">bass · held chords · click</span>
      </div>
      <div className="vamp-bars" aria-live="polite">
        {bars.map((b, i) => (
          <span key={i} className={`vamp-bar${i === cur ? ' on' : ''}`}>
            {b.chord.symbol}
          </span>
        ))}
        {!bars.length && <span className="small muted">Type chords like G7 | Cmaj7 | Am7 | D7</span>}
      </div>
      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <button className={`btn primary${on ? ' amber' : ''}`} style={{ minWidth: 120 }} onClick={toggle} disabled={!bars.length}>
          <Icon name={on ? 'pause' : 'play'} size={18} /> {on ? 'Stop' : 'Loop it'}
        </button>
        <label className="row" style={{ gap: 6, alignItems: 'center' }}>
          <button className="btn icon sm" aria-label="Slower" onClick={() => setBpm((b) => Math.max(40, b - 5))}>
            −
          </button>
          <span className="mono">{bpm} bpm</span>
          <button className="btn icon sm" aria-label="Faster" onClick={() => setBpm((b) => Math.min(220, b + 5))}>
            +
          </button>
        </label>
        <input className="input grow" value={text} onChange={(e) => setText(e.target.value)} aria-label="Chords, one bar per |" placeholder="G7 | G7 | Cmaj7 | Cmaj7" />
      </div>
    </section>
  )
}

/* ---------------- audio engine (lookahead scheduler) ---------------- */

class Engine {
  private ctx: AudioContext | null = null
  /** everything plays through this, so Stop can fade a held chord out at once */
  private master: GainNode | null = null
  private bars: VampBar[] = []
  private bpm = 80
  private timer: number | null = null
  private nextTime = 0
  private pos = { bar: 0, beat: 0 }
  private onBar: (i: number) => void
  constructor(onBar: (i: number) => void) {
    this.onBar = onBar
  }
  setBars(b: VampBar[]) {
    this.bars = b
    if (this.pos.bar >= b.length) this.pos = { bar: 0, beat: 0 }
  }
  setBpm(b: number) {
    this.bpm = b
  }
  start() {
    if (!this.ctx) this.ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    void this.ctx.resume()
    this.master = this.ctx.createGain()
    this.master.gain.value = 1
    this.master.connect(this.ctx.destination)
    this.pos = { bar: 0, beat: 0 }
    this.nextTime = this.ctx.currentTime + 0.1
    this.timer = window.setInterval(() => this.schedule(), 25)
  }
  stop() {
    if (this.timer !== null) clearInterval(this.timer)
    this.timer = null
    // Held chords would otherwise ring to the end of their bar after Stop.
    const m = this.master
    const ctx = this.ctx
    if (m && ctx) {
      const now = ctx.currentTime
      m.gain.cancelScheduledValues(now)
      m.gain.setValueAtTime(m.gain.value, now)
      m.gain.linearRampToValueAtTime(0, now + 0.08)
      setTimeout(() => m.disconnect(), 300)
    }
    this.master = null
  }
  private schedule() {
    const ctx = this.ctx
    if (!ctx || !this.bars.length) return
    while (this.nextTime < ctx.currentTime + 0.15) {
      const bar = this.bars[this.pos.bar]
      const t = this.nextTime
      this.play(bar, this.pos.beat, t)
      if (this.pos.beat === 0) {
        const i = this.pos.bar
        setTimeout(() => this.onBar(i), Math.max(0, (t - ctx.currentTime) * 1000))
      }
      this.nextTime += 60 / this.bpm
      this.pos.beat += 1
      if (this.pos.beat >= bar.beats) {
        this.pos.beat = 0
        this.pos.bar = (this.pos.bar + 1) % this.bars.length
      }
    }
  }
  private play(bar: VampBar, beat: number, t: number) {
    const ctx = this.ctx!
    const spb = 60 / this.bpm
    // click
    this.tone(ctx, beat === 0 ? 1600 : 1100, t, 0.03, 'square', beat === 0 ? 0.05 : 0.03)
    if (beat !== 0) return
    // The chord holds for the whole bar (Clay, Dec 15: "those need to be at least
    // sustained notes"): bass and voices start together, sit at a soft level, and
    // let go just before the next bar so the change is clean.
    const len = bar.beats * spb
    const v = voice(bar.chord)
    this.hold(ctx, midiHz(v.bass), t, len, 'sine', 0.2)
    for (const n of v.notes) this.hold(ctx, midiHz(n), t, len, 'triangle', 0.05)
  }
  private out(ctx: AudioContext): AudioNode {
    return this.master ?? ctx.destination
  }
  /** A short sound: the click. */
  private tone(ctx: AudioContext, hz: number, t: number, dur: number, type: OscillatorType, gain: number) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.value = hz
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(this.out(ctx))
    o.start(t)
    o.stop(t + dur + 0.05)
  }
  /** A note that holds: 30 ms in, flat, a short release before the end; a low-pass takes the edge off the triangle. */
  private hold(ctx: AudioContext, hz: number, t: number, len: number, type: OscillatorType, gain: number) {
    const o = ctx.createOscillator()
    const f = ctx.createBiquadFilter()
    const g = ctx.createGain()
    o.type = type
    o.frequency.value = hz
    f.type = 'lowpass'
    f.frequency.value = Math.min(4000, hz * 4)
    const rel = Math.min(0.12, len * 0.15)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.03)
    g.gain.setValueAtTime(gain, t + len - rel)
    g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    o.connect(f).connect(g).connect(this.out(ctx))
    o.start(t)
    o.stop(t + len + 0.05)
  }
}
