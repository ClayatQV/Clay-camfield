# Handoff: where Practice Coach stands

Written 2026-12-03 at the end of the Gig second pass, refreshed 2026-12-08 after the listener
shipped, so a fresh session can pick up without the old conversation. Facts here were true at that
date; the git log is the source of truth after.

## One-paragraph state
Practice Coach is a Vite + React + TypeScript PWA (hash routing, hand-rolled service worker,
localStorage store) with an AI coach behind Vercel functions. Everything Clay asked for through his
Dec 2 Plaud notes is built, deployed and verified live, including the Gig tab's second pass
("Planning Center merged with Ultimate Guitar"). Newest (Dec 8): **the app listens to the record
and writes the chart itself**, in the browser, free (BTC chord model in ONNX + essentia.js beats;
see DECISIONS "The app listens to the record"). Clay's brief, in force: charts must be very
accurate, built from the original recording, cross-checked against published charts and other
versions for voicings and colour; then the chart UI needs a pass with his feedback.
Tests: 14 files, 83 tests, all passing. `tsc -b` clean.

## Deployed
- https://ai-guitar-coach-pi.vercel.app/ (Vercel project `ai-guitar-coach`, root `practice-coach`).
- Branch `claude/new-session-odqpr5` and `main` are identical at the time of writing.
- Env vars in Vercel: `ANTHROPIC_API_KEY`, `APP_PASSCODE`, `YOUTUBE_API_KEY` (optional, not set).

## Map of the code (practice-coach/)
- `api/[name].ts` — the one Vercel function. `ROUTES` maps the last path segment to a handler:
  `health auth interview results modules module songs ear video-search review recheck chart
  playlist lyrics songsearch`. `maxDuration = 300`. `vite.config.ts` mounts the same file in dev.
