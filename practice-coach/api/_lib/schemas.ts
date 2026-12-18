/**
 * Shapes shared by the server functions and the app. The AI returns these as
 * structured output (validated by zod), so the app can render screens and
 * results without parsing prose.
 *
 * Every optional field is `nullable` rather than `optional`: structured
 * outputs want every property present.
 */
import { z } from 'zod'

export const OptSchema = z.object({
  id: z.string().describe('short stable id, lowercase, no spaces'),
  label: z.string(),
  sub: z.string().nullable().describe('small secondary text, e.g. the artist or instrument'),
})

export const ScreenSchema = z.object({
  id: z.string().describe('unique within the whole assessment, e.g. "s12"'),
  kind: z
    .enum(['yn', 'one', 'multi', 'grid', 'quiz', 'text', 'longtext', 'rank'])
    .describe(
      'yn: Yes/No/Not sure · one: pick one · multi: choose all that apply · grid: select once = know, twice = can play · quiz: one right answer · text: up to `max` short lines · longtext: a written answer · rank: pick up to `max` in order',
    ),
  eyebrow: z.string().nullable().describe('tiny label above the question: the area, e.g. "Chords" or "Blues"'),
  prompt: z.string().describe('the question, short and specific'),
  help: z.string().nullable().describe('one short line under the question, only when needed'),
  options: z.array(OptSchema).nullable().describe('for one, multi, quiz, rank, grid (grid uses them as items)'),
  max: z.number().int().nullable().describe('multi/rank: max picks · text: number of lines'),
  noneLabel: z.string().nullable().describe('multi: label for the "none of these" button'),
  playLabel: z.string().nullable().describe('grid: what selecting twice means, e.g. "can play it"'),
  correct: z.string().nullable().describe('quiz: the id of the correct option'),
  placeholder: z.string().nullable(),
  examples: z.array(z.string()).nullable().describe('longtext: tappable starter phrases'),
  tag: z.string().nullable().describe('what this measures, e.g. "chords:triads" or "taste:genre" (not shown)'),
  level: z.number().int().min(0).max(5).nullable().describe('yn: the mastery level being asked about (0–5)'),
})
export type AiScreen = z.infer<typeof ScreenSchema>

export const InterviewResponseSchema = z.object({
  screens: z.array(ScreenSchema).describe('at most 3: ' + 'the next 1–3 screens; several only when the later ones do not depend on the earlier answers; empty when blockDone'),
  blockDone: z.boolean().describe('true when this block has enough or its budget is spent'),
  summary: z
    .string()
    .nullable()
    .describe('only when blockDone: 2–4 sentences, second person, specific and honest: "Here\'s what I heard…". The player can correct it.'),
  notes: z
    .string()
    .describe('your private running model of this player in ≤80 words: level estimates per area, trust, hypotheses, what to probe next. Fed back to you on the next call.'),
})
export type InterviewResponse = z.infer<typeof InterviewResponseSchema>

export const LevelSchema = z.number().int().min(0).max(5)

