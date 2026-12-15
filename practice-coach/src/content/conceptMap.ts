/**
 * The concept map: Clay's five groups (theory, harmony, rhythm, melody, solos)
 * plus five a guitarist also reaches for. A seed so browsing has something to
 * show; anything typed that is not here works the same way (the coach drafts
 * it and places it in a group). Lab presets use only the Lab's vocabulary
 * (api/_lib/lab-vocab.ts); a test checks every one.
 */
import { labQuery, type LabPreset } from '../lib/lab'

export type ConceptGroup = 'theory' | 'harmony' | 'rhythm' | 'melody' | 'solos' | 'technique' | 'fretboard' | 'ear' | 'repertoire' | 'players'

export const CONCEPT_GROUPS: { id: ConceptGroup; label: string; blurb: string }[] = [
  { id: 'theory', label: 'Theory', blurb: 'How the notes are built: intervals, scales, modes, chords, function.' },
  { id: 'harmony', label: 'Harmony', blurb: 'Voicings, voice leading, progressions, substitutions, chord melody.' },
  { id: 'rhythm', label: 'Rhythm', blurb: 'Feel, subdivision, placement, comping rhythms.' },
  { id: 'melody', label: 'Melody', blurb: 'Lines that say something: targets, approaches, motifs, space.' },
  { id: 'solos', label: 'Solos', blurb: 'Soloing over changes and whole solos to learn from the record.' },
  { id: 'technique', label: 'Technique', blurb: 'Picking, legato, fingerstyle, octaves, speed, clean changes.' },
  { id: 'fretboard', label: 'Fretboard', blurb: 'Knowing the neck: notes, positions, shapes, connections.' },
  { id: 'ear', label: 'Ear', blurb: 'Hearing it before you play it.' },
  { id: 'repertoire', label: 'Repertoire', blurb: 'Tunes, heads, arrangements, the gig book.' },
  { id: 'players', label: 'Players', blurb: 'Going into how one player plays.' },
]

export type ConceptSeed = {
  slug: string
  group: ConceptGroup
  title: string
  /** one line: what it is or why it matters */
  sub: string
  /** Lab presets that show it (the page's "In the Lab" chips) */
  lab?: { label: string; p: LabPreset }[]
  /** library lesson ids that show it in real music */
  lessons?: string[]
  /** a vamp to loop while working it */
  vamp?: string
}

const sc = (root: string, scale: string, pos = 5): LabPreset => ({ mode: 'scales', root, scale, pos })
const arp = (root: string, type: string, pos = 5, move = 'static'): LabPreset => ({ mode: 'arpeggios', root, type, pos, move, pat: 'ud' })
const ch = (root: string, type: string, voicing: string, move = 'c4', extra: Partial<LabPreset> = {}): LabPreset => ({ mode: 'chords', root, type, voicing, move, ...extra })

