/**
 * Suggested starts: the five concept plans Clay named on Dec 15, written by
 * hand. They are copied into a plan of the player's own on pick and opened as
 * a draft first (every point customizable); nothing here is ever run as-is.
 * Lab presets use only the Lab's vocabulary (a test checks each one).
 */
import { labQuery, type LabPreset } from '../lib/lab'
import { conceptRef, labRef, makeItem, makePart, makePlan, makeWeek, songRef, withConcepts, type Item, type Part, type Plan } from '../plan/plans'
import type { DayKey } from '../lib/dates'

const lab = (p: LabPreset) => labRef(labQuery(p))
const sc = (root: string, scale: string, pos = 5): LabPreset => ({ mode: 'scales', root, scale, pos })
const arp = (root: string, type: string, pos = 5, move = 'static'): LabPreset => ({ mode: 'arpeggios', root, type, pos, move, pat: 'ud' })
const ch = (root: string, type: string, voicing: string, move = 'c4', extra: Partial<LabPreset> = {}): LabPreset => ({ mode: 'chords', root, type, voicing, move, ...extra })

const concept = (slug: string, title: string, sub: string): Item => makeItem('concept', title, conceptRef(slug), { sub, minutes: 10 })
const labItem = (title: string, p: LabPreset, sub?: string): Item => makeItem('lab', title, lab(p), { sub, minutes: 5 })
const lesson = (id: string, title: string, sub: string): Item => makeItem('lesson', title, `lesson:${id}`, { sub, minutes: 20 })
const song = (title: string, artist: string, sub: string): Item => makeItem('song', title, songRef(title, artist), { sub: `${artist} · ${sub}`, minutes: 20 })
const listen = (artist: string, album: string, why: string): Item => makeItem('listen', `${artist} — ${album}`, null, { sub: why })
const note = (text: string): Item => makeItem('note', text, null, { sub: 'Done when' })
const routine = (title: string, parts: Part[]): Item => makeItem('routine', title, null, { sub: `${parts.reduce((s, p) => s + p.minutes, 0)} min · ${parts.map((p) => p.title.split(' ·')[0].toLowerCase()).join(', ')}`, parts })
const part = (title: string, minutes: number, ref: string | null, sub?: string, vamp?: string, vampBpm?: number): Part => makePart(title, minutes, ref, { sub, vamp: vamp ?? null, vampBpm: vampBpm ?? null })

/** A starter's concept item becomes the module's concept (Dec 18); the page covers what the item said. */
const plan = (input: Parameters<typeof makePlan>[0], today: DayKey): Plan => withConcepts(makePlan(input, today))

export type Start = { id: string; title: string; goal: string; weeks: number; blurb: string; build: (today: DayKey) => Plan }

