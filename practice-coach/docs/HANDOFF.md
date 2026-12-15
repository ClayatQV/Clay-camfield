# Handoff: where Practice Coach stands

Written 2026-12-03 at the end of the Gig second pass, refreshed 2026-12-08 after the listener
shipped, 2026-12-14 after the cross-check and the video/scroll/gig-sheet pass, and 2026-12-15 after
the quiet-down pass (chime, one Practice tab, counted time), so a fresh session can pick up without
the old conversation. Facts here were true at that date; the git log is the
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
coach). The bigger direction he set (plans you pick or type and edit freely, concept pages with
licks, the Library's taste-based shelf, an assistant) is written up in DECISIONS and open-questions
and waits on a design he agrees to. Tests: 18 files, 114 tests, all passing. `tsc -b` clean.
**The live cross-check has still not been run** (no API key here).

## Deployed
- https://ai-guitar-coach-pi.vercel.app/ (Vercel project `ai-guitar-coach`, root `practice-coach`).
- Branch `claude/sweet-dirac-6w60co` and `main` are identical at the time of writing.
- Env vars in Vercel: `ANTHROPIC_API_KEY`, `APP_PASSCODE`, `YOUTUBE_API_KEY` (optional, not set).

## Map of the code (practice-coach/)
- `api/[name].ts` — the one Vercel function. `ROUTES` maps the last path segment to a handler:
  `health auth interview results modules module songs ear video-search review recheck chart
  crosscheck playlist lyrics songsearch`. `maxDuration = 300`. `vite.config.ts` mounts the same file in dev.
- `api/_lib/` — `claude.ts` (Anthropic SDK, `claude-opus-5-5`, structured output via Zod: `ask()`
  for plain calls, `askWeb()` for the cross-check with server-side web search + fetch, streaming,
  pause_turn resume, a 270 s budget), `handlers.ts` (all AI routes; `crosscheck()` falls back to a
  from-memory check if the web tools are refused), `prompts.ts` (METHOD, module rules, the shared
  chart notation spec, the cross-check prompt and `heardSummary`, review and recheck prompts), `schemas.ts`, `transcriptions.ts` (Clay's 3 baseline videos),
  `video-search.ts` (YouTube Data API or results-page parse, "tabs on screen" scoring),
  `playlist.ts` (Spotify embed / Apple JSON-LD / YouTube page+RSS / Deezer), `lyrics.ts`
  (LRCLIB lyrics, Deezer song search). Tests beside them (`*.test.ts`), fixtures in `__fixtures__/`.
- `src/store/store.ts` — one localStorage key `practice-coach`, `normalize()` on load. Slices:
  settings (incl. `chime`), sessions, plan (+modules), lessons, ai (passcode, interview, result),
  songs, ear, coach (memory, reviews, tempoTargets, rechecks), events (activity log), gig (songs,
  setlists), timeLog (counted practice seconds per day and page, plus the player's correction).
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
- `src/screens/` — `Home`, `Today` + `practice/` (exercise pages), `Plan`, `Progress`,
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
- **Home:** greeting, the block, streak, song of the day, listening.
- **Practice** (one tab, three faces): **Today** shows the day's counted time (editable), the
  plan-driven session of any length with one exercise page per part (timer, tempo, Lab embed, vamp
  player, in-app song video) and the finish card; **Library** lists lessons with a checked video
  plus the songs waiting on one; **Plan** shows the blocks/modules with a genre emphasis, listening,
  a song per module with "New song" reroll and in-app video pick, and the assessment card.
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
1. **Clay's wording list** ("AI slop wording… I'll tell you exactly what's good and what's not"):
   apply it screen by screen when it arrives; only the Lessons header was changed so far.
2. **Agree the plan and concept-page design before building** (see open-questions, Dec 15): plans
   you pick (five concept plans or a typed goal), fully editable, a week-long case study or a year;
   concept pages = short theory blurb → scale/arpeggio in the Lab → licks as tab pictures with sound,
   a backing track and a transcription. Needs a tab renderer and a plan model; sketch first. The
   assistant lands with the plan editor. The sketch is `docs/plans/plan-editor.md`; waiting on
   Clay's six decisions.
3. **Run the cross-check live** (built Dec 14, never run with a real key): a listened-to song →
   Edit → "Cross-check against published charts" → two to three minutes → review → "Use this chart".
   Check it read pages, kept the recording's bar count, and that the doubts are the right bars. If it
   says the web tools were unavailable, web search needs enabling on the Anthropic account. Tune the
   prompt (`crosscheckSystem`) from what the first few real songs show.
4. **Chart UI pass** after interviewing Clay ("the UI section on it is just pretty bad in general").
5. A live try of tab-audio capture, Big mode, setlist drag and the counted time on Clay's own
   devices (headless can't open the share dialog, a finger, or a phone lock).

## Open with Clay (ask, do not guess)
Full list in `docs/open-questions.md`. The ones most likely to come up next:
- Ten counted minutes as the bar for a practice day (the streak); the five starting plans; whether
  licks come from the coach (played back by the app) or from transcription videos.
- What "clean up the feature case on the gig sheet" meant beyond the leftovers now built.
- Whether the cross-check should run by itself after a listen, and whether "Draft charts for N
  songs" should cross-check too (a dollar-ish and a couple of minutes a song).
- Whether to get a YouTube Data API key (steadier video and playlist reads).
- Gig: drag chords onto words, Tidal/Amazon links, private playlists.

## Big items parked, with written plans
`docs/plans/plan-editor.md` (Dec 15): the plan as weeks of items you own (add, remove, reorder,
extend, pause, switch), started from five starter plans, a typed goal the coach drafts, or the
assessment; Today lists the week's items with counted time; the coach suggests one routine a day;
concept pages with licks and the assistant come after. Sketched with wireframes for Clay (artifact
"Plan editor sketch"). Clay's rule after seeing it: **every point of a plan is customizable**; the
coach's draft is a first pass he switches things in and out of; **any concept, theory or technique
on guitar** (a concept map: Theory, Harmony, Rhythm, Melody, Solos, Technique, Fretboard, Ear,
Repertoire, Players, plus typing anything); and **a right turn on a dime** (a "practice anything" box
on Today, nothing ever "incomplete"). The doc has the list of every point and how it is edited, the
map, and the remaining decisions at the end. Nothing built.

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
- Node's `fetch` ignores the sandbox proxy; the live scripts shell out to `curl`.
- When Vercel "silently" stops serving a new route, count the functions: the Hobby limit is 12.
- Clay's handwritten "Charts v3" PDF was a reference for his workflow, not for the look, and on Dec 3
  he had its charts removed from the example set. His `5"` mark means a 5 11 chord (`511`).