export const ModuleSchema = z.object({
  id: z.string().describe('short slug'),
  title: z.string().describe('named for the music or outcome, not the exercise, e.g. "The bar 7 run at tempo"'),
  weeks: z.number().int().min(1).max(3).describe('default 1; 2–3 only when the material needs it'),
  why: z.string().describe('one line, in terms of THIS player\'s vision or gap'),
  towards: z.string().nullable().describe('the signature song/solo this module works toward, if any'),
  trains: z.array(z.string()).describe('skill tags this module trains'),
  warmups: z
    .array(
      z.object({
        label: z.string(),
        instruction: z.string(),
        lab: z.string().nullable().describe('Fretboard Lab preset query, e.g. "mode=chords&root=C&type=maj&voicing=close3&set=GBE&move=c4" — only from the allowed vocabulary'),
      }),
    )
    .describe('exactly two short daily warm-ups on the fundamentals this player needs (chords/voicings first, then arpeggios/scales/technique)'),
  concept: z.object({
    label: z.string(),
    instruction: z.string().describe('2–3 sentences: exactly what to do today'),
    lab: z.string().nullable(),
    vamp: z.string().nullable().describe('the chords to loop while doing it, one bar per "|", e.g. "G7 | G7 | Cmaj7 | Cmaj7" or "Dm7 | G7 | Cmaj7 | Cmaj7"; null when the concept is not played over a vamp'),
    vampBpm: z.number().int().nullable().describe('starting tempo for the vamp, 40–200'),
  }),
  emphasis: z.string().nullable().describe('the ONE genre this module\'s songs and transcriptions are in (recommended for this player; the player can change it)'),
  listening: z.array(z.string()).describe('up to two genres to listen in during this module, for diversity; the first is usually the emphasis'),
  listen: z
    .array(z.object({ artist: z.string(), album: z.string(), genre: z.string(), why: z.string() }))
    .describe('2 or 3 albums to listen to during this module, drawn from the listening genres, each with a one-line why in the player\'s terms'),
  application: z.object({
    instruction: z.string(),
    songs: z
      .array(
        z.object({
          title: z.string(),
          artist: z.string(),
          note: z.string().nullable(),
          how: z
            .enum(['transcription', 'ear'])
            .nullable()
            .describe('"transcription" when a full tabs/notation-on-screen video almost certainly exists; "ear" for a one-off live/interview performance or obscure track the player learns from the recording with the looper'),
        }),
      )
      .describe('3 to 5 real songs/solos to choose from: their named pieces first when relevant, songs from their genres, one discovery pick'),
  }),
  doneWhen: z.array(z.string()).describe('2 or 3 concrete, checkable checks'),
})
export type AiModule = z.infer<typeof ModuleSchema>

export const ResultSchema = z.object({
  profile: z.object({
    type: z.string().describe('a player type in 2–5 words, e.g. "Feel-First Soul Player"'),
    read: z.array(z.string()).describe('3 to 7 short honest sentences: strengths, the biggest know-but-don\'t-use gap, the one unlock, next steps. No flattery.'),
    trust: z.number().describe('0 to 1: how much the self-reports were confirmed by the quick checks (1 = fully)'),
  }),
  vision: z.object({
    statement: z.string(),
    where: z.array(z.string()),
    pieces: z.array(
      z.object({
        title: z.string(),
        artist: z.string().nullable(),
        needs: z.array(z.string()).describe('the skills inside this piece'),
        have: z.array(z.string()),
        missing: z.array(z.string()),
      }),
    ),
    wants: z.array(z.string()),
  }),
  skills: z
    .array(
      z.object({
        area: z.string().describe('chords · scales · arpeggios · fretboard · theory · ear · improvising · rhythm & timing · technique · repertoire · genre-specific'),
        skill: z.string(),
        level: LevelSchema,
        evidence: z.string().describe('what they said or got right/wrong that supports this'),
      }),
    )
    .describe('8 to 24 skills that matter for this player, with honest 0–5 levels'),
  gaps: z
    .array(z.object({ skill: z.string(), from: LevelSchema, to: LevelSchema, why: z.string() }))
    .describe('2 to 8, ordered: the gaps that unlock their vision first'),
  taste: z.object({
    genres: z.array(z.object({ id: z.string(), name: z.string(), rank: z.number().int(), depth: z.string().describe('"deep" / "solid" / "listening first"') })),
    dimensions: z.array(z.object({ name: z.string(), lean: z.string() })).describe('e.g. harmonically sophisticated ↔ raw, groove ↔ lead, clean ↔ gritty, vintage ↔ modern, composed ↔ improvised'),
    inspires: z.array(z.string()).describe('what lights this player up, in their words where possible'),
    listening: z.array(z.object({ artist: z.string(), album: z.string(), genre: z.string(), why: z.string() })).describe('up to 10 albums'),
  }),
  practice: z.object({
    minutesPerDay: z.number().int().describe('from their answer; 30 or 60 if unsure'),
    daysPerWeek: z.number().int().describe('from their answer; 3–7'),
  }),
  modules: z.array(ModuleSchema).describe('4 to 10 modules, the recommended curriculum in order; 1–3 weeks each; the player will keep, swap, drop, reorder'),
})
export type AiResult = z.infer<typeof ResultSchema>

/** Structured outputs choke on the full result schema ("compiled grammar too large"), so results come in two calls. */
export const ResultCoreSchema = ResultSchema.omit({ modules: true })
export type AiResultCore = z.infer<typeof ResultCoreSchema>
export const ModulesSchema = z.object({ modules: z.array(ModuleSchema).describe('4 to 10 modules in order') })

