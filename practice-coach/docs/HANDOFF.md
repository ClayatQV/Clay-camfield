# Handoff: where Practice Coach stands

Written 2026-12-03 at the end of the Gig second pass, refreshed 2026-12-08 after the listener
shipped, 2026-12-14 after the cross-check and the video/scroll/gig-sheet pass, 2026-12-15 after
the quiet-down pass (chime, one Practice tab, counted time), and again 2026-12-15 (late) after
phase 1 of the plan editor shipped, and 2026-12-15 (night) after Clay's first live try of it (the
draft failure fixed, the unit renamed "module"), 2026-12-18 after the Lab key row, the held
loop chords and the key swap, and 2026-12-18 (late) after the concept page became the module, so a fresh session can pick up without the old conversation. Facts here were true at that date; the git log is the
source of truth after.

## One-paragraph state
Practice Coach is a Vite + React + TypeScript PWA (hash routing, hand-rolled service worker,
localStorage store) with an AI coach behind Vercel functions. Everything Clay asked for through his
Dec 2 Plaud notes is built, deployed and verified live, including the Gig tab's second pass
("Planning Center merged with Ultimate Guitar"). Dec 8: **the app listens to the record and writes
the chart itself**, in the browser, free (BTC chord model in ONNX + essentia.js beats; see DECISIONS
"The app listens to the record"). Dec 14: **the cross-check** (Claude with server-side web search
reconciles published charts and other versions with the heard bars, names sections from the lyrics,
flags doubtful bars on the sheet), the YouTube bar off the tabs with the app's own transport and an
in-app "Big" mode, no nested scroll boxes anywhere, and the gig sheet's leftovers (drag-reorder,
chords per lyric line, setlist timing, print the whole set, fan-channel title fix). Clay's brief, in
force: charts must be very accurate, built from the recording and cross-checked; then the chart UI
needs a pass with his feedback. Dec 15, from his product-planning recording and his answers: **the
chime only at a live crossing and off by default, no "Unfinished session" card (old drafts settle
themselves), one Practice tab with Today / Library / Plan faces and a six-item nav, the Library
without status filters, and practice time that counts itself on learning pages with a five-minute
idle cutoff** (the day's total on the Practice page, editable; it feeds the streak, Progress and the
coach). Dec 15, late: **phase 1 of the plan editor** (DECISIONS "plans you own"): a plan is modules (the
code still says weeks) of items you own, every line tap-to-edit; Start a plan from a typed goal (the coach drafts it through
the new `plan-draft` route), the concept map (ten groups, ~105 seeds, anything typed gets a page), five
hand-written suggested starts, or the assessment; modules have no dates; one plan runs, the rest wait;
sessions run on a routine item's own parts at any length; Today has a "practice anything" box and
the module's items with counted minutes; the old block plan migrated to a paused plan. The same day
Clay asked whether the content needs rewiring under the hood; the answer and the phase-2 proposal
(a stored, researched, checked concept library with case-study songs) are in
`docs/plans/under-the-hood.md`, with interview questions for him. Dec 15, night: Clay tried phase 1 on his phone and recorded it
(`docs/open-questions.md`, "app testing"): the first live draft failed on a cut-off answer
(DECISIONS "the first live draft"), fixed by streaming, a 32k budget and reading the answer
ourselves (`readStructured()`); every word the player reads now says **module** (progress bar on
the Plan face); the item menu has "Change what it opens"; his checklist (Lab in 12 keys, sustained
loop chords, the concept page order he dictated, library search and a Repertoire section, the
Practice tab walkthrough) is in open-questions. Tests: 20 files, 129 tests, all passing. `tsc -b`
clean. Dec 18, from his checklist: **twelve key chips above every Lab frame** (`LabKeys`, re-keys
the Lab through its hash with no reload) and **the vamp loop holds its chords** for the bar
(DECISIONS, Dec 18; the label under "Loop it" says "held chords"). Both verified live on Dec 18: a tap
on F♯ re-keyed the Lab from E on the deployed exercise page. Dec 18, later: **the Anthropic key is expiring** (Console emails to Clay); `health` now checks the key for
real and reports `key: ok | invalid | unreachable` (DECISIONS, "checks the key for real"), Settings says
when it is dead. Clay put a new key into Vercel on Dec 18; this session pushed a commit to force the
redeploy that makes an env-var change take effect, and `health` now also reports `build` (the short
commit Vercel deployed) so a redeploy can be seen landing from outside. Still Clay's: delete the old
key in the Console once `key: "ok"` is confirmed on the new build.
Dec 18, evening: **this session can now call the deployed AI routes** (DECISIONS, "the session
tests the live site"): the passcode is a network secret on the Clay-camfield cloud environment, the
proxy injects it as `Authorization: Bearer` into requests to the live host, and `checkPasscode`
accepts that header beside `x-passcode`. Verified: `POST /api/auth` with no header of our own
returned ok on build 2948c6f. Clay's Dec 18 MVP recording (Plaud "Guitar Coach MVP Scope") is the
brief for what comes next: content generation (Lab, lessons, transcriptions, accountability) dialed
in for him first, assessment maybe later. His second recording dictated the structure of every
module (six layers, same for every player, every layer skippable): `docs/plans/mvp-module.md`.
Dec 18, night: **step 1 built and live** (DECISIONS, "written in six layers"): the concept page
writes itself on first open through the new `concept` route and stores five layers (what it is,
shapes in the Lab, comping use cases that loop, case-study recordings that open the tabs, the
video or the ear page, a backing form); any layer rewrites alone with a note; Skip folds a layer
and is remembered. Verified: unit tests, the `concept-smoke` browser run (stubbed route), the live
route for "diminished" (43 s, content on the mark: ♯iv° between IV and I, the gospel walk-up, the
rootless V7♭9, Django's E7 bars) and a live phone-browser walk on a fresh slug.
Dec 18, late: **a module is one concept page** (DECISIONS, "a module is one concept page"; Clay:
"Yes, merge them"): `Week.concept` names the page, old plans and starters derive it from their
concept item, the coach writes one concept per module and only the player's own items on top
(routine, song, listen, done-when), a `ModuleConcept` card with six layer chips sits on Today, the
Plan face, the editor and the draft, and the page shows "Your module" when it is the current
module. Verified: 146 unit tests, `tsc -b`, both smokes with no page errors, the live `plan-draft`
route on build 88ee4cc (3 modules, each with a concept, 24 s).
**The live cross-check has still not been run from here; the held loop has not been heard from
here.**

**v0.2 began Dec 18, late** with Clay's brief (`docs/AUDIT-v0.2.md` has the audit, the keep /
replace lists and the nine places the brief and the code disagreed, with the path taken). The
rule: no musical fact on screen unless code computed it or a creator said it; content is data
generated offline and checked by code; no AI call when a lesson opens; prove it on Diminished.
Milestone 1 is done: `src/theory/` (notes, chords, scales, degrees, transposition, fretboard,
diminished) with 23 tests, including the brief's required cases. Milestone 2 is done: content
types in `src/content/types.ts`, the gate in `src/theory/licks.ts`, the `generate-licks` route,
`npm run generate:licks -- diminished`, and `src/content/generated/diminished.json` with 3 demos
and 10 licks (13/13 passed first time, all seven styles), re-validated by a test. Milestone 3 is
done and live: `/#/concept/diminished` renders the six steps from that JSON and the engine (SVG tab
with playback and computed degrees, Lab presets in all 12 keys, Satin Doll's A section with the °7
map and the vamp loop, per-step progress), no AI call on open; the live `/api/concept` writer is
gone and any other slug shows the Lab shapes only. Milestone 4 is built and deployed but has not
run: the `find-moments` route (Data API scan, coach tagging from creator text, quote check), the
script, the channel seed, the `moments-diminished.json` placeholder and step 4's player are all
in; the first run stopped because `YOUTUBE_API_KEY` is not set in Vercel. Next: Clay adds the key,
a redeploy, `npm run find:moments -- diminished`, commit the JSON; then milestones 5 and 6.

## Deployed
- https://ai-guitar-coach-pi.vercel.app/ (Vercel project `ai-guitar-coach`, root `practice-coach`).
- Branch `claude/sweet-dirac-6w60co` and `main` are identical at the time of writing.
- Env vars in Vercel: `ANTHROPIC_API_KEY`, `APP_PASSCODE`, `YOUTUBE_API_KEY` (Clay added it Dec 19; `POST /api/health` must report `youtube: true` before the moment finder can run).

## Map of the code (practice-coach/)
- `api/[name].ts` — the one Vercel function. `ROUTES` maps the last path segment to a handler:
  `health auth interview results modules module songs ear video-search review recheck chart
  crosscheck playlist lyrics songsearch plan-draft`. `maxDuration = 300`. `vite.config.ts` mounts the same file in dev.
- `api/_lib/` — `claude.ts` (Anthropic SDK, `claude-opus-5-5`, structured output via Zod, read by `readStructured()` with the stop reason first: `ask()`
  for plain calls, `askWeb()` for the cross-check with server-side web search + fetch, streaming,
  pause_turn resume, a 270 s budget), `handlers.ts` (all AI routes; `crosscheck()` falls back to a
  from-memory check if the web tools are refused), `prompts.ts` (METHOD, module rules, the shared
  chart notation spec, the cross-check prompt and `heardSummary`, review and recheck prompts), `schemas.ts`, `transcriptions.ts` (Clay's 3 baseline videos),
  `video-search.ts` (YouTube Data API or results-page parse, "tabs on screen" scoring),
  `playlist.ts` (Spotify embed / Apple JSON-LD / YouTube page+RSS / Deezer), `lyrics.ts`
  (LRCLIB lyrics, Deezer song search). Tests beside them (`*.test.ts`), fixtures in `__fixtures__/`.
- `src/store/store.ts` — one localStorage key `practice-coach`, `normalize()` on load. Slices:
  settings (incl. `chime`), sessions (with `routineId`/`routine`), draft (today's clocks, with
  `routineId`), **plans / activePlanId / planDraft** (the Dec 15 plans; `plan`/`previousPlan` are
  the old model, kept only for the one-time migration), lessons, ai (passcode, interview, result),
  songs, ear, coach (memory, reviews, tempoTargets, rechecks), events (activity log), gig (songs,
  setlists), timeLog (counted practice seconds per day and page, plus the player's correction).
- `src/plan/` — `plans.ts` (the model: Plan → Week → Item → Part, refs ⇄ pages, `itemKeys` /
  `itemMinutes` for counted time, `scaleRoutine`, `fundamentalsRoutine`), `edit.ts` (every edit:
  start/pause/resume, weeks, items, parts, `itemFromKey`), `migrate.ts` (old blocks/modules → weeks),
  `fromDraft.ts` (the coach's draft → a plan; `draftRequest`), plus the old `model.ts`,
  `generate.ts`, `fromModules.ts` that still build the assessment's curriculum before it is migrated.
- `src/content/conceptMap.ts` (groups and ~105 seeds with Lab presets; a test checks every preset),
  `src/content/starts.ts` (the five suggested starts), `src/lib/anything.ts` (the practice-anything
  matcher).
- `src/assessment/` — the current fixed-script assessment engine (`engine.ts`, `skills.ts`,
  `genres.ts`, `scoring.ts`, `personas.ts`). The AI interviewer (`src/ai/`) sits on top of it.
- `src/ai/` — `client.ts` (every API call, one retry), `actions.ts`, `review.ts` (weekly coach:
  `buildReviewRequest`, `runReview`, `acceptProposal`, `vetoProposal`).
- `src/lib/` — `router.ts`, `sw.ts`, `events.ts` (activity log + `summarizeEvents`), `time.ts`
  (which pages count as practice, the five-minute idle accounting, a day's minutes, labels; pure,
  tested), `activeTime.ts` (the listener: touches, visibility, `setEngaged` for video/clock/Lab),
  `settle.ts` (an old running draft logs or drops itself), `useChime.ts` (chime only on a crossing),
  `hooks.ts` (`useStats`: practiced days = sessions or 10+ counted minutes, minutes per day),
  `nashville.ts` (Nashville-number chart notation: tokens, bars, transposition, lyric chords,
  `spreadBars` for chords over lyric lines), `labTimer.ts` (`useLabTimer`, `useLabHeight`: the Lab
  posts its height and the embed takes it), `streaks.ts`, `lab.ts`.
- `src/audio/` — the listener. `cqt.ts` (log constant-Q spectrogram matching librosa), `chordModel.ts`
  (onnxruntime-web runner, label → segments), `bars.ts` (key, downbeats, bars, sections, tempo check;
  pure, tested), `worker.ts` (runs it all off-thread, essentia.js beats), `analyze.ts` (decode,
  resample, drive the worker), `capture.ts` (tab-audio share, file), `btcMeta.ts` (model constants).
  The model lives at `public/models/btc_large_voca.onnx`; the UI is `src/components/ListenCard.tsx`.
- `src/gig/` — `actions.ts` (setlist/song CRUD, imports, `moveItem`, `setlistTiming`, `applyChart`,
  `applyHeardChart`, `applyCrossCheck`, `fetchLyricsInto`), `crosscheck.ts` (`mergeCrossCheck`: the
  checked bars under the lyric sections they name, nothing typed is lost; `doubtMap` for the sheet),
  `sheetText.ts` (song ⇄ editable text), `lyricsAuto.ts` (structure fetched lyrics into sections).
- `src/screens/` — `Home`, `Today` + `practice/` (`RoutinePage`, `ExercisePage`, `useRoutine`),
  `Plan` (dispatcher) + `plan/` (`PlanFace`, `StartPlan`, `WeekEditor`, `AddSheet`, `DraftScreen`,
  `ItemRows`), `ConceptPage`, `Progress`,
  `Assessment`/`AssessmentResults`, `Lessons`, `Settings`, `gig/` (`Gig`, `GigSetlist` with
  drag-reorder and timing, `GigSong` with the cross-check review, `GigPerform`, `GigPrintSet`).
- `src/components/` — `Shell` (six-tab nav, `pageTitle`), `PracticeTabs` (Today / Library / Plan),
  `ChordSheet` (the chart; `BarsRow` flags doubtful bars), `LyricSheet`,
  `CrossCheckNotes` (summary, sources, doubts), `VideoFinder`, `VideoWorkbench` (player, marks,
  loop, Big mode), `VideoTransport` (the app's own scrub bar, play, ±5 s, speed; `useBigMode`),
  `PlaylistImport`, `VampPlayer`, `CoachReview`, `RecheckCard`, `InlineLab`.
- `public/fretboard-lab.html` — the embedded Fretboard Lab (posts `bpm` and its `size` to the parent;
  YouTube players run with `controls: 0`, see `useYouTube.ts`).
- `src/content/gigSeed.ts` — the "2 Shades of Soul" example set (33 titles, artists, keys, cuts; no charts, no lyrics).

## What each tab does today
- **Home:** greeting, the vision, the running plan's week, streak, this week's Lab drills, song of
  the day (from the plan's songs), listening (this week's listen items, else taste).
- **Practice** (one tab, three faces): **Today** shows the day's counted time (editable), the
  "practice anything" box (library, gig songs, concepts, or a new concept page), this week's items
  with today's minutes and ticks, "Also today" (pages opened that are not in the week, one tap to
  add), and the assessment card; a routine item opens the routine page (parts, timers, tempo, Lab
  embed, vamp player, in-app song video, the finish card) at any length; **Library** lists lessons
  with a checked video plus the songs waiting on one; **Plan** shows the running plan (title and
  goal tap-to-edit, this week's items with the minutes counted since the week began, Done with this
  week, every week with its menu, the nudge, pause/switch/delete, paused plans), or Start a plan
  (typed goal → coach draft, the concept map, suggested starts, from the assessment, resume). The
  week editor edits every field of every item and part and adds from Library · Gig songs · Lab ·
  Concepts · Listen · Note · Routine; "Ask the coach to fill it" writes a week.
- **Coach:** weekly review from the activity log and session log; proposals (tempo, extend,
  advance, swap warm-up, emphasis, session length, note) with accept/veto; end-of-module
  rechecks (2 questions with proof).
- **Gig:** setlists (paste, playlist link, quick-add with Deezer suggestions, cut/learned, drag or
  arrow reorder, running time, print one or the whole set, perform), song page with chart + lyrics
  beside a Play/Edit/More panel, Nashville or chord names in any key, chords spread over lyric lines
  until placed, the listener ("chart from the recording"), the cross-check against published charts
  with doubtful bars flagged "?", coach-drafted charts from memory (labelled), auto-fetched condensed
  lyrics, perform (music-stand) mode.

## How to verify a change
```bash
cd practice-coach && npm test && npm run typecheck
npm run build && npx vite preview --port 4173 &   # then scripts in scripts/smoke/ (see its README)
```
Live API spot check (passcode from Vercel, never written down):
```bash
curl -s -X POST https://ai-guitar-coach-pi.vercel.app/api/health
curl -s -X POST https://ai-guitar-coach-pi.vercel.app/api/playlist -H 'content-type: application/json' \
  -H "x-passcode: $PASS" --data '{"url":"https://www.youtube.com/playlist?list=PL-Ib9oOPR7OGzYatyE6xqtT8zMysTi0gZ"}'
```
A Vercel deploy from a push to `main` takes about a minute.

## Next up
0. **Run the moment finder** once `YOUTUBE_API_KEY` (YouTube Data API v3, read-only) is set in
   Vercel and `POST /api/health` says `youtube: true`:
   `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt npm run find:moments -- diminished`
   (or `PASS=… npm run find:moments -- diminished` on Clay's machine). It fills channel ids into
   `src/content/channels.json`, writes `src/content/generated/moments-diminished.json` and logs
   per-channel counts; aim 5–10 moments. Read the moments it kept (channel, chapter, quote), open
   two on the live page, then commit the JSON. If fewer than 5: `PER_CHANNEL=400`, or more trusted
   channels from Clay. Do not read YouTube pages instead of the API (DECISIONS, milestone 4).
0b. **Milestone 5** (`docs/AUDIT-v0.2.md` §5): practice categories (Warmup, Scales, Chords,
   Arpeggios, Triads, Technique, Concept, Transcription, Improv, Rhythm/Comping, Repertoire,
   Theory); automatic time by category while a step, lick, moment or Lab drill is open and active
   (the 5-minute idle rule exists in `lib/activeTime.ts`); one-tap "log practice done off the app"
   (category + minutes); Progress shows minutes per category for the week and all time beside the
   streak and heatmap; session length any total from 10 min, split proportionally across the
   chosen steps. Then **milestone 6**: remove the AI-written facts on Home/Today/Plan, hide the
   assessment from the main flow (keep data), Approve/Review/Reject off Lessons, tab-switch
   chimes and filler copy out, name the "Your correction" row and give it a one-tap clear, a
   remove control for history items (the Blackbird one), 375 px pass, deploy.
   To regenerate licks: `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt npm run generate:licks -- diminished`.
   `docs/plans/mvp-module.md` is superseded where the audit says so.
1. **Confirm the key swap.** The new key is in Vercel (Dec 18). `POST /api/health` must say
   `key: "ok"` with `build` equal to the latest commit on `main`; if it says `invalid`, the variable
   is wrong; if `build` is stale, the redeploy has not landed. Then Clay deletes the old key.
2. **Hear from Clay on the retried draft.** His first live draft failed before the fix (DECISIONS,
   Dec 15 late); the fix is unit-tested, not run live. If it fails again, the error now names the
   cause; look at Vercel's function log for `ask() failed:`.
3. **Clay's app-testing checklist** (`docs/open-questions.md`, "app testing", for him to edit
   first). Done Dec 18: the Lab in all 12 keys, the held loop chords (he has to listen and say).
   Left: library search + a Repertoire section + recommend a song in a genre, the suggested starts
   saying in each item's line where the idea is, and his Practice tab walkthrough when he records
   it.
4. **Clay's wording list** ("AI slop wording… I'll tell you exactly what's good and what's not"):
   apply it screen by screen when it arrives; only the Lessons header was changed so far.
5. **Phase 2: the concept library under the hood** (`docs/plans/under-the-hood.md`): four of the six
   interview questions are answered there ("Clay's answers"), with the page order he dictated
   (intro → theory → shapes → about ten licks as tabs → songs); 5 and 6 are on a Plaud he said is
   coming. Then build the stored concept page (research pass with web sources, check pass,
   case-study songs with where-it-happens and a transcription search, a licks section), make
   `plan-draft` read stored pages before writing, and give the module/songs/results prompts the same
   prose rules as `plan-draft`. Then the rest of `docs/plans/plan-editor.md` phase 2: rechecks on
   "Done with this module", a suggested routine of the day, the review proposing items. The unit is
   "module" in every player-facing word now; the model's field stays `weeks`.
6. **Try phase 1 live with a real key**: Start a plan → type "diminished sounds" → Draft it (about a
   minute) → check the draft's songs are case studies with a bar or timestamp, the Lab presets open,
   the routine scales; "Ask the coach to fill it" on an empty module. Tune `planDraftSystem` from
   the first few real drafts.
7. **Run the cross-check live** (built Dec 14, never run with a real key): a listened-to song →
   Edit → "Cross-check against published charts" → two to three minutes → review → "Use this chart".
   Check it read pages, kept the recording's bar count, and that the doubts are the right bars. If it
   says the web tools were unavailable, web search needs enabling on the Anthropic account. Tune the
   prompt (`crosscheckSystem`) from what the first few real songs show.
8. **Chart UI pass** after interviewing Clay ("the UI section on it is just pretty bad in general").
8. A live try of tab-audio capture, Big mode, setlist drag, the counted time and the new plan
   screens on Clay's own devices (headless can't open the share dialog, a finger, or a phone lock).

## Open with Clay (ask, do not guess)
Full list in `docs/open-questions.md`. The ones most likely to come up next:
- The under-the-hood interview (`docs/plans/under-the-hood.md`): 5 and 6 are still open (how much
  the assessment shapes a plan; one key with web research or a second vendor); he said a Plaud on
  each is coming. Also: what he tapped when "suggestions are not starting up", and the Practice tab
  walkthrough he offered.
- Ten counted minutes as the bar for a practice day (the streak); whether licks come from the coach
  (played back by the app) or from transcription videos.
- What "clean up the feature case on the gig sheet" meant beyond the leftovers now built.
- Whether the cross-check should run by itself after a listen, and whether "Draft charts for N
  songs" should cross-check too (a dollar-ish and a couple of minutes a song).
- Whether to get a YouTube Data API key (steadier video and playlist reads).
- Gig: drag chords onto words, Tidal/Amazon links, private playlists.

## Big items parked, with written plans
`docs/plans/plan-editor.md` (Dec 15): the plan as weeks of items you own, started from suggested
starts, a typed goal the coach drafts, the concept map or the assessment. **Phase 1 is built** (see
DECISIONS "plans you own"); phases 2–4 (coach-written concept pages, licks with a tab renderer, the
assistant drawer) are not. Clay's three rules are in force: every point customizable, any concept
on guitar, a right turn on a dime. `docs/plans/under-the-hood.md` (Dec 15, later) answers his
"do we need to rewire what things pull from" with the phase-2 shape: a concept library written once
with researched, checked case studies, personalised on top.

`docs/plans/adaptive-assessment.md`: replace the fixed assessment script with a skill map, a
target built from the player's vision, adaptive question choice on a 6-step mastery scale, and
test players with known true levels. Clay agreed to the shape (6 levels, no rating scales, three
blocks in fixed order). Not started; the AI interviewer covers the gap for now.

## Habits that saved time
- The listener's reference check lives outside the repo: the authors' Python pipeline vs our JS gave
  identical chord frames on the same PCM. If `cqt.ts` is touched, re-verify against librosa before
  trusting the model's output (see DECISIONS for the exact settings).
- Playwright smokes seed the passcode with `ctx.addInitScript` before the app boots. A `p.goto` to a
  hash route is not a reload: after editing localStorage in a smoke, call `p.reload()`.
- `normalize()` in the store drops any song field it does not know: when a new field is added to
  `GigSong`, add it there too (the listener's `heard` was silently lost on reload until Dec 14).
- A new learning page only counts as practice once its path is in `practiceKey` (`lib/time.ts`);
  a new long-running thing (a player, a metronome) keeps the counter awake with `setEngaged`.
- Smokes that seed a draft or sessions should guard the seed (`if (!d.sessions?.length)`), because
  the init script runs on every load and the app settles old drafts on boot.
- Never `navigate()` during render: the hash change after a click is asynchronous, so a redirect
  from a re-render overrides it. Render the other screen instead (PlanFace renders StartPlan).
- A new `AppData` field needs three touches: the type, `defaultData()`, and `normalize()`; the
  store drops anything `normalize` does not know. Plan ids must be unique across plans (part ids
  are time-log keys), so copies go through `clonePlan` / `extendWeek`, never a spread.
- Node's `fetch` ignores the sandbox proxy; the live scripts shell out to `curl`.
- When Vercel "silently" stops serving a new route, count the functions: the Hobby limit is 12.
- Clay's handwritten "Charts v3" PDF was a reference for his workflow, not for the look, and on Dec 3
  he had its charts removed from the example set. His `5"` mark means a 5 11 chord (`511`).
- With structured outputs, never let the SDK parse the answer (`parse()` / `parsed_output`): it
  throws on a cut-off answer before the stop reason can be read, and the player sees a parse error
  for a budget problem. `readStructured()` in `claude.ts` is the one reader; thinking counts against
  `max_tokens`, so budgets are generous.
