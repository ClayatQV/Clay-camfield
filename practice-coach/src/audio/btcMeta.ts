/**
 * Metadata for the BTC chord model (Park et al., ISMIR 2019; large vocabulary),
 * exported to ONNX from the authors' released checkpoint. The features are
 * log(|CQT| + 1e-6) at 22050 Hz, hop 2048, 144 bins (24 per octave from C1),
 * computed per 10-second chunk the way the authors' code does, then normalised
 * with the training mean and std. The model reads 108 frames (10 s) at a time.
 */
export const BTC_META = {
  mean: -2.2279878897355596,
  std: 1.7191329394436938,
  sr: 22050,
  hop: 2048,
  nBins: 144,
  binsPerOctave: 24,
  timestep: 108,
  fmin: 32.70319566257483,
  /** seconds per frame: 108 frames per 10 s chunk */
  fps: 10 / 108,
  vocab: ["C:min", "C", "C:dim", "C:aug", "C:min6", "C:maj6", "C:min7", "C:minmaj7", "C:maj7", "C:7", "C:dim7", "C:hdim7", "C:sus2", "C:sus4", "C#:min", "C#", "C#:dim", "C#:aug", "C#:min6", "C#:maj6", "C#:min7", "C#:minmaj7", "C#:maj7", "C#:7", "C#:dim7", "C#:hdim7", "C#:sus2", "C#:sus4", "D:min", "D", "D:dim", "D:aug", "D:min6", "D:maj6", "D:min7", "D:minmaj7", "D:maj7", "D:7", "D:dim7", "D:hdim7", "D:sus2", "D:sus4", "D#:min", "D#", "D#:dim", "D#:aug", "D#:min6", "D#:maj6", "D#:min7", "D#:minmaj7", "D#:maj7", "D#:7", "D#:dim7", "D#:hdim7", "D#:sus2", "D#:sus4", "E:min", "E", "E:dim", "E:aug", "E:min6", "E:maj6", "E:min7", "E:minmaj7", "E:maj7", "E:7", "E:dim7", "E:hdim7", "E:sus2", "E:sus4", "F:min", "F", "F:dim", "F:aug", "F:min6", "F:maj6", "F:min7", "F:minmaj7", "F:maj7", "F:7", "F:dim7", "F:hdim7", "F:sus2", "F:sus4", "F#:min", "F#", "F#:dim", "F#:aug", "F#:min6", "F#:maj6", "F#:min7", "F#:minmaj7", "F#:maj7", "F#:7", "F#:dim7", "F#:hdim7", "F#:sus2", "F#:sus4", "G:min", "G", "G:dim", "G:aug", "G:min6", "G:maj6", "G:min7", "G:minmaj7", "G:maj7", "G:7", "G:dim7", "G:hdim7", "G:sus2", "G:sus4", "G#:min", "G#", "G#:dim", "G#:aug", "G#:min6", "G#:maj6", "G#:min7", "G#:minmaj7", "G#:maj7", "G#:7", "G#:dim7", "G#:hdim7", "G#:sus2", "G#:sus4", "A:min", "A", "A:dim", "A:aug", "A:min6", "A:maj6", "A:min7", "A:minmaj7", "A:maj7", "A:7", "A:dim7", "A:hdim7", "A:sus2", "A:sus4", "A#:min", "A#", "A#:dim", "A#:aug", "A#:min6", "A#:maj6", "A#:min7", "A#:minmaj7", "A#:maj7", "A#:7", "A#:dim7", "A#:hdim7", "A#:sus2", "A#:sus4", "B:min", "B", "B:dim", "B:aug", "B:min6", "B:maj6", "B:min7", "B:minmaj7", "B:maj7", "B:7", "B:dim7", "B:hdim7", "B:sus2", "B:sus4", "X", "N"] as readonly string[],
}
/** Served from public/; resolved against the page URL on the main thread (the app is deployed under a relative base). */
export const MODEL_PATH = 'models/btc_large_voca.onnx'
