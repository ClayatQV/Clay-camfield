/**
 * The listening room: runs off the main thread. Takes mono PCM at 22050 Hz
 * (for the chord model) and 44100 Hz (for the beat tracker), returns timed
 * chord segments, beat times and tempo. Everything happens in the browser;
 * nothing is uploaded anywhere.
 */
import { buildBasis, modelFeatures } from './cqt'
import { tempoCheck } from './bars'
import { loadChordModel, toSegments, type ChordSegment } from './chordModel'

export type WorkerRequest = { type: 'analyze'; pcm22: Float32Array; pcm44: Float32Array; modelUrl: string }
export type WorkerReply =
  | { type: 'progress'; stage: 'load' | 'features' | 'chords' | 'beats'; p: number }
  | { type: 'done'; result: ListenResult }
  | { type: 'error'; message: string }
export type ListenResult = { segments: ChordSegment[]; beats: number[]; bpm: number; beatConfidence: number; seconds: number; retracked?: { from: number; fit: number; trackedFit: number } }

const post = (m: WorkerReply) => (self as unknown as Worker).postMessage(m)

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const msg = e.data
  if (msg.type !== 'analyze') return
  try {
    post({ type: 'progress', stage: 'load', p: 0 })
    const modelP = loadChordModel(msg.modelUrl)
    const basis = buildBasis()
    const feats = modelFeatures(msg.pcm22, basis, (p) => post({ type: 'progress', stage: 'features', p }))
    const model = await modelP
    const fl = await model.run(feats.frames, feats.nFrames, (p) => post({ type: 'progress', stage: 'chords', p }))
    const segments = toSegments(fl)
    post({ type: 'progress', stage: 'beats', p: 0 })
    let rhythm: Omit<ListenResult, 'segments' | 'seconds'> = await trackBeats(msg.pcm44)
    // If the chords say the tracker locked onto the wrong pulse, track again around the pulse the chords imply.
    const check = tempoCheck(segments, rhythm.bpm)
    if (check.ratio !== 1) {
      post({ type: 'progress', stage: 'beats', p: 0.5 })
      const again = await trackBeats(msg.pcm44, check.bpm * 0.88, check.bpm * 1.12)
      rhythm = { ...again, retracked: { from: rhythm.bpm, fit: check.fit, trackedFit: check.trackedFit } }
    }
    post({ type: 'done', result: { segments, ...rhythm, seconds: msg.pcm22.length / 22050 } })
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}

let essentia: Promise<InstanceType<typeof import('essentia.js/dist/essentia.js-core.es.js').default>> | null = null
function getEssentia() {
  if (!essentia) {
    essentia = (async () => {
      const [{ EssentiaWASM }, { default: Essentia }] = await Promise.all([import('essentia.js/dist/essentia-wasm.es.js'), import('essentia.js/dist/essentia.js-core.es.js')])
      const wasm = EssentiaWASM as { ready?: Promise<unknown> }
      if (wasm.ready) await wasm.ready
      return new Essentia(EssentiaWASM)
    })()
  }
  return essentia
}

async function trackBeats(pcm44: Float32Array, minTempo = 40, maxTempo = 208): Promise<{ beats: number[]; bpm: number; beatConfidence: number }> {
  const ess = await getEssentia()
  const vec = ess.arrayToVector(pcm44)
  try {
    const r = ess.RhythmExtractor2013(vec, Math.round(maxTempo), 'multifeature', Math.round(minTempo))
    const beats = Array.from(ess.vectorToArray(r.ticks))
    r.ticks.delete()
    return { beats, bpm: r.bpm, beatConfidence: r.confidence }
  } finally {
    vec.delete()
  }
}