/* ---------------- request bodies ---------------- */

export const TurnSchema = z.object({
  screen: ScreenSchema,
  answer: z.unknown().describe('the player\'s answer in the app\'s format'),
})
export type Turn = z.infer<typeof TurnSchema>

export const BlockIdSchema = z.enum(['skills', 'taste', 'vision'])
export type BlockId = z.infer<typeof BlockIdSchema>

export const InterviewRequestSchema = z.object({
  block: BlockIdSchema,
  turns: z.array(TurnSchema),
  /** screens answered in the current block */
  blockAsked: z.number().int().min(0),
  notes: z.string().nullable(),
  /** the player's correction to a block summary, if any */
  correction: z.string().nullable(),
  summaries: z.record(z.string(), z.string()).nullable(),
})
export type InterviewRequest = z.infer<typeof InterviewRequestSchema>

export const ResultsRequestSchema = z.object({
  turns: z.array(TurnSchema),
  notes: z.string().nullable(),
  summaries: z.record(z.string(), z.string()).nullable(),
  corrections: z.record(z.string(), z.string()).nullable(),
})
export type ResultsRequest = z.infer<typeof ResultsRequestSchema>

export const ModulesRequestSchema = z.object({
  turns: z.array(TurnSchema),
  core: ResultCoreSchema,
})
export type ModulesRequest = z.infer<typeof ModulesRequestSchema>

/* ---------------- songs for a module, in a chosen genre ---------------- */

export const SongSchema = z.object({
  title: z.string(),
  artist: z.string(),
  note: z.string().nullable(),
  how: z.enum(['transcription', 'ear']).nullable(),
})
export type AiSong = z.infer<typeof SongSchema>

export const SongsResponseSchema = z.object({
  instruction: z.string().describe('the application instruction rewritten for these songs (what to lift, how to apply the idea)'),
  songs: z.array(SongSchema).describe('exactly the number of songs asked for'),
})
export type SongsResponse = z.infer<typeof SongsResponseSchema>

export const SongsRequestSchema = z.object({
  module: z.object({
    title: z.string(),
    why: z.string().nullable().optional(),
    concept: z.object({ label: z.string(), instruction: z.string() }),
    trains: z.array(z.string()).optional(),
    towards: z.string().nullable().optional(),
  }),
  genre: z.string().min(1).max(60),
  count: z.number().int().min(1).max(6),
  /** titles already in the module or rejected by the player; never pick these */
  exclude: z.array(z.string()).max(60),
  /** the player's results (profile, vision, taste) for wording and level */
  result: z.record(z.string(), z.unknown()).nullable().optional(),
})
export type SongsRequest = z.infer<typeof SongsRequestSchema>

/* ---------------- gig charts ---------------- */

export const ChartSectionSchema = z.object({
  label: z.string().describe('I, V, Pre, C, B, A, Solo, Tag, Vamp, Out, Interlude, or "Form" for a one-form song'),
  bars: z.string().describe('the bars in Nashville numbers: "|" between bars, "%" repeats the last bar, ":||" closes a repeat, two chords in one bar separated by a space ("1 2-7"), qualities right after the degree: 1, 6-7, 4Δ, 57, b6Δ, 2ø, 5#°, 1/3, 57(#9), 2-9(11). Empty string when the section has no chords (a free intro)'),
  note: z.string().nullable().describe('a short performance note: "riff", "gtr improv", "2x light groove", "hits on 1"'),
})
export const ChartSchema = z.object({
  key: z.string().describe('the key the recording is in, e.g. "G", "Cm", "Ab"'),
  tempo: z.number().int().nullable().describe('bpm, or null if unsure'),
  feel: z.string().nullable().describe('"slow 12/8", "medium swing", "straight 8ths at 96"'),
  sections: z.array(ChartSectionSchema).describe('each distinct section once, with its bars'),
  form: z.array(z.string()).describe('the roadmap: section labels in played order, e.g. ["I","V","Pre","C","V","Pre","C2","Solo: V/Pre/C","C","Vamp"]'),
  tips: z.array(z.string()).describe('2–4 things a gigging player needs: the signature riff, the stop, the turnaround, how the ending goes'),
  confidence: z.enum(['high', 'medium', 'low']).describe('how sure you are of these changes from memory'),
})
export type Chart = z.infer<typeof ChartSchema>
export const ChartRequestSchema = z.object({
  title: z.string().min(1).max(200),
  artist: z.string().max(200).nullable().optional(),
  key: z.string().max(10).nullable().optional().describe('the key the band plays it in, if known'),
  notes: z.string().max(500).nullable().optional(),
})
export type ChartRequest = z.infer<typeof ChartRequestSchema>