export const CONCEPTS: ConceptSeed[] = [
  /* ---------------- theory ---------------- */
  { slug: 'intervals', group: 'theory', title: 'Intervals', sub: 'Every chord and scale is intervals; name them, hear them, find them.', lab: [{ label: 'Major scale · degrees', p: { ...sc('C', 'ionian', 7), label: 'deg' } }] },
  { slug: 'major-scale-construction', group: 'theory', title: 'The major scale and its degrees', sub: 'The ruler everything else is measured against.', lab: [{ label: 'C major · position 7', p: sc('C', 'ionian', 7) }] },
  { slug: 'modes', group: 'theory', title: 'Modes of the major scale', sub: 'Seven colours from one scale; which chord each one lives on.', lab: [{ label: 'D Dorian', p: sc('D', 'dorian', 5) }, { label: 'G Mixolydian', p: sc('G', 'mixolydian', 3) }, { label: 'F Lydian', p: sc('F', 'lydian', 5) }] },
  { slug: 'chord-construction', group: 'theory', title: 'Chord construction and extensions', sub: 'Triads, 7ths, 9ths, 11ths, 13ths: what the numbers mean on the neck.', lab: [{ label: 'Cmaj7 · close voicing', p: ch('C', 'maj7', 'close4', 'static') }, { label: 'C9 · drop 2', p: ch('C', '9', 'drop2', 'static') }] },
  { slug: 'harmonic-function', group: 'theory', title: 'Harmonic function', sub: 'Tonic, subdominant, dominant: why chords want to go where they go.', vamp: 'Cmaj7 | Fmaj7 | G7 | Cmaj7' },
  { slug: 'melodic-minor', group: 'theory', title: 'Melodic minor and its modes', sub: 'Lydian dominant and altered come from here.', lab: [{ label: 'A melodic minor', p: sc('A', 'melmin', 5) }, { label: 'G Lydian dominant', p: sc('G', 'lyddom', 3) }, { label: 'G altered', p: sc('G', 'altered', 3) }] },
  { slug: 'harmonic-minor', group: 'theory', title: 'Harmonic minor', sub: 'The minor key with a real dominant; Phrygian dominant on the V.', lab: [{ label: 'A harmonic minor', p: sc('A', 'harmin', 5) }, { label: 'E Phrygian dominant', p: sc('E', 'phrdom', 7) }] },
  { slug: 'diminished', group: 'theory', title: 'Diminished: the scale and the arpeggio', sub: 'Symmetric in minor 3rds; the 7♭9 sound from the 3rd of a dominant.', lab: [{ label: 'E°7 arpeggio (= C7♭9)', p: arp('E', 'dim7', 7) }, { label: 'G half-whole diminished', p: sc('G', 'hwdim', 3) }, { label: '7♭9 through the cycle', p: arp('C', '7b9', 5, 'c4') }], vamp: 'G7 | G7 | Cmaj7 | Cmaj7' },
  { slug: 'whole-tone', group: 'theory', title: 'Whole tone', sub: 'Six notes, no leading tone: the 7♯5 sound.', lab: [{ label: 'G whole tone', p: sc('G', 'whole', 3) }, { label: 'G7♯5 arpeggio', p: arp('G', '7s5', 3) }] },
  { slug: 'chord-scale-relationships', group: 'theory', title: 'Chord–scale relationships', sub: 'Which scale fits which chord, and when to ignore that.', lab: [{ label: 'Dm7 · Dorian', p: sc('D', 'dorian', 5) }, { label: 'G7 · Mixolydian', p: sc('G', 'mixolydian', 3) }] },
  { slug: 'pentatonics', group: 'theory', title: 'Pentatonic scales', sub: 'Major, minor and the blues note; the same five notes over many chords.', lab: [{ label: 'A minor pentatonic', p: sc('A', 'minpent', 5) }, { label: 'C major pentatonic', p: sc('C', 'majpent', 7) }, { label: 'A blues', p: sc('A', 'blues', 5) }] },
  { slug: 'analysing-a-tune', group: 'theory', title: 'Analysing a tune', sub: 'Find the key centres, the ii–Vs and the turnarounds before you play a note.' },
  { slug: 'bebop-scales', group: 'theory', title: 'Bebop scales', sub: 'An added passing tone so the chord tones land on the beat.', lab: [{ label: 'G bebop dominant', p: sc('G', 'bebdom', 3) }, { label: 'C bebop major', p: sc('C', 'bebmaj', 7) }] },

  /* ---------------- harmony ---------------- */
  { slug: 'triads', group: 'harmony', title: 'Triads on three string sets', sub: 'Close triads, every inversion, through the cycle: the base of everything.', lab: [{ label: 'G–B–E · cycle of 4ths', p: ch('C', 'maj', 'close3', 'c4', { set: 'GBE', zone: 'mid' }) }, { label: 'D–G–B', p: ch('C', 'maj', 'close3', 'c4', { set: 'DGB', zone: 'mid' }) }, { label: 'A–D–G', p: ch('C', 'maj', 'close3', 'c4', { set: 'ADG', zone: 'mid' }) }] },
  { slug: 'shell-voicings', group: 'harmony', title: 'Shell voicings', sub: 'Root, 3rd and 7th: the chord in three notes, Freddie Green style.', lab: [{ label: 'Shells 7–3 · ii–V–I', p: ch('C', 'maj7', 'shell73', '251') }, { label: 'Shells 3–7', p: ch('C', 'maj7', 'shell37', 'c4') }] },
  { slug: 'drop-2-voicings', group: 'harmony', title: 'Drop 2 voicings', sub: 'Four-note chords on adjacent strings; the jazz guitar sound.', lab: [{ label: 'Drop 2 maj7 · cycle', p: ch('C', 'maj7', 'drop2', 'c4') }, { label: 'Drop 2 · ii–V–I', p: ch('C', 'maj7', 'drop2', '251') }], lessons: ['joe-pass-satin-doll'] },
  { slug: 'drop-3-voicings', group: 'harmony', title: 'Drop 3 voicings', sub: 'Bass on the 6th or 5th string, a skipped string, a bigger sound.', lab: [{ label: 'Drop 3 · ii–V–I', p: ch('C', 'maj7', 'drop3', '251') }] },
  { slug: 'voice-leading', group: 'harmony', title: 'Voice leading', sub: 'Move each voice the shortest way; the chords connect themselves.', lab: [{ label: 'Drop 2 · chromatic', p: ch('C', 'maj7', 'drop2', 'chrom') }] },
  { slug: 'ii-v-i', group: 'harmony', title: 'ii–V–I', sub: 'The sentence of jazz harmony, major and minor.', lab: [{ label: 'ii–V–I · drop 2', p: ch('C', 'maj7', 'drop2', '251') }, { label: 'Minor ii–V–i', p: ch('C', 'mmaj7', 'drop2', 'm251') }], vamp: 'Dm7 | G7 | Cmaj7 | Cmaj7', lessons: ['joe-pass-satin-doll'] },
  { slug: 'turnarounds', group: 'harmony', title: 'Turnarounds', sub: 'I–vi–ii–V and its substitutes: the last two bars of everything.', vamp: 'Cmaj7 | Am7 | Dm7 | G7' },
  { slug: 'tritone-substitution', group: 'harmony', title: 'Tritone substitution', sub: 'A dominant a tritone away shares the guide tones; chromatic bass for free.', lab: [{ label: 'D♭7 arpeggio (for G7)', p: arp('Db', '7', 4) }], vamp: 'Dm7 | Db7 | Cmaj7 | Cmaj7' },
  { slug: 'secondary-dominants', group: 'harmony', title: 'Secondary dominants', sub: 'A V of anything; how tunes modulate for a bar.', vamp: 'Cmaj7 | E7 | Am7 | D7 | Dm7 | G7 | Cmaj7 | Cmaj7' },
  { slug: 'diminished-passing-chords', group: 'harmony', title: 'Diminished passing chords', sub: 'The chromatic step between diatonic chords, gospel and standards alike.', lab: [{ label: '°7 drop 2', p: ch('C', 'dim7', 'drop2', 'chrom') }], vamp: 'Cmaj7 | C#dim7 | Dm7 | G7' },
  { slug: 'chord-melody', group: 'harmony', title: 'Chord melody', sub: 'The melody on top, the harmony under it, one guitar.', lab: [{ label: 'Drop 2 maj7 · cycle', p: ch('C', 'maj7', 'drop2', 'c4') }, { label: 'Close 6/9', p: ch('C', '69', 'close4', 'c4') }], lessons: ['ted-greene-over-the-rainbow', 'joe-pass-satin-doll'] },
  { slug: 'comping', group: 'harmony', title: 'Comping', sub: 'Voicings, rhythm and space behind a soloist or a singer.', lab: [{ label: 'Shells · ii–V–I', p: ch('C', 'maj7', 'shell73', '251') }] },
  { slug: 'reharmonisation', group: 'harmony', title: 'Reharmonisation', sub: 'New chords under an old melody: substitutes, approaches, borrowed colours.' },
  { slug: 'modal-interchange', group: 'harmony', title: 'Modal interchange', sub: 'Borrowing from the parallel minor: iv, ♭VI, ♭VII in a major key.', vamp: 'Cmaj7 | Fm7 | Cmaj7 | Bb7' },
  { slug: 'upper-structure-triads', group: 'harmony', title: 'Upper-structure triads', sub: 'A triad over a dominant bass gives the altered colours in one shape.', lab: [{ label: 'E♭ triads (over F7 → ♭13 ♭9)', p: ch('Eb', 'maj', 'close3', 'static', { set: 'GBE' }) }] },
  { slug: 'quartal-voicings', group: 'harmony', title: 'Quartal voicings', sub: 'Stacked 4ths: the modern, open sound.', lab: [{ label: 'D Dorian', p: sc('D', 'dorian', 5) }] },
  { slug: 'jazz-blues', group: 'harmony', title: 'Jazz blues and Bird blues', sub: 'The twelve bars with ii–Vs, the ♯IV°, the turnaround.', vamp: 'F7 | Bb7 | F7 | Cm7 F7 | Bb7 | Bdim7 | F7 | Am7 D7 | Gm7 | C7 | F7 D7 | Gm7 C7' },
  { slug: 'rhythm-changes', group: 'harmony', title: 'Rhythm changes', sub: 'The A section turnarounds and the bridge of dominants.', vamp: 'Bb6 | G7 | Cm7 | F7' },
  { slug: 'gospel-harmony', group: 'harmony', title: 'Gospel passing chords', sub: 'Chromatic approaches, inversions and slash chords under a melody.', lab: [{ label: 'Drop 2 · chromatic', p: ch('C', 'maj7', 'drop2', 'chrom') }] },

  /* ---------------- rhythm ---------------- */
  { slug: 'swing-eighths', group: 'rhythm', title: 'Swing eighths', sub: 'The long–short feel, the accent on the and.' },
  { slug: 'subdivisions', group: 'rhythm', title: 'Subdivisions', sub: 'Eighths, triplets, sixteenths against the click, without the hands tensing.', lab: [{ label: 'Spider · click', p: { mode: 'technique', ex: 'spider', pos: 5, bpm: 70 } }] },
  { slug: 'syncopation', group: 'rhythm', title: 'Syncopation', sub: 'Accents off the beat, on purpose.' },
  { slug: 'behind-and-ahead', group: 'rhythm', title: 'Playing behind and ahead of the beat', sub: 'The same notes, a different feel: where in the beat you land.' },
  { slug: 'triplets', group: 'rhythm', title: 'Triplets and the shuffle', sub: 'Three against the beat; the blues shuffle and the 12/8 ballad.' },
  { slug: 'displacement', group: 'rhythm', title: 'Rhythmic displacement', sub: 'The same phrase starting on a different beat.' },
  { slug: 'comping-rhythms', group: 'rhythm', title: 'Comping rhythms', sub: 'Charleston, Freddie Green four, bossa, the Red Garland hits.' },
  { slug: 'shuffle-and-straight', group: 'rhythm', title: 'Shuffle and straight', sub: 'Knowing which one the band is in, and switching cleanly.' },
  { slug: 'bossa-and-samba', group: 'rhythm', title: 'Bossa and samba', sub: 'The thumb on two and four, the clave in the chords.' },
  { slug: 'funk-sixteenths', group: 'rhythm', title: 'Funk sixteenths', sub: 'Ghost notes, the mute, the one.' },
  { slug: 'odd-groupings', group: 'rhythm', title: 'Odd groupings', sub: 'Fives and sevens inside four; phrases that cross the bar.' },
  { slug: 'phrasing-over-the-bar', group: 'rhythm', title: 'Phrasing over the bar line', sub: 'Starting late, ending early, ignoring the bar.' },

  /* ---------------- melody ---------------- */
  { slug: 'guide-tones', group: 'melody', title: 'Guide tones', sub: 'The 3rds and 7ths: the line that spells the changes by itself.', lab: [{ label: 'Shells 3–7 · ii–V–I', p: ch('C', 'maj7', 'shell37', '251') }], vamp: 'Dm7 | G7 | Cmaj7 | Cmaj7' },
  { slug: 'target-notes', group: 'melody', title: 'Target notes', sub: 'Land on a chord tone on the downbeat; the rest is how you get there.', lab: [{ label: 'Cmaj7 arpeggio', p: arp('C', 'maj7', 7) }] },
  { slug: 'approach-notes', group: 'melody', title: 'Approach notes and enclosures', sub: 'Chromatic from below, diatonic from above, both around the target.', lab: [{ label: 'G bebop dominant', p: sc('G', 'bebdom', 3) }] },
  { slug: 'motif-development', group: 'melody', title: 'Motif development', sub: 'One short idea, repeated, moved, varied: a solo that tells a story.' },
  { slug: 'playing-the-head', group: 'melody', title: 'Playing the head', sub: 'The melody as the singer sings it, then your own phrasing of it.', lessons: ['joe-pass-satin-doll'] },
  { slug: 'embellishing-a-melody', group: 'melody', title: 'Embellishing a melody', sub: 'Grace notes, turns, fills between phrases, without losing the tune.' },
  { slug: 'question-and-answer', group: 'melody', title: 'Question and answer phrasing', sub: 'Two-bar call, two-bar response; the blues way to build a chorus.' },
  { slug: 'arpeggio-lines', group: 'melody', title: 'Arpeggio lines', sub: 'Lines that outline the chord, then connect to the next one.', lab: [{ label: 'ii–V–I arpeggios', p: arp('D', 'm7', 5, '251') }], lessons: ['chase-wes-arpeggios'] },
  { slug: 'sequences', group: 'melody', title: 'Sequences', sub: 'A pattern moved through the scale or the cycle.', lab: [{ label: 'C major · in 3rds', p: { ...sc('C', 'ionian', 7), pat: '3rds' } }] },
  { slug: 'space', group: 'melody', title: 'Space', sub: 'Leaving room: the rest is part of the phrase.' },
  { slug: 'singing-phrasing', group: 'melody', title: 'Phrasing like a singer', sub: 'Breathe where a singer breathes; melodies from the Ella and Louis records.', lab: [{ label: 'Major pentatonic + major blues', p: sc('C', 'majblues', 7) }] },

  /* ---------------- solos ---------------- */
  { slug: 'soloing-over-the-blues', group: 'solos', title: 'Soloing over the blues', sub: 'Pentatonic first, then the chord tones, then the ♭9 on the V.', lab: [{ label: 'A blues', p: sc('A', 'blues', 5) }, { label: 'A7 arpeggio', p: arp('A', '7', 5) }], vamp: 'A7 | D7 | A7 | A7 | D7 | D7 | A7 | A7 | E7 | D7 | A7 | E7' },
  { slug: 'ii-v-language', group: 'solos', title: 'ii–V language', sub: 'Lines over the ii–V–I in every key, from the players who wrote the book.', lab: [{ label: 'ii–V–I arpeggios', p: arp('D', 'm7', 5, '251') }, { label: 'G bebop dominant', p: sc('G', 'bebdom', 3) }], vamp: 'Dm7 | G7 | Cmaj7 | Cmaj7', lessons: ['joe-pass-satin-doll'] },
  { slug: 'chord-tone-soloing', group: 'solos', title: 'Chord-tone soloing', sub: 'Only the notes of each chord, in time, through the whole form.', lab: [{ label: 'Arpeggios · cycle of 4ths', p: arp('C', 'maj7', 5, 'c4') }] },
  { slug: 'building-a-solo', group: 'solos', title: 'Building a solo', sub: 'Low to high, simple to busy, a shape over three choruses.' },
  { slug: 'playing-the-changes', group: 'solos', title: 'Playing the changes vs modal', sub: 'When every chord matters and when one scale carries a whole section.' },
  { slug: 'outside-playing', group: 'solos', title: 'Outside playing', sub: 'Side-stepping, the tritone, chromatic approach: tension that resolves.', lab: [{ label: 'B♭ Lydian dominant', p: sc('Bb', 'lyddom', 5) }], lessons: ['kid-charlemagne'] },
  { slug: 'quoting', group: 'solos', title: 'Quoting', sub: 'A borrowed melody dropped into a solo, in the right key at the right time.' },
  { slug: 'trading-fours', group: 'solos', title: 'Trading fours', sub: 'Four bars yours, four bars theirs: answering what you just heard.' },
  { slug: 'solo-transcription', group: 'solos', title: 'Learning a solo from the record', sub: 'A whole solo, phrase by phrase, with the video slowed down and looped.', lessons: ['benson-affirmation', 'kid-charlemagne', 'grant-green-sookie'] },
  { slug: 'altered-dominants', group: 'solos', title: 'Altered dominants in a line', sub: '♯9, ♭13 and the altered scale, blended into blues lines.', lab: [{ label: 'G altered', p: sc('G', 'altered', 3) }, { label: '7♯9 voicings', p: ch('G', '7s9', 'drop2', 'c4') }, { label: '7alt arpeggio', p: arp('G', '7alt', 3) }], vamp: 'G7 | G7 | Cmaj7 | Cmaj7' },
  { slug: 'the-b9-sound', group: 'solos', title: 'The ♭9 sound', sub: 'Diminished arpeggio from the 3rd of a dominant, resolved to I.', lab: [{ label: 'E°7 arpeggio (= C7♭9)', p: arp('E', 'dim7', 7) }, { label: '7♭9 through the cycle', p: arp('C', '7b9', 5, 'c4') }], vamp: 'G7 | G7 | Cmaj7 | Cmaj7' },

  /* ---------------- technique ---------------- */
  { slug: 'alternate-picking', group: 'technique', title: 'Alternate picking', sub: 'Down–up, even at every speed, the wrist loose.', lab: [{ label: 'Spider', p: { mode: 'technique', ex: 'spider', pos: 5, bpm: 70 } }] },
  { slug: 'economy-picking', group: 'technique', title: 'Economy and sweep picking', sub: 'The pick keeps going in the same direction across strings.', lab: [{ label: 'Diagonal', p: { mode: 'technique', ex: 'diag', pos: 5, bpm: 60 } }] },
  { slug: 'benson-picking', group: 'technique', title: 'Benson picking', sub: 'The pick angled, the thumb bent: the attack behind that phrasing.', lessons: ['benson-affirmation', 'chase-benson-2-chords'] },
  { slug: 'hybrid-picking', group: 'technique', title: 'Hybrid picking', sub: 'Pick and fingers together: wide intervals and chord stabs.' },
  { slug: 'fingerstyle', group: 'technique', title: 'Fingerstyle', sub: 'Thumb bass, fingers melody; the chord-melody engine.', lessons: ['ted-greene-over-the-rainbow'] },
  { slug: 'legato', group: 'technique', title: 'Legato', sub: 'Hammer-ons and pull-offs with even volume.', lab: [{ label: 'Legato · fingers 1–3', p: { mode: 'technique', ex: 'legato', pos: 5, bpm: 60 } }] },
  { slug: 'octaves-and-thumb', group: 'technique', title: 'Octaves and the thumb', sub: 'The Wes sound: octave shapes with the thumb, muted in between.', lessons: ['chase-wes-arpeggios'] },
  { slug: 'string-skipping', group: 'technique', title: 'String skipping', sub: 'Wide intervals cleanly; the ear hears the leap, not the work.', lab: [{ label: 'Skip', p: { mode: 'technique', ex: 'skip', pos: 5, bpm: 60 } }] },
  { slug: 'slides', group: 'technique', title: 'Slides and shifts', sub: 'Changing position inside a phrase so nobody hears the seam.' },
  { slug: 'bends-and-vibrato', group: 'technique', title: 'Bends and vibrato', sub: 'In tune, in time, with a width you chose.' },
  { slug: 'muting', group: 'technique', title: 'Muting', sub: 'Both hands keep the noise out; the notes you don’t play.' },
  { slug: 'speed-building', group: 'technique', title: 'Speed building', sub: 'Slow and clean, then the click ladder, then bursts.', lab: [{ label: 'Spider ladder', p: { mode: 'technique', ex: 'spider', pos: 5, bpm: 60 } }] },
  { slug: 'clean-chord-changes', group: 'technique', title: 'Clean chord changes', sub: 'The next shape ready before the beat: fingers that move together.', lab: [{ label: 'Drop 2 · cycle', p: ch('C', 'maj7', 'drop2', 'c4') }] },

  /* ---------------- fretboard ---------------- */
  { slug: 'note-names', group: 'fretboard', title: 'Note names everywhere', sub: 'Every note on every string without counting.', lab: [{ label: 'C major · note names', p: { ...sc('C', 'ionian', 7), label: 'note' } }] },
  { slug: 'positions-and-caged', group: 'fretboard', title: 'Positions and CAGED', sub: 'Five shapes that cover the neck for any chord or scale.', lab: [{ label: 'C major · position 7', p: sc('C', 'ionian', 7) }, { label: 'C major · position 2', p: sc('C', 'ionian', 2) }] },
  { slug: 'intervals-on-the-neck', group: 'fretboard', title: 'Intervals on the neck', sub: 'The shape of a 3rd, a 5th, a 7th from any note.', lab: [{ label: 'Major scale · degrees', p: { ...sc('C', 'ionian', 7), label: 'deg' } }] },
  { slug: 'connecting-shapes', group: 'fretboard', title: 'Connecting scale shapes', sub: 'Leave the box: the same scale along one string and across positions.', lab: [{ label: 'A minor pentatonic · position 5', p: sc('A', 'minpent', 5) }, { label: 'A minor pentatonic · position 12', p: sc('A', 'minpent', 12) }] },
  { slug: 'arpeggio-shapes', group: 'fretboard', title: 'Arpeggio shapes', sub: 'maj7, m7, 7 and m7♭5 from every root, two octaves.', lab: [{ label: 'maj7 · cycle', p: arp('C', 'maj7', 5, 'c4') }, { label: 'm7 · cycle', p: arp('C', 'm7', 5, 'c4') }, { label: '7 · cycle', p: arp('C', '7', 5, 'c4') }, { label: 'm7♭5 · cycle', p: arp('C', 'm7b5', 5, 'c4') }] },
  { slug: 'triads-on-string-sets', group: 'fretboard', title: 'Triads on string sets', sub: 'Major and minor, three inversions, three string sets.', lab: [{ label: 'G–B–E', p: ch('C', 'maj', 'close3', 'c4', { set: 'GBE', zone: 'mid' }) }, { label: 'D–G–B · minor', p: ch('C', 'min', 'close3', 'c4', { set: 'DGB', zone: 'mid' }) }] },
  { slug: 'octave-shapes', group: 'fretboard', title: 'Octave shapes', sub: 'The same note two strings over: the map of the neck in one shape.' },

  /* ---------------- ear ---------------- */
  { slug: 'hearing-intervals', group: 'ear', title: 'Hearing intervals', sub: 'Sing it, then find it; the gap between two notes.' },
  { slug: 'hearing-chord-qualities', group: 'ear', title: 'Hearing chord qualities', sub: 'Major, minor, dominant, half-diminished: the colour before the name.', lab: [{ label: 'Drop 2 · chord types', p: ch('C', 'maj7', 'drop2', 'static') }] },
  { slug: 'hearing-changes', group: 'ear', title: 'Hearing the changes', sub: 'Where the chord moves, and to what, from the bass and the colour.' },
  { slug: 'transcribing-by-ear', group: 'ear', title: 'Transcribing by ear', sub: 'A phrase from the record, slowed down, until it is yours.' },
  { slug: 'singing-lines', group: 'ear', title: 'Singing what you play', sub: 'If you can sing it you can play it; if you can’t, you are guessing.' },
  { slug: 'hearing-keys', group: 'ear', title: 'Hearing progressions and keys', sub: 'The I, the IV, the V, the ii–V: numbers you hear, not count.' },

  /* ---------------- repertoire ---------------- */
  { slug: 'learning-a-tune', group: 'repertoire', title: 'Learning a tune', sub: 'Head, changes, form, then a solo: one tune all the way through.', lessons: ['joe-pass-satin-doll'] },
  { slug: 'standards', group: 'repertoire', title: 'Standards', sub: 'The tunes everyone knows: Satin Doll, Autumn Leaves, All of Me.', lessons: ['joe-pass-satin-doll'] },
  { slug: 'blues-heads', group: 'repertoire', title: 'Blues heads', sub: 'Twelve-bar melodies to call at any jam.' },
  { slug: 'chord-melody-arrangements', group: 'repertoire', title: 'Chord melody arrangements', sub: 'A tune arranged for one guitar, the Ted Greene way.', lessons: ['ted-greene-over-the-rainbow'] },
  { slug: 'gig-songs', group: 'repertoire', title: 'Gig songs', sub: 'The set list, chart by chart, from the Gig tab.' },
  { slug: 'memorising', group: 'repertoire', title: 'Memorising', sub: 'The form in numbers, the melody in your voice, no paper.' },
  { slug: 'transposing', group: 'repertoire', title: 'Transposing', sub: 'The same tune in the singer’s key, by numbers.' },

  /* ---------------- players ---------------- */
  { slug: 'george-benson', group: 'players', title: 'George Benson', sub: 'Picking, phrasing, the bebop and the blues in one voice.', lessons: ['benson-affirmation', 'chase-benson-2-chords'] },
  { slug: 'wes-montgomery', group: 'players', title: 'Wes Montgomery', sub: 'Thumb, octaves, chord solos; arpeggios that sing.', lessons: ['chase-wes-arpeggios'] },
  { slug: 'joe-pass', group: 'players', title: 'Joe Pass', sub: 'Solo guitar: walking bass, chords and lines at once.', lessons: ['joe-pass-satin-doll'] },
  { slug: 'barney-kessel', group: 'players', title: 'Barney Kessel', sub: 'Chord-based swing, block chords, the blues underneath.' },
  { slug: 'larry-carlton', group: 'players', title: 'Larry Carlton', sub: 'Chord tones with a rock tone; the Kid Charlemagne solo.', lessons: ['kid-charlemagne'] },
  { slug: 'ted-greene', group: 'players', title: 'Ted Greene', sub: 'Harmony without limits, one guitar, every voice moving.', lessons: ['ted-greene-over-the-rainbow'] },
  { slug: 'charlie-christian', group: 'players', title: 'Charlie Christian', sub: 'Where the electric jazz guitar line starts: riffs, swing, the arpeggio.' },
  { slug: 'grant-green', group: 'players', title: 'Grant Green', sub: 'Single lines with soul; repetition that grooves.', lessons: ['grant-green-sookie'] },
  { slug: 'kenny-burrell', group: 'players', title: 'Kenny Burrell', sub: 'Blues, taste and a clean tone; Midnight Blue.' },
  { slug: 'pat-martino', group: 'players', title: 'Pat Martino', sub: 'Minor conversion, long eighth-note lines, relentless drive.', lab: [{ label: 'A Dorian', p: sc('A', 'dorian', 5) }] },
  { slug: 'jim-hall', group: 'players', title: 'Jim Hall', sub: 'Space, motif, listening; the quiet side of jazz guitar.' },
]

