/**
 * The Diminished lesson. Every musical fact here is computed by src/theory at
 * module load (the rule's example, the why lines, the shapes' notes, the
 * Satin Doll map); the demos and licks come from the generated, checked JSON.
 * Nothing in this file is recalled prose about music.
 */
import { chordNotes, dim7Equivalents, dim7Family, diminishedFor, dim7Map, dominantsFor, halfWholeFor, intervalBetween, noteName, parseChord, sameNotes, scaleNotes, wholeHalfTwin, KEY_ROOTS, transposeChord } from '../../theory/index.js'
import type { LabPreset } from '../../lib/lab.js'
import { labQuery } from '../../lib/lab.js'
import generated from '../generated/diminished.json'
import foundMoments from '../generated/moments-diminished.json'
import type { Concept, CreatorMoment, Lick, Rule, TuneApplication } from '../types.js'

const b = diminishedFor('G7')!
const hw = halfWholeFor('G7')!
const twin = wholeHalfTwin('G7')!

function computedRule(): Rule {
  const tones = b.tones.map((t) => t.note)
  const thirds = tones.slice(1).map((n, i) => intervalBetween(tones[i], n).name)
  const allMinorThirds = thirds.every((x) => x === 'm3')
  const families = new Set(KEY_ROOTS.map((r) => dim7Family(parseChord(r + '°7')!)!.symbol))
  const flatNine = noteName(parseChord('G7b9')!.tones.find((t) => t.degree === 'b9')!.note)
  const dominants = dominantsFor(b).map((d) => noteName(d.root) + '7')
  return {
    line: 'A °7 built on the 3rd of any V7 is that V7♭9 without its root.',
    example: `G7 → play ${noteName(b.root)}°7 (${chordNotes(b).join(' ')})`,
    why: [
      allMinorThirds ? `Stacked minor 3rds: ${tones.map((n) => noteName(n)).join('–')}, each a minor 3rd apart, so the shape repeats every three frets.` : '',
      `${noteName(b.root)}°7 = ${dim7Equivalents(b).slice(1).map((c) => noteName(c.root) + '°7').join(' = ')}: the same four notes. One shape covers four dominants (${dominants.join(', ')}).`,
      `Only ${families.size} °7 chords exist: every one of the twelve is a spelling of ${[...families].join(', ')}.`,
      `${flatNine} is the ♭9 of G7. It sits in G half-whole (${scaleNotes(hw).join(' ')}), which has the same notes as ${noteName(twin.root)} whole-half${sameNotes(hw, twin) ? '' : ' (not verified)'}.`,
      `It resolves by half step: ${flatNine} falls to G and B rises to C.`,
    ].filter(Boolean),
  }
}

/** Lab roots are spelled the Lab's way: Db Eb F# Ab Bb. */
const labRoot = (name: string) => name.replace('♭', 'b').replace('♯', '#')

/** The three shapes for a dominant, computed: its °7 arpeggio, its half-whole scale, °7 drop 2 voicings. */
export function shapesFor(dominant: string): Concept['shapes'] {
  const d = diminishedFor(dominant)
  const h = halfWholeFor(dominant)
  if (!d || !h) return []
  const arp: LabPreset = { mode: 'arpeggios', root: labRoot(noteName(d.root)), type: 'dim7', pos: 5, move: 'static', pat: 'ud' }
  const sc: LabPreset = { mode: 'scales', root: labRoot(noteName(h.root)), scale: 'hwdim', pos: 3 }
  const ch: LabPreset = { mode: 'chords', root: labRoot(noteName(d.root)), type: 'dim7', voicing: 'drop2', move: 'static' }
  return [
    { label: `${noteName(d.root)}°7 arpeggio`, lab: labQuery(arp), notes: chordNotes(d).join(' ') },
    { label: `${noteName(h.root)} half-whole scale`, lab: labQuery(sc), notes: scaleNotes(h).join(' ') },
    { label: `${noteName(d.root)}°7 drop 2 voicings`, lab: labQuery(ch), notes: chordNotes(d).join(' ') },
  ]
}

/** The twelve dominants, from G7, as the key selector shows them. */
export const DOMINANTS = Array.from({ length: 12 }, (_, i) => transposeChord('G7', i))

const SATIN_DOLL_A = 'Dm7 G7 | Dm7 G7 | Em7 A7 | Em7 A7 | Am7 D7 | A♭m7 D♭7 | Cmaj7 | Cmaj7'

function satinDoll(): TuneApplication {
  return {
    tune: 'Satin Doll',
    key: 'C',
    changes: SATIN_DOLL_A,
    map: dim7Map(SATIN_DOLL_A),
    bpm: 112,
    note: 'The A section, standard lead-sheet changes in C. Over every V7 play the °7 from its 3rd; the ♭9 falls a half step into the next chord.',
  }
}

export const DIMINISHED: Concept = {
  id: 'diminished',
  title: 'Diminished',
  group: 'theory',
  rule: computedRule(),
  shapes: shapesFor('G7'),
  demos: generated.demos as Lick[],
  licks: generated.licks as Lick[],
  moments: (foundMoments.moments as CreatorMoment[]).filter((m) => m.status === 'found'),
  application: satinDoll(),
  generatedAt: generated.generatedAt,
}

/** Generated, checked lessons by slug. A slug not here shows the engine's shapes only (two tiers; see the v0.2 audit). */
export const LESSONS_BY_SLUG: Record<string, Concept> = { diminished: DIMINISHED }
export const lessonFor = (slug: string): Concept | undefined => LESSONS_BY_SLUG[slug]
