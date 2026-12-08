declare module 'essentia.js/dist/essentia-wasm.es.js' {
  export const EssentiaWASM: unknown
}
declare module 'essentia.js/dist/essentia.js-core.es.js' {
  type Vec = { size(): number; get(i: number): number; delete(): void }
  export default class Essentia {
    constructor(wasm: unknown, isDebug?: boolean)
    version: string
    arrayToVector(a: Float32Array): Vec
    vectorToArray(v: Vec): Float32Array
    RhythmExtractor2013(signal: Vec, maxTempo?: number, method?: string, minTempo?: number): { bpm: number; ticks: Vec; confidence: number; estimates: Vec; bpmIntervals: Vec }
    KeyExtractor(signal: Vec): { key: string; scale: string; strength: number }
    shutdown(): void
  }
}
