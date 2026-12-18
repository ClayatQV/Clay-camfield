# Audit for v0.2 (Dec 18, 2026)

The brief: rebuild the content plumbing so lessons are accurate, specific and generated without
Clay importing or transcribing anything; prove it on one module, Diminished. This audit says what
exists, what stays, what goes, and where the brief and the code disagree.

## What exists (v0.1, as of commit b9c48c4)

**Shell.** Vite + React 19 + TypeScript PWA, hash routes (`src/lib/router.ts`), one localStorage
store (`src/store/store.ts`, `normalize()` trusts nothing), one Vercel function (`api/[name].ts`,
`ROUTES` map; Hobby plan allows 12 functions so every route lives in that one file). Vitest, 146
tests; `tsc -b`; Playwright smokes in `scripts/smoke/`.

**Practice.** One Practice tab with Today / Library / Plan faces. A plan is a list of modules
(code field `weeks`); since Dec 18 a module *is* one concept page (`Week.concept`) with the
player's own items on top (routine, song, listen, done-when). Routines have parts with a timer,
Lab drill and vamp. Time logs itself while a page is open, with a five-minute idle cutoff
(`src/lib/activeTime.ts`, `src/lib/time.ts`), keyed by what is open (`lesson:`, `concept:`,
`lab`, `item:`…). A manual "Your correction" adjusts a day's total.

**Concept page** (`src/screens/ConceptPage.tsx`, Dec 18 night). Six layers: what it is, shapes in
the Lab, comping use cases that loop, licks (placeholder), case-study recordings, a backing form.
Written **live by the coach on first open** through `/api/concept` (~45 s) and stored per slug in
`data.concepts`. Facts in it come from the model's memory: this is the part the brief rejects.

**Lab.** Fretboard Lab is a static page under `public/lab/` driven by URL presets
(`src/lib/lab.ts` `LabPreset`, `labPath`), with modes chords / arpeggios / scales / technique, a
vocabulary the server checks (`api/_lib/lab-vocab.ts`), an inline frame with a twelve-key row
(`InlineLab`, `LabKeys`). Scale ids there (`hwdim`, `whdim`, `melmin`…) are the ids the new
theory engine uses, so "Open in Lab" is a direct mapping.

**Video.** `VideoWorkbench` + `useYouTube`/`useLoop`: the IFrame player with A–B loop, speed,
marked sections ("moments" on a lesson), a ladder of passes, in-app search through
`/api/video-search` (YouTube Data API when `YOUTUBE_API_KEY` is set, a page read otherwise).
Lessons (`src/content/lessons.ts`) are hand-curated transcription videos with bar maps; the
lesson page still has Approve / Reject buttons from the curation days.

**Audio.** The browser listens to a recording and writes a chord chart (`src/audio/`, a chord
model in `public/models/`), cross-checked against published charts and other versions.

**Other.** Streaks, freeze and heatmap (`src/lib/streaks.ts`, Progress); export / import backup
(Settings, `importBackup`); the gig sheet; the AI assessment (out of the main menu since Dec 15;
its data and screens remain); weekly coach review with accept/veto proposals; the plan draft
route (`/api/plan-draft`, writes modules from a typed goal).

## Keep

- The YouTube IFrame player with A–B loop, speed and marked moments. The "On the record" step
  embeds creator videos through it, at a timestamp, with the loop and 0.5×.
- Fretboard Lab and its URL presets; the inline frame and key row.
- Streaks, freeze, heatmap; export / import.
- The store, router, one-function API, the test and smoke setup.
- Module = concept, the module editor, "a right turn on a dime", counted time with the idle
  cutoff. These are the plumbing the new content sits in.
- The audio listener and cross-check (not touched in v0.2; it is for songs, not concepts).

## Replace

- **The live-written concept page.** `/api/concept` and the auto-write on open go. Content becomes
  data: `src/content/generated/<concept>.json`, generated offline by scripts, checked by code,
  committed. No AI call happens when a lesson opens. The `concepts` store slice stays only for
  what is the player's (folded steps, hidden moments).
- **"On the record" from the model's memory** → the moment finder (trusted creators' chapters,
  their own words, embedded with loop and 0.5×).
- **Licks placeholder** → generated, validated licks with tab, playback and computed degree
  analysis.
- **Hand-written claims in the starters** ("every dominant in the bridge takes the ♭9", "the ♭9
  on every V"): they came from me, not the AI, and are still unverified. Module text comes from
  module data only.
- **Lesson page Approve / Reject**, the chime, filler copy.

## Where the brief and the code disagree, and the path taken

1. **"Any concept he can name" (Dec 15) vs "no AI calls when a lesson opens" and "every fact traces
   to the engine" (v0.2).** Both cannot hold for a concept nobody has generated. Path: two tiers.
   A generated concept is a full lesson. Any other slug shows only what the engine computes
   (shapes, "Open in Lab") and one line saying the lesson is not written yet. The live route is
   removed rather than kept as an "unchecked" tier, because the simpler path is one source of
   truth.
2. **"Keys live only in Vercel" vs offline scripts that need the Anthropic and YouTube keys.**
   Path: the generators are passcode-protected routes in the one Vercel function (`generate-licks`,
   `find-moments`); the npm scripts call the deployed route, re-run the validators locally, and
   write the JSON into the repo. Validators live in `src/theory` and are shared by both sides.
   The `ROUTES` map has room (18 routes in one function; the limit is on functions, not routes).
3. **Progress bar across steps vs across modules.** The plan keeps its bar across modules; the
   module page gets its own across steps 0–5. No weeks, no dates, either way.
4. **Tab renderer.** alphaTab's licence (MPL-2.0) fits, but it is a large library with a soundfont
   for two-bar licks. Path: a small SVG tab and playback through the synth the vamp player already
   uses. alphaTab later only if notation is wanted.
5. **The plan draft writes prose onto Plan and Today** ("why" lines, item subs). With one checked
   module in v0.2 the route is left as is; pointing it at checked modules is a later step.
6. **"Fix the plan-draft unterminated-string error."** Already fixed Dec 15 (`readStructured`
   reads the model's JSON itself); the route has run clean twice today. Nothing to do.
7. **"Your correction · 60 min" session.** Not a logged session: it is the manual adjust on Today.
   Path: name it plainly, show one tap to clear it.
8. **"Blackbird (Rick Beato interview)" history item.** It lives in Clay's local data, not the
   repo. Path: a remove control on history and the interview filter video search already has.
9. **Chord spellings.** The engine spells by letter (B°7 = B D F A♭; F°7 strictly F A♭ C♭ E♭♭).
   Display respells double accidentals and C♭/F♭/B♯/E♯ (F°7 shows F A♭ B D) because that is how
   guitarists read it; the strict spelling stays available.

## Milestones (from the brief)

1. This audit, `src/theory/` with tests. 2. Content types, lick generator, validators, the
Diminished licks. 3. The concept page in the 0–5 shape with tab, playback, Lab links, Satin Doll.
4. Moment finder, "On the record". 5. Categories, time logging, analytics, proportional session
length. 6. Removals and fixes, 375 px check, deploy.
