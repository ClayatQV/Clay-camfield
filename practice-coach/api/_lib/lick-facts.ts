/**
 * The facts the lick generator hands the coach about the Diminished concept,
 * computed by the theory engine at request time (never recalled). Kept apart
 * from licks.ts so the offline script can import it without the API client.
 */
import { chordNotes, diminishedFor, halfWholeFor, isChordTone, midiAt, mod12, noteName, parseChord, scale, scaleNotes } from '../../src/theory/index.ts'

/** Everything the coach is told about the concept is computed here, never recalled. */
export function diminishedFacts() {
  const dim = diminishedFor('G7')!
  const hw = halfWholeFor('G7')!
  const cmaj7 = parseChord('Cmaj7')!
  const dm7 = parseChord('Dm7')!
  const cMajor = scale('C', 'ionian')!
  const lines = [
    `THE RULE. A °7 built on the 3rd of any V7 is that V7♭9 without its root. G7 → play ${noteName(dim.root)}°7 (${chordNotes(dim).join(' ')}). The ♭9 of G7 is A♭.`,
    `G half-whole diminished: ${scaleNotes(hw).join(' ')}. Over G7 every note must be one of these or a chord tone of G7 (G B D F).`,
    `Target Cmaj7: ${chordNotes(cmaj7).join(' ')}. Over Cmaj7 (and Dm7: ${chordNotes(dm7).join(' ')}) use chord tones, notes of C major, or a short (≤ half a beat) chromatic approach that resolves by half step to a chord tone on the next note.`,
  ]
  // A fret map in two windows so the coach picks real frets. Strings 1 (high E) to 6.
  const windows: [number, number][] = [
    [1, 6],
    [6, 11],
  ]
  for (const [lo, hi] of windows) {
    lines.push(`FRET MAP, frets ${lo}–${hi}: every note allowed somewhere in the frame (* = ${noteName(dim.root)}°7 tone, ° = chord tone of Cmaj7; unmarked = C major only, for the Dm7 and Cmaj7 bars):`)
    for (const s of [1, 2, 3, 4, 5, 6]) {
      const cells: string[] = []
      for (let f = lo; f <= hi; f++) {
        const midi = midiAt({ string: s, fret: f })
        const pc = mod12(midi)
        const inHw = hw.pcs.includes(pc)
        const inC = cmaj7.pcs.includes(mod12(pc - cmaj7.root.pc))
        const inKey = cMajor.pcs.includes(pc)
        if (!inHw && !inC && !inKey) continue
        const name = inHw ? hw.notes[hw.pcs.indexOf(pc)] : inC ? cmaj7.tones.find((t) => mod12(t.semitones) === mod12(pc - cmaj7.root.pc))!.note : cMajor.notes[cMajor.pcs.indexOf(pc)]
        cells.push(`${f}=${noteName(name)}${isChordTone(dim, pc) ? '*' : ''}${inC ? '°' : ''}`)
      }
      lines.push(`  string ${s}: ${cells.join('  ')}`)
    }
  }
  return lines.join('\n')
}

