/**
 * Constant-Q transform that matches librosa.cqt (sr 22050, hop 2048, 144 bins,
 * 24 per octave from C1, Hann window, L1 norm, scale=True, sparsity 0.01) to
 * within 0.1%, so the chord model sees the features it was trained on.
 * Single-rate: one FFT size serves every bin. Pure JS; runs in a worker.
 * Returns log(|C| + 1e-6), frames × bins.
 */
import { BTC_META } from './btcMeta'

export type CqtOptions = { sr: number; hop: number; nBins: number; bpo: number; fmin: number; sparsity: number }
export const CQT_DEFAULTS: CqtOptions = { sr: BTC_META.sr, hop: BTC_META.hop, nBins: BTC_META.nBins, bpo: BTC_META.binsPerOctave, fmin: BTC_META.fmin, sparsity: 0.01 }

type FFT = (re: Float64Array, im: Float64Array) => void

/** Iterative radix-2 complex FFT, in place, forward (e^{-2πikn/N}). */
function makeFFT(n: number): FFT {
  const levels = Math.log2(n)
  if (!Number.isInteger(levels)) throw new Error('FFT size must be a power of 2')
  const rev = new Uint32Array(n)
  for (let i = 0; i < n; i++) {
    let x = i
    let r = 0
    for (let j = 0; j < levels; j++) {
      r = (r << 1) | (x & 1)
      x >>>= 1
    }
    rev[i] = r
  }
  const cos = new Float64Array(n / 2)
  const sin = new Float64Array(n / 2)
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / n)
    sin[i] = Math.sin((2 * Math.PI * i) / n)
  }
  return (re, im) => {
    for (let i = 0; i < n; i++) {
      const j = rev[i]
      if (j > i) {
        let t = re[i]
        re[i] = re[j]
        re[j] = t
        t = im[i]
        im[i] = im[j]
        im[j] = t
      }
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1
      const step = n / size
      for (let i = 0; i < n; i += size) {
        for (let j = i, k = 0; j < i + half; j++, k += step) {
          const l = j + half
          const tre = re[l] * cos[k] + im[l] * sin[k]
          const tim = -re[l] * sin[k] + im[l] * cos[k]
          re[l] = re[j] - tre
          im[l] = im[j] - tim
          re[j] += tre
          im[j] += tim
        }
      }
    }
  }
}

/** Periodic Hann window (scipy get_window('hann', n, fftbins=True)). */
function hann(n: number): Float64Array {
  const w = new Float64Array(n)
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)
  return w
}

type BinKernel = { idx: Uint32Array; re: Float64Array; im: Float64Array; scale: number }
export type CqtBasis = { nFft: number; hop: number; nBins: number; sr: number; bins: BinKernel[]; fft: FFT }

