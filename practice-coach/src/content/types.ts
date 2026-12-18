/** Content types. Everything under /src/content is static, typed data. */

/**
 * A session part's id. The four fixed ids were the whole story until Dec 15;
 * now a routine item carries its own parts with unique ids, so this is any
 * string. PART_IDS stays as the default four, for old data and the old plans.
 */
export type PartId = string
export const PART_IDS: PartId[] = ['triads', 'arps', 'concept', 'application']

export type LessonStatus = 'approved' | 'candidate' | 'rejected'

export type Moment = { label: string; a: number; b: number }

export type BarRow = { t: number; bars: string; chords: string; what: string; tags: string[] }

/** A link into Fretboard Lab, built with lib/lab.ts (labPath). */
export type LabLink = { label: string; labUrl: string }

export type VideoOption = { youtubeId: string; channel: string; title: string; note?: string }

export type Lesson = {
  id: string
  /** 'song' = a transcription of real music; 'concept' = a teaching video. */
  kind: 'song' | 'concept'
  title: string
  artist: string
  song: string
  album?: string
  year?: number
  youtubeId: string
  channel: string
  videoTitle?: string
  /** Other candidate videos for the same lesson (reviewed in "To review"). */
  altVideos?: VideoOption[]
  /** Videos already rejected, kept so they don't get re-added. */
  rejectedVideos?: VideoOption[]
  status: LessonStatus
  concepts: string[]
  tempo?: number
  bars?: number
  summary?: string
  verification?: string
  barMap?: BarRow[]
  moments?: Moment[]
  theory?: string[]
  drills?: LabLink[]
}

export type SessionPart = {
  id: PartId
  title: string
  /** Short label used in the "Share with Dad" text, e.g. "Triads (D–G–B)". */
  shareLabel: string
  focus: string
  instruction: string
  minutes: { 30: number; 60: number }
  labLinks?: LabLink[]
  lessonId?: string
  externalLinks?: { label: string; url: string }[]
  /** Several things to choose from (Application: songs from your genres, a discovery pick…). */
  options?: PartOption[]
  /** One line: why this part matters for the player's vision. */
  why?: string
  /** Chords to loop while doing it ("G7 | G7 | Cmaj7 | Cmaj7") and a starting tempo. */
  vamp?: string
  vampBpm?: number
}

export type PartOption = { label: string; sub?: string; url: string; kind: 'song' | 'listen' | 'lesson' | 'discover' | 'goal' }

export type BlockWeek = {
  week: number
  triads: string
  arps: string
  concept: string
  application: string
}

export type Block = {
  n: number
  title: string
  weeks: [number, number]
  summary: string
  /** Week-by-week table; only blocks with detail have it. */
  detail?: {
    daily: { part: PartId; m30: number; m60: number; what: string }[]
    table: BlockWeek[]
    doneWhen: string[]
    tune?: { title: string; artist: string }
    notes?: string[]
  }
}

export type RepertoireTune = { title: string; artist: string; lane: string; blocks: number[] }

export type Profile = {
  name: string
  identity: string
  northStar: string
  test: string
  chasing: string
  strengths: string
  gaps: string
  theory: string
  coreProblem: string
  listening: { genres: string[]; artists: string[] }
  guitarHeroesNow: string[]
  foundation: string[]
  learningStyle: string
}

/* ------------------------------------------------------------------------ *
 * v0.2 (Dec 18): a concept lesson is data, generated offline and checked by
 * code. Everything below is what `src/content/generated/<concept>.json` holds.
 * Every musical fact in it was computed by `src/theory` or quoted from a
 * creator; the AI wrote only the one-line words, from facts handed to it.
 * ------------------------------------------------------------------------ */

export type StyleTag = 'Benson' | 'Wes' | 'soul' | 'bebop' | 'blues' | 'gospel' | 'melody'

/** A chord under a lick, in beats from the start of the lick. */
export type LickChord = { symbol: string; start: number; beats: number }

/**
 * One note of a lick as tab: string 1 (high E) … 6 (low E), fret, start beat and
 * duration in beats. `bend` is semitones bent up from the fret (0.5 or 1);
 * `tech` is the one technique mark the tab shows.
 */
export type LickNote = {
  string: number
  fret: number
  start: number
  duration: number
  bend?: number
  tech?: 'slide' | 'hammer' | 'pull' | 'bend' | 'ghost'
}

export type LickJob = 'starts phrase' | 'ends phrase' | 'ascending' | 'descending' | 'arch' | 'ii–V' | 'V–I' | 'static'

/** One note's analysis by degree, computed. */
export type NoteAnalysis = { start: number; note: string; chord: string; degree: string; chordTone: boolean }

export type LickValidation = {
  ok: boolean
  /** every check, named, with what it found */
  checks: { name: string; ok: boolean; detail: string }[]
}

export type Lick = {
  id: string
  conceptId: string
  title: string
  styleTag: StyleTag
  tempo: number
  /** 1 simple → 3 complex; sorts the list */
  level: 1 | 2 | 3
  chords: LickChord[]
  notes: LickNote[]
  /** computed: what each note is over its chord */
  analysis: NoteAnalysis[]
  /** computed: "A♭ = ♭9 of G7 · lands on E = 3rd of Cmaj7" */
  summary: string
  jobs: LickJob[]
  /** AI, from the computed facts only */
  takeaway: string
  /** AI, one rhythm or technique note */
  technique: string
  status: 'checked' | 'hidden'
  validation: LickValidation
}

/** Step 0 of a concept lesson: the one rule you can play, a diagram and the skippable why. */
export type Rule = {
  /** one sentence you can play */
  line: string
  /** the computed example that proves it, e.g. "G7 → play B°7 (B D F A♭)" */
  example: string
  /** 3–5 lines, skippable */
  why: string[]
}

/** A moment on a trusted creator's video, from the creator's own chapter text. Never claims notes. */
export type CreatorMoment = {
  id: string
  conceptId: string
  youtubeId: string
  channel: string
  channelId: string
  videoTitle: string
  chapterTitle: string
  /** seconds */
  start: number
  end: number
  tags: string[]
  /** the creator's own words (title, chapter, description line) */
  claim: string
  status: 'found' | 'hidden'
}

/** Step 5: the concept applied to a real tune's changes, computed per chord. */
export type TuneApplication = {
  tune: string
  key: string
  /** bars as "Dm7 G7 | Dm7 G7 | …" */
  changes: string
  /** per dominant: what to play, computed */
  map: { over: string; play: string; notes: string }[]
  /** the backing loop, sustained chords, bpm */
  bpm: number
  note: string
}

export type Concept = {
  id: string
  title: string
  group: string
  rule: Rule
  /** step 1: Lab presets, computed from the rule's root and transposable */
  shapes: { label: string; lab: string; notes: string }[]
  /** step 2 */
  demos: Lick[]
  /** step 3 */
  licks: Lick[]
  /** step 4 */
  moments: CreatorMoment[]
  /** step 5 */
  application: TuneApplication | null
  generatedAt: string
}
