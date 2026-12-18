/**
 * The lick generator (v0.2 §3), server side. The coach is handed facts the
 * theory engine computed (the °7, the half-whole scale, a fret map of those
 * notes) and asked for tab notes over a chord frame in a named style. Every
 * lick that comes back is run through `src/theory/licks.ts`; the caller (the
 * offline script) keeps what passes, asks for repairs, and commits the JSON.
 * In `explain` mode the coach writes the one-line words from the computed
 * analysis only. No player ever calls this route.
 */
import { z } from 'zod'
import { analyze, jobsOf, levelOf, signature, summarize, validate, type Check, type LickIn } from '../../src/theory/licks.js'
import { ask } from './claude.js'
import { diminishedFacts } from './lick-facts.js'

export const STYLES = ['Benson', 'Wes', 'soul', 'bebop', 'blues', 'gospel', 'melody'] as const
const FrameSchema = z.object({ id: z.string().min(1).max(20), chords: z.array(z.object({ symbol: z.string().min(1).max(12), start: z.number().min(0).max(32), beats: z.number().min(1).max(16) })).min(1).max(8) })

export const LickGenRequestSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('write'),
    concept: z.literal('diminished'),
    kind: z.enum(['demo', 'lick']),
    frames: z.array(FrameSchema).min(1).max(4),
    styles: z.array(z.enum(STYLES)).min(1).max(7),
    count: z.number().int().min(1).max(12),
    /** pitch signatures already kept, so the coach does not repeat a line */
    avoid: z.array(z.string().max(200)).max(60),
    /** the kept lines as "title (style): summary", so the coach does not repeat an idea */
    have: z.array(z.string().max(200)).max(40).default([]),
    note: z.string().max(400).nullable(),
  }),
  z.object({
    mode: z.literal('repair'),
    concept: z.literal('diminished'),
    kind: z.enum(['demo', 'lick']),
    lick: z.object({ title: z.string().max(80), styleTag: z.enum(STYLES), frame: FrameSchema, tempo: z.number(), notes: z.array(z.object({ string: z.number(), fret: z.number(), start: z.number(), duration: z.number(), bend: z.number().nullable(), tech: z.string().nullable() })) }),
    problems: z.array(z.string().max(300)).max(12),
  }),
  z.object({
    mode: z.literal('explain'),
    concept: z.literal('diminished'),
    licks: z.array(z.object({ id: z.string(), title: z.string(), styleTag: z.string(), frame: z.string(), tempo: z.number(), facts: z.array(z.string()), summary: z.string(), jobs: z.array(z.string()) })).min(1).max(14),
  }),
])
export type LickGenRequest = z.infer<typeof LickGenRequestSchema>

const NoteOut = z.object({
  string: z.number().int().min(1).max(6).describe('1 = high E … 6 = low E'),
  fret: z.number().int().min(0).max(17),
  start: z.number().min(0).max(16).describe('beat from the start of the lick, 0-based; 0.5 = an eighth'),
  duration: z.number().min(0.25).max(8),
  bend: z.number().nullable().describe('semitones bent up from the fret (0.5 or 1), else null'),
  tech: z.enum(['slide', 'hammer', 'pull', 'bend', 'ghost']).nullable(),
})
const LickOut = z.object({
  title: z.string().describe('2–5 plain words'),
  styleTag: z.enum(STYLES),
  frame: z.string().describe('the id of the frame it is written over'),
  tempo: z.number().int().min(60).max(140),
  notes: z.array(NoteOut).min(3).max(24),
})
const WriteOut = z.object({ licks: z.array(LickOut) })
const ExplainOut = z.object({
  licks: z.array(
    z.object({
      id: z.string(),
      title: z.string().describe('2–5 plain words; keep the given one unless it is wrong'),
      takeaway: z.string().describe('one sentence, at most 20 words: the rule to take from this lick, only from the facts given'),
      technique: z.string().describe('one rhythm or technique note, at most 15 words'),
    }),
  ),
})

const STYLE_RULES = `STYLE. These are lines a player would steal, not exercises. Clay's taste: soul, jazz, R&B, melody first.
- Benson: chromatic enclosures around chord tones, even eighths with a push into the downbeat, the °7 arpeggio folded into a scalar run.
- Wes: chord-tone arpeggios (the °7 as four notes in a row, in both directions), an octave jump of one note, round phrasing, a rest before the landing.
- soul / blues (the Stevie feel): a bend from the root up into the ♭9 (fret G, bend 1 to A♭), blue thirds, space, a sixteenth pickup, sing-able.
- bebop: the °7 run from the 3rd of the V7, a chromatic approach to the 3rd of the I, eighth notes landing on beat 1.
- gospel: the ♭9 as a passing tone between 1 and 9 over a sustained V7, triplet feel, landing on the 3rd of the I.
- melody: fewer notes, longer values, the ♭9 held and resolved, something a horn would play.
Each lick has ONE idea. Vary register and direction across the batch. No two licks with the same pitch sequence.`

const TAB_RULES = `TAB. string 1 = high E, 6 = low E; frets 0–15. Stay inside a 5-fret span (open strings do not count); no jump of more than 3 strings between consecutive notes. 4/4; start beats are 0-based from the lick's first beat (bar 2 starts at 4); an eighth is 0.5, a sixteenth 0.25, a triplet eighth 0.333. Notes never overlap; rests are fine. Write every note on a fret shown in the FRET MAP (that is how the checker knows it is a real position).
THE GATE (code checks every lick; a failing lick is thrown away): over the V7 every note is a G7 chord tone or in G half-whole, and at least one A♭ (the ♭9) sounds over the V7; the first note over the final chord is one of its chord tones on beat 1 or beat 3 of that bar; the last note of the lick is a chord tone of the chord under it; span ≤ 5; rhythm fits the bars.`