export const conceptBySlug = (slug: string): ConceptSeed | undefined => CONCEPTS.find((c) => c.slug === slug)
export const conceptsIn = (group: ConceptGroup): ConceptSeed[] => CONCEPTS.filter((c) => c.group === group)
export const groupLabel = (id: string): string => CONCEPT_GROUPS.find((g) => g.id === id)?.label ?? 'Concept'

/** Lab routes for a seed's presets (the app route form, "/lab?mode=…"). */
export const conceptLabLinks = (c: ConceptSeed): { label: string; query: string }[] => (c.lab ?? []).map((l) => ({ label: l.label, query: labQuery(l.p) }))

const norm = (s: string) => s.toLowerCase().replace(/[♭]/g, 'b').replace(/[♯]/g, '#').replace(/[^a-z0-9#]+/g, ' ').trim()

/** Seeds whose title, sub or slug contain every word typed; best matches first. */
export function searchConcepts(q: string, limit = 8): ConceptSeed[] {
  const words = norm(q).split(' ').filter(Boolean)
  if (!words.length) return []
  return CONCEPTS.map((c) => {
    const t = norm(c.title)
    const s = norm(c.sub + ' ' + c.slug.replace(/-/g, ' '))
    let score = 0
    for (const w of words) {
      if (t === w) score += 6
      else if (t.split(' ').includes(w)) score += 4
      else if (t.includes(w)) score += 3
      else if (s.includes(w)) score += 1
      else return { c, score: 0 }
    }
    return { c, score }
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.c)
}