/* ---------------- cross-check: the recording vs published charts ---------------- */

export const HeardBarSchema = z.object({
  start: z.number(),
  end: z.number(),
  chords: z.array(z.string().max(16)).max(4),
  confidence: z.number().min(0).max(1),
})
export const CrossCheckRequestSchema = z.object({
  title: z.string().min(1).max(200),
  artist: z.string().max(200).nullable().optional(),
  key: z.string().max(10).nullable().optional().describe('the key the chart is in (the band\'s key when they transpose)'),
  tempo: z.number().int().nullable().optional(),
  feel: z.string().max(60).nullable().optional(),
  /** what the app's listener heard on the record */
  heard: z
    .object({
      key: z.string().max(10),
      tempo: z.number(),
      meter: z.number().int(),
      seconds: z.number(),
      confidence: z.number(),
      bars: z.array(HeardBarSchema).max(800),
    })
    .nullable()
    .optional(),
  sections: z.array(z.object({ label: z.string().max(40), bars: z.string().max(2000), lyrics: z.string().max(4000), note: z.string().max(200) })).max(60),
  form: z.array(z.string().max(40)).max(80),
  notes: z.string().max(1000).nullable().optional(),
})
export type CrossCheckRequest = z.infer<typeof CrossCheckRequestSchema>

export const DoubtSchema = z.object({
  section: z.string().describe('the section label exactly as written in sections'),
  bar: z.number().int().min(1).describe('1-based bar number within that section\'s bars as written ("%" counts as a bar)'),
  heard: z.string().nullable().describe('what the listener heard in that bar (chord names), null if it heard nothing there'),
  published: z.string().nullable().describe('what the published sources say for that bar, null if none covers it'),
  chosen: z.string().describe('what the chart now says there, in numbers'),
  why: z.string().describe('one sentence: why this reading, and how to settle it by ear ("listen for the bass at 1:12")'),
})
export type Doubt = z.infer<typeof DoubtSchema>
export const CrossCheckSectionSchema = ChartSectionSchema.extend({
  lyricsFrom: z.string().nullable().describe('the label of the LYRIC SECTION whose words are sung over these bars, copied exactly; null for an instrumental section or when no lyric sections were given'),
  confidence: z.enum(['high', 'medium', 'low']).describe('how sure the bars of this section are after the check'),
})
export const SourceSchema = z.object({
  title: z.string().describe('the page title or site and what it is'),
  url: z.string().describe('the page URL as fetched or returned by search'),
  used: z.string().describe('what it contributed, in a few words: "chords agree throughout", "shows the 2-7 in the pre", "live version: half-time bridge"'),
})
export const CrossCheckSchema = z.object({
  key: z.string().describe('the chart\'s key: the given chart key if one was given, else the recording\'s'),
  tempo: z.number().int().nullable().describe('bpm, from the recording unless the sources show it was heard at half or double time'),
  feel: z.string().nullable().describe('"slow 12/8", "medium swing", "straight 8ths"'),
  sections: z.array(CrossCheckSectionSchema).describe('the chart sections in song order'),
  form: z.array(z.string()).describe('the roadmap: section labels in played order'),
  tips: z.array(z.string()).describe('2–4 things a gigging player needs: the signature riff, the stop, the turnaround, how the ending goes'),
  doubts: z.array(DoubtSchema).describe('every bar where the recording, the sources and the chart disagree, or where the chart rests on a low-confidence hearing; empty when everything agrees'),
  sources: z.array(SourceSchema).describe('every page that informed the chart; empty if nothing useful was found'),
  summary: z.string().describe('3–5 plain sentences for the player: what was checked against what, where the sources agreed, what is still in doubt'),
  confidence: z.enum(['high', 'medium', 'low']).describe('how sure the whole chart is now'),
})
export type CrossCheck = z.infer<typeof CrossCheckSchema>
/** What the route returns: the check plus how it was made (web pages read, or memory only when the web tools were unavailable). */
export type CrossCheckResult = CrossCheck & { web: { searches: number; fetches: number; mode: 'web' | 'memory' } }