function framesText(frames: { id: string; chords: { symbol: string; start: number; beats: number }[] }[]) {
  return frames.map((f) => `- ${f.id}: ${f.chords.map((c) => `${c.symbol} (beats ${c.start}–${c.start + c.beats})`).join(', ')}; total ${f.chords.reduce((s, c) => Math.max(s, c.start + c.beats), 0)} beats`).join('\n')
}

export type GeneratedLick = {
  title: string
  styleTag: (typeof STYLES)[number]
  frame: { id: string; chords: { symbol: string; start: number; beats: number }[] }
  tempo: number
  notes: { string: number; fret: number; start: number; duration: number; bend: number | null; tech: string | null }[]
  validation: { ok: boolean; checks: Check[] }
  analysis: ReturnType<typeof analyze>
  summary: string
  jobs: ReturnType<typeof jobsOf>
  level: 1 | 2 | 3
  signature: string
}

function finish(l: z.infer<typeof LickOut>, frames: z.infer<typeof FrameSchema>[]): GeneratedLick | null {
  const frame = frames.find((f) => f.id === l.frame) ?? frames[0]
  const lick: LickIn = { chords: frame.chords, notes: l.notes.map((n) => ({ string: n.string, fret: n.fret, start: n.start, duration: n.duration, bend: n.bend ?? undefined })) }
  const validation = validate(lick)
  return { title: l.title.trim().slice(0, 80), styleTag: l.styleTag, frame, tempo: l.tempo, notes: l.notes, validation, analysis: analyze(lick), summary: summarize(lick), jobs: jobsOf(lick), level: levelOf(lick), signature: signature(lick) }
}

export async function generateLicks(req: LickGenRequest): Promise<{ licks: GeneratedLick[] } | { explained: z.infer<typeof ExplainOut>['licks'] }> {
  if (req.mode === 'explain') {
    const system = `You write the words on a lick card for a guitar practice app. You are given, per lick, FACTS the app computed (each note's name and degree over the chord under it, where it lands, its jobs) and nothing else. Write from those facts only: never add a note, chord, player, recording or claim that is not in the facts. Plain, short, no hype, no addressing the player. "tabs", never "taps".`
    const user = req.licks.map((l) => `LICK ${l.id} · "${l.title}" · ${l.styleTag} · frame ${l.frame} · ${l.tempo} bpm\nFACTS: ${l.facts.join('; ')}\nSUMMARY: ${l.summary}\nJOBS: ${l.jobs.join(', ')}`).join('\n\n') + '\n\nWrite title, takeaway and technique for each.'
    const out = await ask({ system, user, schema: ExplainOut, effort: 'medium', maxTokens: 6000 })
    return { explained: out.licks }
  }
  const facts = diminishedFacts()
  const system = `You write guitar licks as tab data for a practice app, in the manner of a working player teaching one idea on real changes. Everything you need to know about the concept is below and was computed by code; do not add theory of your own.\n\n${facts}\n\n${STYLE_RULES}\n\n${TAB_RULES}`
  if (req.mode === 'repair') {
    const user = `This lick failed the checker. Fix only what the problems name, keeping its idea, style and frame.\nFRAME ${req.lick.frame.id}: ${framesText([req.lick.frame])}\nLICK "${req.lick.title}" (${req.lick.styleTag}, ${req.lick.tempo} bpm):\n${JSON.stringify(req.lick.notes)}\nPROBLEMS:\n${req.problems.map((p) => `- ${p}`).join('\n')}\n\nReturn the one repaired lick.`
    const out = await ask({ system, user, schema: WriteOut, effort: 'high', maxTokens: 6000 })
    return { licks: out.licks.slice(0, 1).map((l) => finish({ ...l, frame: req.lick.frame.id }, [req.lick.frame])).filter((x): x is GeneratedLick => !!x) }
  }
  const what = req.kind === 'demo'
    ? `Write ${req.count} DEMO lines: the plainest possible statement of the rule. Mostly the B°7 arpeggio in order (up or down) over the V7, the ♭9 (A♭) clearly heard, one simple resolution to a chord tone of the final chord. Quarter and eighth notes only. These are the "watch the rule work" lines before the licks.`
    : `Write ${req.count} LICKS, one in each of these styles, in this order: ${req.styles.slice(0, req.count).join(', ')}. Each must be a different idea from the others and from the lines already kept (below): a different contour, rhythm, register or device. Vary the frame. Give each a title no kept line has.`
  const user = `${what}\nFRAMES (write over these; name the frame id per lick):\n${framesText(req.frames)}\n${req.have.length ? `ALREADY KEPT (do not repeat these ideas or titles):\n${req.have.map((h) => `- ${h}`).join('\n')}\n` : ''}${req.avoid.length ? `ALREADY HAVE these pitch sequences (MIDI numbers in order); do not repeat them: ${req.avoid.join(' / ')}\n` : ''}${req.note ? `NOTE: ${req.note}\n` : ''}\nReturn the licks.`
  const out = await ask({ system, user, schema: WriteOut, effort: 'high', maxTokens: 24_000 })
  return { licks: out.licks.map((l) => finish(l, req.frames)).filter((x): x is GeneratedLick => !!x) }
}
