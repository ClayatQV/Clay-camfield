/**
 * Plays a lick: the lead notes as a plucked tone (a bend glides up over the
 * first part of the note), the chords held softly underneath, an optional
 * count-in. Loops, and reports the beat so the tab can show a playhead.
 * Same WebAudio approach as the vamp player; no samples, nothing to load.
 */
import { midiHz, parseChord as parseVampChord, voice } from '../lib/vamp.js'
import type { LickChord, LickNote } from '../content/types.js'
import { midiAt } from '../theory/fretboard.js'

export type LickPlayback = { chords: LickChord[]; notes: LickNote[]; tempo: number }

export class LickEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private startAt = 0
  private spb = 0.5
  private total = 8
  private timer: number | null = null
  private raf: number | null = null
  private onBeat: (beat: number | null) => void
  private onEnd: () => void
  /** onBeat gets the beat position (null during the count-in); onEnd fires whenever playback stops. */
  constructor(onBeat: (beat: number | null) => void, onEnd: () => void = () => {}) {
    this.onBeat = onBeat
    this.onEnd = onEnd
  }

  get playing() {
    return this.timer !== null
  }

  start(lick: LickPlayback, opts: { rate: number; loop: boolean; countIn: boolean; chords: boolean }) {
    this.stop()
    if (!this.ctx) this.ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    const ctx = this.ctx
    void ctx.resume()
    this.master = ctx.createGain()
    this.master.gain.value = 1
    this.master.connect(ctx.destination)
    this.spb = 60 / (lick.tempo * opts.rate)
    this.total = lick.chords.reduce((s, c) => Math.max(s, c.start + c.beats), 0)
    const countIn = opts.countIn ? 4 : 0
    this.startAt = ctx.currentTime + 0.05 + countIn * this.spb
    for (let i = 0; i < countIn; i++) this.click(ctx, ctx.currentTime + 0.05 + i * this.spb, i === 0)
    const scheduleCycle = (at: number) => {
      if (opts.chords) for (const c of lick.chords) this.chord(ctx, c, at + c.start * this.spb, c.beats * this.spb)
      for (const n of lick.notes) this.pluck(ctx, n, at + n.start * this.spb, n.duration * this.spb)
    }
    let cycle = 0
    scheduleCycle(this.startAt)
    const cycleLen = this.total * this.spb
    // schedule the next cycle a little before the current one ends
    this.timer = window.setInterval(() => {
      const elapsed = ctx.currentTime - this.startAt
      const next = (cycle + 1) * cycleLen
      if (elapsed > next - 0.3) {
        if (!opts.loop) {
          if (elapsed > next) this.stop()
          return
        }
        cycle++
        scheduleCycle(this.startAt + cycle * cycleLen)
      }
    }, 50)
    const tick = () => {
      const elapsed = ctx.currentTime - this.startAt
      this.onBeat(elapsed < 0 ? null : (elapsed / this.spb) % this.total)
      this.raf = requestAnimationFrame(tick)
    }
    this.raf = requestAnimationFrame(tick)
  }

  stop() {
    const wasPlaying = this.timer !== null
    if (this.timer !== null) clearInterval(this.timer)
    this.timer = null
    if (this.raf !== null) cancelAnimationFrame(this.raf)
    this.raf = null
    const m = this.master
    const ctx = this.ctx
    if (m && ctx) {
      const now = ctx.currentTime
      m.gain.cancelScheduledValues(now)
      m.gain.setValueAtTime(m.gain.value, now)
      m.gain.linearRampToValueAtTime(0, now + 0.06)
      setTimeout(() => m.disconnect(), 200)
    }
    this.master = null
    this.onBeat(null)
    if (wasPlaying) this.onEnd()
  }

  private out(ctx: AudioContext): AudioNode {
    return this.master ?? ctx.destination
  }

  private click(ctx: AudioContext, t: number, strong: boolean) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'square'
    o.frequency.value = strong ? 1600 : 1100
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.005)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03)
    o.connect(g).connect(this.out(ctx))
    o.start(t)
    o.stop(t + 0.06)
  }

  /** A guitar-ish pluck: two detuned triangles through a low-pass that closes as the note decays. */
  private pluck(ctx: AudioContext, n: LickNote, t: number, len: number) {
    const midi = midiAt(n)
    const hz = midiHz(midi)
    const g = ctx.createGain()
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(Math.min(6000, hz * 6), t)
    f.frequency.exponentialRampToValueAtTime(Math.max(400, hz * 1.5), t + Math.min(0.6, len))
    const dur = Math.max(0.08, len * 0.95)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.08, t + Math.min(0.25, dur * 0.5))
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    for (const detune of [0, 4]) {
      const o = ctx.createOscillator()
      o.type = 'triangle'
      o.detune.value = detune
      o.frequency.setValueAtTime(hz, t)
      if (n.bend) {
        // the bend reaches pitch about a third of the way in and stays
        o.frequency.setValueAtTime(hz, t + 0.02)
        o.frequency.exponentialRampToValueAtTime(midiHz(midi + n.bend), t + Math.min(0.35, len * 0.4))
      }
      o.connect(f)
      o.start(t)
      o.stop(t + dur + 0.05)
    }
    f.connect(g).connect(this.out(ctx))
  }

  private chord(ctx: AudioContext, c: LickChord, t: number, len: number) {
    const chord = parseVampChord(c.symbol)
    if (!chord) return
    const v = voice(chord)
    this.hold(ctx, midiHz(v.bass), t, len, 'sine', 0.12)
    for (const m of v.notes) this.hold(ctx, midiHz(m), t, len, 'triangle', 0.028)
  }

  private hold(ctx: AudioContext, hz: number, t: number, len: number, type: OscillatorType, gain: number) {
    const o = ctx.createOscillator()
    const f = ctx.createBiquadFilter()
    const g = ctx.createGain()
    o.type = type
    o.frequency.value = hz
    f.type = 'lowpass'
    f.frequency.value = Math.min(3000, hz * 4)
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