/** A track read from a playlist link. */
export type PlaylistTrack = { title: string; artist: string; album: string | null; seconds: number | null }
export type PlaylistRead = { name: string; source: 'spotify' | 'apple' | 'youtube' | 'deezer'; tracks: PlaylistTrack[] }
export const PlaylistRequestSchema = z.object({ url: z.string().min(8).max(600) })
export const LyricsRequestSchema = z.object({ title: z.string().min(1).max(200), artist: z.string().max(200), seconds: z.number().int().nullable().optional() })
export type LyricsRequest = z.infer<typeof LyricsRequestSchema>
export type LyricsResult = { title: string; artist: string; album: string | null; seconds: number | null; plain: string; synced: string | null; instrumental: boolean }
export const SongSearchRequestSchema = z.object({ q: z.string().min(2).max(200) })
export type SongSearchRequest = z.infer<typeof SongSearchRequestSchema>
export type SongSearchHit = { title: string; artist: string; album: string | null; seconds: number | null }
export type PlaylistRequest = z.infer<typeof PlaylistRequestSchema>

/* ---------------- end-of-module re-check ---------------- */

export const RecheckScreenSchema = ScreenSchema.extend({
  skill: z.string().describe('the skill this question measures, copied EXACTLY from the skills list given'),
})
export type RecheckScreen = z.infer<typeof RecheckScreenSchema>

export const RecheckResponseSchema = z.object({ screens: z.array(RecheckScreenSchema).describe('exactly two screens: one quiz with a right answer, one yn at the level the module aimed for') })
export type RecheckResponse = z.infer<typeof RecheckResponseSchema>

export const RecheckRequestSchema = z.object({
  module: z.object({ title: z.string(), concept: z.string(), trains: z.array(z.string()), doneWhen: z.array(z.string()) }),
  skills: z.array(z.object({ skill: z.string(), level: z.number().int() })).max(30),
  checks: z.array(z.object({ text: z.string(), done: z.boolean() })).max(10),
})
export type RecheckRequest = z.infer<typeof RecheckRequestSchema>

/* ---------------- the weekly coach review ---------------- */

export const ProposalSchema = z.object({
  id: z.string().describe('short slug, unique in this review'),
  kind: z.enum(['tempo', 'extend', 'advance', 'swap_warmup', 'emphasis', 'session_length', 'note']).describe('what the change does; "note" = an observation with nothing to apply'),
  title: z.string().describe('one line, in the player\'s terms, e.g. "Raise the spider to 85 bpm"'),
  evidence: z.string().describe('the logged facts this rests on, with dates and numbers; never a guess'),
  change: z.object({
    label: z.string().nullable().describe('tempo/swap_warmup: the exercise label exactly as logged'),
    bpm: z.number().int().nullable(),
    moduleId: z.string().nullable(),
    weeks: z.number().int().nullable().describe('extend: the new total weeks for the module'),
    genre: z.string().nullable(),
    minutes: z.number().int().nullable(),
    warmup: z.object({ label: z.string(), instruction: z.string(), lab: z.string().nullable() }).nullable().describe('swap_warmup: the replacement'),
  }),
  risk: z.enum(['low', 'medium']).describe('low = easy to undo and small; medium = changes the plan\'s shape'),
})
export type Proposal = z.infer<typeof ProposalSchema>

export const ReviewSchema = z.object({
  note: z.string().describe('3–6 plain sentences: what the logs show, said to the player; specific, no flattery, no filler'),
  proposals: z.array(ProposalSchema).describe('0 to 4, most useful first; none is a fine answer when the logs are thin'),
  memory: z.string().describe('updated running notes about this player for the next review (≤120 words): patterns, what they accepted or vetoed, what to watch'),
})
export type Review = z.infer<typeof ReviewSchema>

