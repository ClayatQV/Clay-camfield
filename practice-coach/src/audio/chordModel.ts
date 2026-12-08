/**
 * Frame-level chord recognition with the BTC model in onnxruntime-web (WASM).
 * Features in (log-CQT frames × 144), one label per frame out, 170 classes:
 * 12 roots × 14 qualities, plus X (some other chord) and N (no chord).
 */
import type { InferenceSession as Session, Tensor as TensorT } from 'onnxruntime-web'
import { BTC_META } from './btcMeta'

type Ort = { InferenceSession: typeof Session; Tensor: typeof TensorT; env: { wasm: { numThreads?: number } } }

let ortPromise: Promise<Ort> | null = null
/** The runtime finds its .wasm next to itself (Vite emits it as an asset of the worker chunk). */
async function loadOrt(): Promise<Ort> {
  if (!ortPromise) {
    ortPromise = (async () => {
      const ort = await import('onnxruntime-web/wasm')
      const o = ort as unknown as Ort
      o.env.wasm.numThreads = 1 // no SharedArrayBuffer without COOP/COEP headers; single thread is fine for a song
      return o
    })()
  }
  return ortPromise
}

export type ChordModel = { run: (frames: Float32Array, nFrames: number, onProgress?: (p: number) => void) => Promise<FrameLabels> }
export type FrameLabels = { labels: Int16Array; confidence: Float32Array }

export async function loadChordModel(modelUrl: string): Promise<ChordModel> {
  const ort = await loadOrt()
  const bytes = new Uint8Array(await (await fetch(modelUrl)).arrayBuffer())
  const session = await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] })
  const T = BTC_META.timestep
  const F = BTC_META.nBins
  const V = BTC_META.vocab.length
  return {
    async run(frames, nFrames, onProgress) {
      const padded = Math.ceil(nFrames / T) * T
      const x = new Float32Array(padded * F)
      for (let i = 0; i < nFrames * F; i++) x[i] = (frames[i] - BTC_META.mean) / BTC_META.std
      const labels = new Int16Array(nFrames)
      const confidence = new Float32Array(nFrames)
      const windows = padded / T
      for (let t = 0; t < windows; t++) {
        const input = new ort.Tensor('float32', x.subarray(t * T * F, (t + 1) * T * F), [1, T, F])
        const out = (await session.run({ frames: input })).logprobs.data as Float32Array
        for (let i = 0; i < T; i++) {
          const fi = t * T + i
          if (fi >= nFrames) break
          let best = 0
          for (let c = 1; c < V; c++) if (out[i * V + c] > out[i * V + best]) best = c
          labels[fi] = best
          confidence[fi] = Math.exp(out[i * V + best])
        }
        onProgress?.((t + 1) / windows)
      }
      return { labels, confidence }
    },
  }
}

/** Collapse frame labels into timed segments with the model's label strings ("F#:7", "B:maj7", "N"). */
export type ChordSegment = { start: number; end: number; label: string; confidence: number }
export function toSegments(fl: FrameLabels, fps = BTC_META.fps): ChordSegment[] {
  const out: ChordSegment[] = []
  const { labels, confidence } = fl
  let start = 0
  let sum = 0
  for (let i = 0; i <= labels.length; i++) {
    if (i < labels.length && labels[i] === labels[start]) {
      sum += confidence[i]
      continue
    }
    out.push({ start: start * fps, end: i * fps, label: BTC_META.vocab[labels[start]], confidence: sum / (i - start) })
    start = i
    sum = i < labels.length ? confidence[i] : 0
  }
  return out
}