export const STARTS: Start[] = [
  {
    id: 'diminished',
    title: 'Diminished: the sound',
    goal: 'Hear the ♭9 and put it in a line: the diminished arpeggio from the 3rd of a dominant, resolved to I.',
    weeks: 1,
    blurb: 'One module, one sound. The scale, the arpeggio, a vamp to loop, a tune that uses it.',
    build: (today) =>
      plan(
        {
          title: 'Diminished: the sound',
          goal: 'Hear the ♭9 and put it in a line: the diminished arpeggio from the 3rd of a dominant, resolved to I.',
          source: 'starter',
          weeks: [
            makeWeek('Diminished: the sound', 'A dominant with a ♭9 is a diminished chord with a bass note. Learn the shape from the 3rd and every V7 gets this colour.', [
              concept('diminished', 'Diminished: the scale and the arpeggio', 'Symmetric in minor 3rds; the 7♭9 sound from the 3rd of a dominant.'),
              labItem('E°7 arpeggio (= C7♭9 from the 3rd)', arp('E', 'dim7', 7), 'Two octaves, then start it from each chord tone.'),
              labItem('G half-whole diminished', sc('G', 'hwdim', 3), 'The scale over G7; land on B (the 3rd) going to C.'),
              labItem('7♭9 through the cycle', arp('C', '7b9', 5, 'c4'), 'Every key, with the click.'),
              lesson('joe-pass-satin-doll', 'Satin Doll · Joe Pass', 'Every dominant in the bridge takes the ♭9; loop the bridge.'),
              song('Cheek to Cheek', 'Ella & Louis', 'the ♭9 on every V'),
              routine('Diminished routine', [
                part('E°7 arpeggio · Lab', 5, lab(arp('E', 'dim7', 7)), 'Two octaves up and down, then from the 3rd, 5th and 7th.'),
                part('Three licks over the vamp', 10, null, 'Make three licks that start on the ♭9 and land on the 3rd of Cmaj7.', 'G7 | G7 | Cmaj7 | Cmaj7', 80),
                part('Satin Doll bridge', 15, 'lesson:joe-pass-satin-doll', 'Loop the bridge; put the sound on each dominant.'),
              ]),
              note('You can play a ♭9 lick on any V7 in a tune, in time, without stopping.'),
            ]),
          ],
        },
        today,
      ),
  },
  {
    id: 'ii-v-language',
    title: 'ii–V language',
    goal: 'Lines over the ii–V–I in every key, from guide tones to bebop vocabulary, used on a tune.',
    weeks: 3,
    blurb: 'Three modules: guide tones and arpeggios, then enclosures and the bebop scale, then a tune.',
    build: (today) =>
      plan(
        {
          title: 'ii–V language',
          goal: 'Lines over the ii–V–I in every key, from guide tones to bebop vocabulary, used on a tune.',
          source: 'starter',
          weeks: [
            makeWeek('ii–V–I · guide tones and arpeggios', 'The 3rds and 7ths spell the changes by themselves. Hear them first; the arpeggios fill in around them.', [
              concept('guide-tones', 'Guide tones', 'The 3rds and 7ths: the line that spells the changes by itself.'),
              labItem('Shells 3–7 · ii–V–I', ch('C', 'maj7', 'shell37', '251'), 'Hear the half-step moves.'),
              labItem('ii–V–I arpeggios', arp('D', 'm7', 5, '251'), 'Dm7, G7, Cmaj7, two octaves, with the click.'),
              routine('Guide-tone routine', [
                part('Shells 3–7 · Lab', 5, lab(ch('C', 'maj7', 'shell37', '251')), 'Say the degree of each note.'),
                part('Guide-tone lines over the vamp', 10, null, 'Only 3rds and 7ths, whole notes, then halves, then with one approach note.', 'Dm7 | G7 | Cmaj7 | Cmaj7', 76),
                part('Arpeggios · Lab', 10, lab(arp('D', 'm7', 5, '251')), 'Each arpeggio from the 3rd.'),
              ]),
              listen('Wes Montgomery', 'Smokin’ at the Half Note', 'Every chorus of “No Blues” outlines the changes with no effort.'),
            ]),
            makeWeek('ii–V–I · enclosures and the bebop scale', 'Approach the chord tones from above and below; the bebop dominant puts them on the beat.', [
              concept('approach-notes', 'Approach notes and enclosures', 'Chromatic from below, diatonic from above, both around the target.'),
              labItem('G bebop dominant', sc('G', 'bebdom', 3), 'Eighth notes, chord tones on the downbeats.'),
              lesson('joe-pass-satin-doll', 'Satin Doll · Joe Pass', 'Hear how he encloses the 3rd on every ii–V.'),
              routine('Enclosure routine', [
                part('Bebop dominant · Lab', 5, lab(sc('G', 'bebdom', 3)), 'Up and down with the click.'),
                part('Enclose the 3rd over the vamp', 10, null, 'Target the 3rd of each chord with a two-note enclosure.', 'Dm7 | G7 | Cmaj7 | Cmaj7', 80),
                part('Satin Doll · A section', 15, 'lesson:joe-pass-satin-doll', 'Loop the first eight bars; copy one phrase a day.'),
              ]),
            ]),
            makeWeek('ii–V–I · on a tune', 'Everything from the two modules, through a whole form, in time.', [
              lesson('joe-pass-satin-doll', 'Satin Doll · Joe Pass', 'Play the head, then two choruses with only guide tones and enclosures.'),
              song('Autumn Leaves', 'Cannonball Adderley', 'ii–V–Is in two keys'),
              routine('Tune routine', [
                part('ii–V–I arpeggios · all keys', 5, lab(arp('D', 'm7', 5, '251')), 'Move the ii–V–I through the cycle.'),
                part('Two choruses on the vamp', 10, null, 'Build one idea over two choruses; no running.', 'Dm7 | G7 | Cmaj7 | A7 | Dm7 | G7 | Cmaj7 | Cmaj7', 88),
                part('Satin Doll · whole form', 15, 'lesson:joe-pass-satin-doll', 'The head, then the solo, slowed down.'),
              ]),
              note('You can play through Satin Doll with a line on every ii–V, without a chart.'),
            ], 'ii-v-language'),
          ],
        },
        today,
      ),
  },
  {
    id: 'chord-melody',
    title: 'Chord melody',
    goal: 'Arrange a ballad for one guitar: melody on top, harmony under it, a bass that moves.',
    weeks: 4,
    blurb: 'Four modules: drop 2 shapes, the melody on top, the bass, then your own arrangement.',
    build: (today) =>
      plan(
        {
          title: 'Chord melody',
          goal: 'Arrange a ballad for one guitar: melody on top, harmony under it, a bass that moves.',
          source: 'starter',
          weeks: [
            makeWeek('Chord melody · the shapes', 'Drop 2 on the top four strings, every inversion, so any melody note can sit on top of any chord.', [
              concept('drop-2-voicings', 'Drop 2 voicings', 'Four-note chords on adjacent strings; the jazz guitar sound.'),
              labItem('Drop 2 maj7 · cycle of 4ths', ch('C', 'maj7', 'drop2', 'c4'), 'Top four strings, nearest inversion each time.'),
              labItem('Drop 2 · ii–V–I', ch('C', 'maj7', 'drop2', '251'), 'Keep the top voice moving by step.'),
              routine('Shapes routine', [
                part('Drop 2 · cycle · Lab', 10, lab(ch('C', 'maj7', 'drop2', 'c4')), 'maj7, then m7, then 7.'),
                part('Drop 2 · ii–V–I · Lab', 10, lab(ch('C', 'maj7', 'drop2', '251')), 'Every key, top voice by step.'),
                part('Over the Rainbow · first phrase', 10, 'lesson:ted-greene-over-the-rainbow', 'Just the first four bars, as written.'),
              ]),
            ]),
            makeWeek('Chord melody · the melody on top', 'Put a melody note on top of each chord and let the voicing follow it.', [
              lesson('ted-greene-over-the-rainbow', 'Over the Rainbow · Ted Greene', 'Watch how each melody note chooses its voicing.'),
              concept('chord-melody', 'Chord melody', 'The melody on top, the harmony under it, one guitar.'),
              routine('Melody-on-top routine', [
                part('Drop 2 inversions · Lab', 8, lab(ch('C', 'maj7', 'drop2', 'static')), 'All four inversions in one place.'),
                part('Harmonise a scale', 10, null, 'C major on the top string, a chord under every note.', 'Cmaj7 | Cmaj7 | Dm7 | G7', 66),
                part('Over the Rainbow · A section', 15, 'lesson:ted-greene-over-the-rainbow', 'Slowed down; one phrase at a time.'),
              ]),
            ]),
            makeWeek('Chord melody · the bass moves', 'A bass line under the chords: roots, then 5ths, then walking.', [
              concept('voice-leading', 'Voice leading', 'Move each voice the shortest way; the chords connect themselves.'),
              lesson('joe-pass-satin-doll', 'Satin Doll · Joe Pass', 'Bass, chords and melody at once: listen for the bass.'),
              labItem('Drop 3 · ii–V–I', ch('C', 'maj7', 'drop3', '251'), 'The bass on the 6th string.'),
              routine('Bass routine', [
                part('Drop 3 · Lab', 8, lab(ch('C', 'maj7', 'drop3', '251')), 'Bass on the low string, chord above.'),
                part('Walk the bass under a vamp', 10, null, 'Thumb on the bass, fingers on the chord, two bars each.', 'Cmaj7 | Am7 | Dm7 | G7', 72),
                part('Satin Doll · intro', 15, 'lesson:joe-pass-satin-doll', 'Copy the first eight bars exactly.'),
              ]),
            ]),
            makeWeek('Chord melody · your arrangement', 'A ballad of your own: melody first, then the chords under it, then the bass.', [
              song('Tenderly', 'Ella & Louis', 'ballad to arrange'),
              song('Moonlight in Vermont', 'Ella & Louis', 'or this one'),
              routine('Arranging routine', [
                part('Melody alone', 5, null, 'The tune in the register you will keep.'),
                part('Chords under the melody', 15, null, 'One voicing per melody note; write the ones you choose.'),
                part('Play it through', 10, null, 'Slowly, in time, no stopping.'),
              ]),
              note('You can play the ballad through, chord melody, at a steady tempo.'),
            ], 'chord-melody-arrangements'),
          ],
        },
        today,
      ),
  },
  {
    id: 'benson-phrasing',
    title: 'Benson phrasing',
    goal: 'The attack and the phrasing behind George Benson’s lines: picking, the blues inside the bebop, the way a phrase breathes.',
    weeks: 2,
    blurb: 'Two modules: the picking, then the phrases, from the Affirmation transcription.',
    build: (today) =>
      plan(
        {
          title: 'Benson phrasing',
          goal: 'The attack and the phrasing behind George Benson’s lines.',
          source: 'starter',
          weeks: [
            makeWeek('Benson · the attack', 'The pick angled, the thumb bent, every note with the same weight: the sound starts in the right hand.', [
              concept('benson-picking', 'Benson picking', 'The pick angled, the thumb bent: the attack behind that phrasing.'),
              lesson('chase-benson-2-chords', 'Benson over two chords', 'Short, loopable, all attack.'),
              labItem('Spider · click', { mode: 'technique', ex: 'spider', pos: 5, bpm: 70 }, 'Even picking before anything else.'),
              routine('Attack routine', [
                part('Spider · Lab', 5, lab({ mode: 'technique', ex: 'spider', pos: 5, bpm: 70 }), 'Up 5 bpm when it is clean.'),
                part('Benson over two chords', 15, 'lesson:chase-benson-2-chords', 'One phrase, slowed down, until the attack matches.'),
                part('Same phrase over the vamp', 10, null, 'Play the phrase you copied, then answer it.', 'Dm7 | G7 | Dm7 | G7', 96),
              ]),
              listen('George Benson', 'Breezin’', 'The attack on every note of “Affirmation”.'),
            ]),
            makeWeek('Benson · the phrases', 'Affirmation, phrase by phrase: where he breathes, where the blues comes in.', [
              lesson('benson-affirmation', 'Affirmation · George Benson', 'The solo, with tabs on screen; loop one phrase a day.'),
              concept('question-and-answer', 'Question and answer phrasing', 'Two-bar call, two-bar response.'),
              routine('Phrases routine', [
                part('Spider · Lab', 5, lab({ mode: 'technique', ex: 'spider', pos: 5, bpm: 80 }), 'Warm the right hand.'),
                part('Affirmation · one phrase', 15, 'lesson:benson-affirmation', 'Loop it at 70%, then 85%, then full.'),
                part('Your answer to his phrase', 10, null, 'His phrase, then yours, over the vamp.', 'Fmaj7 | Em7 | Dm7 | Cmaj7', 100),
              ]),
              note('You can play two Affirmation phrases at tempo with the attack on every note.'),
            ]),
          ],
        },
        today,
      ),
  },
  {
    id: 'wes-arpeggios-octaves',
    title: 'Wes arpeggios and octaves',
    goal: 'Arpeggios that sing and octaves with the thumb: two things Wes did that nobody else did the same way.',
    weeks: 2,
    blurb: 'Two modules: the arpeggio lines, then the octaves, from the Wes transcription.',
    build: (today) =>
      plan(
        {
          title: 'Wes arpeggios and octaves',
          goal: 'Arpeggios that sing and octaves with the thumb.',
          source: 'starter',
          weeks: [
            makeWeek('Wes · the arpeggios', 'Lines built from arpeggios, connected by step, played with the thumb.', [
              lesson('chase-wes-arpeggios', 'Wes arpeggios', 'How he connects one arpeggio to the next.'),
              concept('arpeggio-lines', 'Arpeggio lines', 'Lines that outline the chord, then connect to the next one.'),
              labItem('maj7 · cycle of 4ths', arp('C', 'maj7', 5, 'c4'), 'Two octaves, thumb only.'),
              labItem('m7 · cycle of 4ths', arp('C', 'm7', 5, 'c4'), 'Same, minor.'),
              routine('Arpeggio routine', [
                part('maj7 arpeggios · Lab', 8, lab(arp('C', 'maj7', 5, 'c4')), 'Thumb only, two octaves.'),
                part('Wes arpeggios lesson', 15, 'lesson:chase-wes-arpeggios', 'Copy one line; play it in two keys.'),
                part('Arpeggio lines over the vamp', 10, null, 'Outline each chord, connect by step.', 'Dm7 | G7 | Cmaj7 | A7', 84),
              ]),
              listen('Wes Montgomery', 'The Incredible Jazz Guitar', '“Four on Six”, every chorus a lesson.'),
            ]),
            makeWeek('Wes · the octaves', 'Octave shapes with the thumb, the inside string muted, a melody that sounds twice as big.', [
              concept('octaves-and-thumb', 'Octaves and the thumb', 'The Wes sound: octave shapes with the thumb, muted in between.'),
              concept('octave-shapes', 'Octave shapes', 'The same note two strings over.'),
              routine('Octave routine', [
                part('Octave shapes up the neck', 8, lab(sc('C', 'majpent', 7)), 'The pentatonic in octaves, thumb only.'),
                part('A melody in octaves', 10, null, 'The head of a tune you know, all in octaves, in time.', 'Cmaj7 | Cmaj7 | Fmaj7 | Fmaj7', 80),
                part('Wes lesson · the octave chorus', 15, 'lesson:chase-wes-arpeggios', 'Find where he switches to octaves; copy four bars.'),
              ]),
              note('You can play a whole head in octaves at tempo with the inside string silent.'),
            ]),
          ],
        },
        today,
      ),
  },
]

export const startById = (id: string) => STARTS.find((s) => s.id === id)