export const ReviewRequestSchema = z.object({
  /** compact text blocks built on the client */
  plan: z.string().max(6000),
  sessions: z.string().max(8000),
  activity: z.string().max(6000),
  checks: z.string().max(2000).nullable().optional(),
  memory: z.string().max(2000).nullable().optional(),
  decisions: z.string().max(2000).nullable().optional().describe('earlier proposals and whether the player accepted or vetoed them'),
  profile: z.string().max(1500).nullable().optional(),
  today: z.string().max(10),
})
export type ReviewRequest = z.infer<typeof ReviewRequestSchema>

/* ---------------- in-app video search ---------------- */

/** One search result (defined here so the client can import the type without pulling in server code). */
export type VideoHit = {
  id: string
  title: string
  channel: string
  length: string | null
  score: number
  hint: string | null
}

export const VideoSearchRequestSchema = z.object({
  q: z.string().min(1).max(200),
  /** video ids the player already rejected */
  exclude: z.array(z.string().max(20)).max(50).optional(),
})
export type VideoSearchRequest = z.infer<typeof VideoSearchRequestSchema>

/* ---------------- learn it by ear ---------------- */

export const EarGuideSchema = z.object({
  piece: z.object({ title: z.string(), artist: z.string() }),
  confidence: z.enum(['high', 'medium', 'low']).describe('how well you know THIS recording/performance from memory'),
  honesty: z.string().describe('one sentence: you cannot hear the recording; what below is from memory and what the player must verify by ear'),
  underlying: z
    .object({
      song: z.string(),
      by: z.string().describe('writer or original artist'),
      key: z.string().nullable(),
      meter: z.string().nullable(),
      form: z.string().nullable().describe('e.g. "AABA, 32 bars" or "verse / bridge / verse, 3/4"'),
      hasTranscriptions: z.boolean().describe('true when the ORIGINAL song is widely transcribed (tabs on screen videos very likely exist)'),
      learnFirst: z.string().describe('what to learn from the original first and why; "" if the piece is itself the original'),
    })
    .describe('the song underneath the performance; the skeleton every arrangement hangs on'),
  skeleton: z
    .array(z.object({ section: z.string(), bars: z.string().nullable(), chords: z.string(), note: z.string().nullable() }))
    .describe("the song's form by section with the original changes; what the player loops against"),
  sections: z
    .array(
      z.object({
        label: z.string().describe('section of the performance, named by the form (e.g. "Verse 1", "Bridge", "Outro cadenza")'),
        listenFor: z.array(z.string()).describe('2–4 concrete things to listen for: bass movement, chord quality changes, where fills sit, rhythmic feel'),
        tryThis: z.string().describe('one instruction for working this section out by ear'),
        lab: z.string().nullable().describe('Fretboard Lab preset for the chord tones or scale that section lives on; vocabulary only'),
      }),
    )
    .describe('3–8 sections, in order'),
  tips: z.array(z.string()).describe('2–5 tips specific to this player/performance (e.g. a left-handed upside-down player: copy the sound, never the hands; which speed to loop at)'),
  doneWhen: z.array(z.string()).describe('2–3 checks you can hear: "play the verse along with the video at 0.75×"'),
})
export type EarGuide = z.infer<typeof EarGuideSchema>

export const EarRequestSchema = z.object({
  title: z.string().min(1).max(200),
  artist: z.string().max(200),
  /** a line from the player about the performance (where it came from, what they love about it) */
  about: z.string().max(400).nullable().optional(),
  /** optional player context: genres, level words, what they want from it */
  context: z.string().max(600).nullable().optional(),
})
export type EarRequest = z.infer<typeof EarRequestSchema>

export const ModuleRequestSchema = z.object({
  request: z.string().min(2).max(300).describe('what the player wants to work on, in their words'),
  result: z.record(z.string(), z.unknown()).describe('the player\'s results (profile, vision, skills, gaps, taste)'),
  existing: z.array(z.string()).describe('titles of modules already in their plan'),
})
export type ModuleRequest = z.infer<typeof ModuleRequestSchema>

/* ---------------- a plan draft (Dec 15 plans) ---------------- */