export function buildBasis(o: Partial<CqtOptions> = {}): CqtBasis {
  const { sr, hop, nBins, bpo, fmin, sparsity } = { ...CQT_DEFAULTS, ...o }
  const alpha = (2 ** (2 / bpo) - 1) / (2 ** (2 / bpo) + 1) // librosa ≥ 0.9 filter bandwidth, gamma = 0
  const Q = 1 / alpha
  const freqs = new Float64Array(nBins)
  const lengths = new Float64Array(nBins)
  let maxLen = 0
  for (let k = 0; k < nBins; k++) {
    freqs[k] = fmin * 2 ** (k / bpo)
    lengths[k] = (Q * sr) / freqs[k]
    if (lengths[k] > maxLen) maxLen = lengths[k]
  }
  let nFft = 2 ** Math.ceil(Math.log2(maxLen))
  nFft = Math.max(nFft, 2 ** (1 + Math.ceil(Math.log2(hop))))
  const fft = makeFFT(nFft)
  const half = nFft / 2 + 1
  const bins: BinKernel[] = []
  const re = new Float64Array(nFft)
  const im = new Float64Array(nFft)
  for (let k = 0; k < nBins; k++) {
    re.fill(0)
    im.fill(0)
    const L = lengths[k]
    const lo = Math.floor(-L / 2) // np.arange(-L // 2, L // 2) with a float L
    const hi = Math.floor(L / 2)
    const ilen = hi - lo
    const w = hann(ilen)
    const sre = new Float64Array(ilen)
    const sim = new Float64Array(ilen)
    let norm = 0
    for (let i = 0; i < ilen; i++) {
      const ph = (2 * Math.PI * freqs[k] * (lo + i)) / sr
      sre[i] = Math.cos(ph) * w[i]
      sim[i] = Math.sin(ph) * w[i]
      norm += Math.hypot(sre[i], sim[i])
    }
    const start = Math.floor((nFft - ilen) / 2)
    const g = L / nFft / norm // L1-normalise, then *= lengths / n_fft
    for (let i = 0; i < ilen; i++) {
      re[start + i] = sre[i] * g
      im[start + i] = sim[i] * g
    }
    fft(re, im)
    // Sparsify: keep the largest coefficients that together hold (1 - sparsity) of the row's magnitude.
    const mags = new Float64Array(half)
    let total = 0
    for (let i = 0; i < half; i++) {
      mags[i] = Math.hypot(re[i], im[i])
      total += mags[i]
    }
    const order = Array.from({ length: half }, (_, i) => i).sort((a, b) => mags[b] - mags[a])
    let cum = 0
    let keep = 0
    for (; keep < half; keep++) {
      cum += mags[order[keep]]
      if (cum / total >= 1 - sparsity) {
        keep++
        break
      }
    }
    const idx = Uint32Array.from(order.slice(0, keep).sort((a, b) => a - b))
    const bre = new Float64Array(idx.length)
    const bim = new Float64Array(idx.length)
    for (let i = 0; i < idx.length; i++) {
      bre[i] = re[idx[i]]
      bim[i] = im[idx[i]]
    }
    bins.push({ idx, re: bre, im: bim, scale: 1 / Math.sqrt(L) })
  }
  return { nFft, hop, nBins, sr, bins, fft }
}

export type LogCqt = { frames: Float32Array; nFrames: number; nBins: number }

/** log-CQT of one mono signal (centered frames, zero padding), frames × bins. */
export function logCQT(y: Float32Array, basis: CqtBasis): LogCqt {
  const { nFft, hop, nBins, bins, fft } = basis
  const pad = nFft >> 1
  const nFrames = 1 + Math.floor((y.length + 2 * pad - nFft) / hop)
  const out = new Float32Array(nFrames * nBins)
  const re = new Float64Array(nFft)
  const im = new Float64Array(nFft)
  for (let f = 0; f < nFrames; f++) {
    const s = f * hop - pad
    for (let i = 0; i < nFft; i++) {
      const j = s + i
      re[i] = j >= 0 && j < y.length ? y[j] : 0
    }
    im.fill(0)
    fft(re, im)
    for (let k = 0; k < nBins; k++) {
      const b = bins[k]
      let cr = 0
      let ci = 0
      for (let i = 0; i < b.idx.length; i++) {
        const d = b.idx[i]
        cr += re[d] * b.re[i] - im[d] * b.im[i]
        ci += re[d] * b.im[i] + im[d] * b.re[i]
      }
      out[f * nBins + k] = Math.log(Math.hypot(cr, ci) * b.scale + 1e-6)
    }
  }
  return { frames: out, nFrames, nBins }
}

/**
 * The model's features: the CQT of each 10-second chunk of audio on its own,
 * concatenated (108 frames per chunk, so the frame rate is exactly 10/108 s).
 * `onProgress` gets 0..1.
 */
export function modelFeatures(y: Float32Array, basis: CqtBasis, onProgress?: (p: number) => void): LogCqt {
  const chunk = basis.sr * 10
  const parts: Float32Array[] = []
  let nFrames = 0
  for (let s = 0; s < y.length; s += chunk) {
    const r = logCQT(y.subarray(s, Math.min(s + chunk, y.length)), basis)
    parts.push(r.frames)
    nFrames += r.nFrames
    onProgress?.(Math.min(1, (s + chunk) / y.length))
  }
  const frames = new Float32Array(nFrames * basis.nBins)
  let off = 0
  for (const p of parts) {
    frames.set(p, off)
    off += p.length
  }
  return { frames, nFrames, nBins: basis.nBins }
}
