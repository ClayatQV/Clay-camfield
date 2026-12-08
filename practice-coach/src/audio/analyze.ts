/**
 * Main-thread side of the listener: decode the audio, resample it, hand it to
 * the worker, and turn what comes back into a chart.
 */
import { buildChart, type AudioChart } from './bars'
import { MODEL_PATH } from './btcMeta'
import type { ListenResult, WorkerReply, WorkerRequest } from './worker'

export type Stage = 'decode' | 'load' | 'features' | 'chords' | 'beats' | 'chart'
export const STAGE_TEXT: Record<Stage, string> = {
  decode: 'Reading the audio',
  load: 'Loading the chord model',
  features: 'Listening',
  chords: 'Naming the chords',
  beats: 'Finding the beat',
  chart: 'Writing the chart',
}
export type Progress = { stage: Stage; p: number }
export type Listened = { chart: AudioChart; raw: ListenResult }

/** Decode any audio the browser can play and resample it to mono at the given rate. */
export async function decodeTo(blob: Blob | ArrayBuffer, rates: number[]): Promise<Float32Array[]> {
  const bytes = blob instanceof Blob ? await blob.arrayBuffer() : blob
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ctx = new AC()
  let decoded: AudioBuffer
  try {
    decoded = await ctx.decodeAudioData(bytes.slice(0))
  } finally {
    void ctx.close()
  }
  const out: Float32Array[] = []
  for (const rate of rates) {
    const n = Math.ceil((decoded.length * rate) / decoded.sampleRate)
    const off = new OfflineAudioContext(1, n, rate)
    const src = off.createBufferSource()
    src.buffer = decoded
    src.connect(off.destination)
    src.start()
    const r = await off.startRendering()
    out.push(r.getChannelData(0).slice())
  }
  return out
}

/** Listen to a recording and come back with a chart. All local; takes 20–60 s for a song. */
export async function listen(audio: Blob | ArrayBuffer, onProgress: (p: Progress) => void): Promise<Listened> {
  onProgress({ stage: 'decode', p: 0 })
  const [pcm22, pcm44] = await decodeTo(audio, [22050, 44100])
  if (pcm22.length < 22050 * 5) throw new Error('That recording is too short to chart (under 5 seconds).')
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  try {
    const raw = await new Promise<ListenResult>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<WorkerReply>) => {
        const m = e.data
        if (m.type === 'progress') onProgress({ stage: m.stage, p: m.p })
        else if (m.type === 'done') resolve(m.result)
        else reject(new Error(m.message))
      }
      worker.onerror = (e) => reject(new Error(e.message || 'The listener crashed'))
      const req: WorkerRequest = { type: 'analyze', pcm22, pcm44, modelUrl: new URL(MODEL_PATH, document.baseURI).href }
      worker.postMessage(req, [pcm22.buffer, pcm44.buffer])
    })
    onProgress({ stage: 'chart', p: 0 })
    return { chart: buildChart(raw.segments, raw.beats, raw.bpm), raw }
  } finally {
    worker.terminate()
  }
}