export const PLAN_ITEM_KINDS = ['concept', 'lesson', 'song', 'lick', 'lab', 'listen', 'routine', 'note'] as const
const DraftSongSchema = z.object({ title: z.string(), artist: z.string(), how: z.enum(['transcription', 'ear']).nullable().describe('"transcription" when a full tabs/notation-on-screen video almost certainly exists; "ear" otherwise') })
export const PlanDraftPartSchema = z.object({
  title: z.string().describe('what to do, named for the music, 2–8 words'),
  sub: z.string().nullable().describe('one sentence: exactly what to do today'),
  minutes: z.number().int().min(1).max(120),
  lab: z.string().nullable().describe('Fretboard Lab preset query from the allowed vocabulary, when the part is a Lab drill'),
  lesson: z.string().nullable().describe('a LIBRARY lesson id, when the part works a transcription from the library'),
  song: DraftSongSchema.nullable().describe('a real recording to work on, when the part is a song'),
  vamp: z.string().nullable().describe('chords to loop while doing it, one bar per "|", 2–8 bars, real symbols; null when not played over chords'),
  vampBpm: z.number().int().nullable().describe('starting tempo for the vamp, 40–200'),
})
export const PlanDraftItemSchema = z.object({
  kind: z.enum(PLAN_ITEM_KINDS),
  title: z.string().describe('2–8 words, named for the music or the idea'),
  sub: z.string().nullable().describe('one line: what it is or what to do with it'),
  minutes: z.number().int().nullable().describe('a suggested length for one sitting, or null'),
  concept: z.string().nullable().describe('kind concept: the concept in 1–4 words (the app makes a page for it)'),
  lab: z.string().nullable().describe('kind lab: the preset query, from the allowed vocabulary only'),
  lesson: z.string().nullable().describe('kind lesson: a LIBRARY lesson id, exactly as listed; never invent one'),
  gig: z.string().nullable().describe('kind song: a GIG song id when the song is in the gig list'),
  song: DraftSongSchema.nullable().describe('kind song: a real recording with the artist whose version you mean'),
  vamp: z.string().nullable(),
  vampBpm: z.number().int().nullable(),
  parts: z.array(PlanDraftPartSchema).nullable().describe('kind routine: 3 to 6 parts whose minutes add up to about the session length'),
})
export const PlanDraftSchema = z.object({
  title: z.string().describe('the plan, 2–6 words, named for the music or the outcome'),
  goal: z.string().describe('one line in the player\'s terms: what they can do when it is done'),
  group: z.enum(['theory', 'harmony', 'rhythm', 'melody', 'solos', 'technique', 'fretboard', 'ear', 'repertoire', 'players']).nullable().describe('where the plan sits on the concept map'),
  weeks: z.array(
    z.object({
      title: z.string().describe('the module, 2–8 words'),
      why: z.string().describe('one or two sentences: what this module is for, in the player\'s terms'),
      concept: z.string().describe('the ONE concept this module is, plainly, 1–4 words ("passing diminished chords"); the app writes its page'),
      items: z.array(PlanDraftItemSchema).describe('2 to 6 of the module\'s OWN items on top of its concept page: one routine for one sitting, a library lesson or case-study song to learn fully if one stands out, one listen pick, one "done when" note. No concept item and no lab item (the page covers what it is, the shapes, the use cases, the recordings and a backing form)'),
    }),
  ),
})
export type PlanDraft = z.infer<typeof PlanDraftSchema>
export type PlanDraftItem = z.infer<typeof PlanDraftItemSchema>
export const PlanDraftRequestSchema = z.object({
  goal: z.string().min(1).max(400),
  /** how many modules the player asked for; null lets the coach choose (1–4). The field keeps its old name. */
  weeks: z.number().int().min(1).max(8).nullable(),
  /** a note for a second pass ("less Lab, more songs") */
  note: z.string().max(600).nullable(),
  sessionMinutes: z.number().int().min(5).max(240),
  /** the player's profile from the AI assessment, if any */
  result: z.unknown().nullable(),
  library: z.array(z.object({ id: z.string(), title: z.string(), artist: z.string(), concepts: z.array(z.string()) })).max(60),
  gigSongs: z.array(z.object({ id: z.string(), title: z.string(), artist: z.string() })).max(80),
  /** titles already in the player's plans, so the draft adds rather than repeats */
  existing: z.array(z.string()).max(60),
  /** fill one module only (the module editor's "ask the coach"): exactly one, for this title and why */
  fill: z.object({ title: z.string(), why: z.string() }).nullable(),
})
export type PlanDraftRequest = z.infer<typeof PlanDraftRequestSchema>