- `api/_lib/` — `claude.ts` (Anthropic SDK, `claude-opus-5-5`, structured output via Zod),
  `handlers.ts` (all AI routes), `prompts.ts` (METHOD, module rules, chart notation spec, review
  and recheck prompts), `schemas.ts`, `transcriptions.ts` (Clay's 3 baseline videos),
  `video-search.ts` (YouTube Data API or results-page parse, "tabs on screen" scoring),
  `playlist.ts` (Spotify embed / Apple JSON-LD / YouTube page+RSS / Deezer), `lyrics.ts`
  (LRCLIB lyrics, Deezer song search). Tests beside them (`*.test.ts`), fixtures in `__fixtures__/`.
- `src/store/store.ts` — one localStorage key `practice-coach`, `normalize()` on load. Slices:
  settings, sessions, plan (+modules), lessons, ai (passcode, interview, result), songs, ear,
  coach (memory, reviews, tempoTargets, rechecks), events (activity log), gig (songs, setlists).
- `src/assessment/` — the current fixed-script assessment engine (`engine.ts`, `skills.ts`,
  `genres.ts`, `scoring.ts`, `personas.ts`). The AI interviewer (`src/ai/`) sits on top of it.
- `src/ai/` — `client.ts` (every API call, one retry), `actions.ts`, `review.ts` (weekly coach:
  `buildReviewRequest`, `runReview`, `acceptProposal`, `vetoProposal`).
- `src/lib/` — `router.ts`, `sw.ts`, `events.ts` (activity log + `summarizeEvents`),
  `nashville.ts` (Nashville-number chart notation: tokens, bars, transposition, lyric chords),
  `streaks.ts`, `lab.ts`.
- `src/audio/` — the listener. `cqt.ts` (log constant-Q spectrogram matching librosa), `chordModel.ts`
  (onnxruntime-web runner, label → segments), `bars.ts` (key, downbeats, bars, sections, tempo check;
  pure, tested), `worker.ts` (runs it all off-thread, essentia.js beats), `analyze.ts` (decode,
  resample, drive the worker), `capture.ts` (tab-audio share, file), `btcMeta.ts` (model constants).
  The model lives at `public/models/btc_large_voca.onnx`; the UI is `src/components/ListenCard.tsx`.
- `src/gig/` — `actions.ts` (setlist/song CRUD, imports, `applyChart`, `applyHeardChart`, `fetchLyricsInto`),
  `sheetText.ts` (song ⇄ editable text), `lyricsAuto.ts` (structure fetched lyrics into sections).
- `src/screens/` — `Home`, `Today` + `practice/` (exercise pages), `Plan`, `Progress`,
  `Assessment`/`AssessmentResults`, `Lessons`, `Settings`, `gig/` (`Gig`, `GigSetlist`,
  `GigSong`, `GigPerform`).
- `src/components/` — `ChordSheet` (the chart), `LyricSheet`, `VideoFinder`, `VideoWorkbench`
  (player, speed, sections, loop), `PlaylistImport`, `VampPlayer`, `CoachReview`, `RecheckCard`.
- `public/fretboard-lab.html` — the embedded Fretboard Lab (posts `bpm` to the parent).
- `src/content/gigSeed.ts` — the "2 Shades of Soul" example set (33 titles, artists, keys, cuts; no charts, no lyrics).

## What each tab does today
- **Home / Today / Practice:** plan-driven sessions of any length, one exercise page per part
  (timer, tempo, Lab embed, vamp player, in-app song video), finish card logs minutes per part.
- **Plan:** modules with a genre emphasis, listening, a song per module with "New song" reroll
  and in-app video pick; migration for older plans.
- **Coach:** weekly review from the activity log and session log; proposals (tempo, extend,
  advance, swap warm-up, emphasis, session length, note) with accept/veto; end-of-module
  rechecks (2 questions with proof).
- **Gig:** setlists (paste, playlist link, quick-add with Deezer suggestions, cut/learned/reorder,
  print, perform), song page with chart + lyrics beside a Play/Edit/More panel, Nashville or
  chord names in any key, coach-drafted charts with confidence, auto-fetched condensed lyrics,
  perform (music-stand) mode.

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

## Next up (Clay's Dec 3 brief, in order)
1. **Cross-check** (not started): a server route that finds published charts and other recordings of
   the song, extracts chord sequences, reconciles them bar by bar with the heard timeline stored on
   the song (`song.heard.bars`), flags disagreements, adds voicings and colours the model cannot hear
   (9/11/13, slash chords, alterations), names the sections from the lyrics, and has the coach write
   the final chart with per-bar confidence. Avoid scraping Ultimate Guitar (no API; terms of use).
2. **Chart UI pass** after interviewing Clay ("the UI section on it is just pretty bad in general").
3. A live try of tab-audio capture in Clay's Chrome (headless can't open the share dialog).

## Open with Clay (ask, do not guess)
Full list in `docs/open-questions.md`. The ones most likely to come up next:
- Whether to get a YouTube Data API key (steadier video and playlist reads).
- Gig: drag-reorder, drag chords onto words, Tidal/Amazon links, per-song timing, private playlists.
- Video titles shaped "Title - Artist" on fan channels still import artist-first.

## Big item parked, with a written plan
`docs/plans/adaptive-assessment.md`: replace the fixed assessment script with a skill map, a
target built from the player's vision, adaptive question choice on a 6-step mastery scale, and
test players with known true levels. Clay agreed to the shape (6 levels, no rating scales, three
blocks in fixed order). Not started; the AI interviewer covers the gap for now.

## Habits that saved time
- The listener's reference check lives outside the repo: the authors' Python pipeline vs our JS gave
  identical chord frames on the same PCM. If `cqt.ts` is touched, re-verify against librosa before
  trusting the model's output (see DECISIONS for the exact settings).
- Playwright smokes seed the passcode with `ctx.addInitScript` before the app boots.
- Node's `fetch` ignores the sandbox proxy; the live scripts shell out to `curl`.
- When Vercel "silently" stops serving a new route, count the functions: the Hobby limit is 12.
- Clay's handwritten "Charts v3" PDF was a reference for his workflow, not for the look, and on Dec 3
  he had its charts removed from the example set. His `5"` mark means a 5 11 chord (`511`).