/* ---------------- a concept page: one concept, six layers, the same for every player (Dec 18) ---------------- */

/** The layers the coach writes. Licks (layer 3) wait for the tab renderer; the page still shows the slot. */
export const CONCEPT_LAYERS = ['head', 'shapes', 'uses', 'cases', 'backing'] as const
export type ConceptLayer = (typeof CONCEPT_LAYERS)[number]
export const ConceptGroupSchema = z.enum(['theory', 'harmony', 'rhythm', 'melody', 'solos', 'technique', 'fretboard', 'ear', 'repertoire', 'players'])

export const ConceptHeadSchema = z.object({
  line: z.string().describe('ONE sentence: what it is'),
  bullets: z.array(z.string()).describe('3–6 one-line bullets: how it is built, how it functions, where it is most heard, what players get wrong'),
})
export const ConceptShapeSchema = z.object({
  label: z.string().describe('the specific thing: "G♯°7 arpeggio, 4th position"'),
  lab: z.string().nullable().describe('Fretboard Lab preset from the vocabulary only'),
  note: z.string().nullable().describe('one line: what to notice'),
})
export const ConceptUseSchema = z.object({
  title: z.string().describe('the move, named: "♯iv° between IV and I"'),
  genre: z.string().nullable().describe('the genre this is iconic in; null when general'),
  progression: z.string().describe('chord symbols, one bar per "|", 2–8 bars, e.g. "F | F#dim7 | C/G | A7"'),
  bpm: z.number().int().nullable().describe('starting tempo 40–200'),
  what: z.string().describe('one line: what happens and what to listen for'),
  lab: z.string().nullable().describe('optional Lab preset for the voicings'),
})
export const ConceptCaseSchema = z.object({
  title: z.string(),
  artist: z.string().describe('the version you mean'),
  where: z.string().describe('bar, section or timestamp: where the idea happens'),
  what: z.string().describe('one line: what the player does there'),
  how: z.enum(['transcription', 'ear']).nullable().describe('"transcription" only when a full tabs-or-notation-on-screen video almost certainly exists; else "ear"'),
  genre: z.string().nullable(),
})
export const ConceptBackingSchema = z.object({
  form: z.string().describe('"12-bar blues in G", "ii–V–I in C", "the turnaround"'),
  progression: z.string().describe('the full form as chord symbols, one bar per "|"'),
  bpm: z.number().int().nullable(),
  task: z.string().describe('one line: what to do over it'),
})
/** What the coach returns: only the layers asked for are non-null. */
export const ConceptWriteSchema = z.object({
  title: z.string().describe('the concept, plainly, 1–5 words'),
  group: ConceptGroupSchema,
  head: ConceptHeadSchema.nullable(),
  shapes: z.array(ConceptShapeSchema).nullable(),
  uses: z.array(ConceptUseSchema).nullable(),
  cases: z.array(ConceptCaseSchema).nullable(),
  backing: z.array(ConceptBackingSchema).nullable(),
})
export type ConceptWrite = z.infer<typeof ConceptWriteSchema>
export type ConceptHead = z.infer<typeof ConceptHeadSchema>
export type ConceptShape = z.infer<typeof ConceptShapeSchema>
export type ConceptUse = z.infer<typeof ConceptUseSchema>
export type ConceptCase = z.infer<typeof ConceptCaseSchema>
export type ConceptBacking = z.infer<typeof ConceptBackingSchema>

export const ConceptRequestSchema = z.object({
  slug: z.string().min(1).max(80),
  title: z.string().min(1).max(120),
  /** which layers to (re)write; the rest come back null */
  layers: z.array(z.enum(CONCEPT_LAYERS)).min(1),
  /** the player's genres, in order, to lead the use cases and case studies with */
  genres: z.array(z.string().max(40)).max(6),
  /** a note for a rewrite ("more blues, fewer jazz standards") */
  note: z.string().max(400).nullable(),
  /** the page as it stands, so a rewrite keeps the rest consistent and does not repeat it */
  existing: z.unknown().nullable(),
  library: z.array(z.object({ id: z.string(), title: z.string(), artist: z.string(), concepts: z.array(z.string()) })).max(60),
})
export type ConceptRequest = z.infer<typeof ConceptRequestSchema>
