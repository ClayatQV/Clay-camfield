# Decisions

Choices made while building v0.1 without stopping to ask. Newest at the bottom of each section.

## Repo and tooling
- **Lives in `practice-coach/` inside the `Clay-camfield` repo**, not a separate repo: this session can only push to `ClayatQV/Clay-camfield`. Moving it out later is a `git subtree split` or a plain copy; nothing depends on the parent folder. Vercel/Netlify just need "root/base directory = `practice-coach`".
- **Vite 8 + React 19 + TypeScript 5.9.** Runtime deps are only `react` and `react-dom`. Dev deps: Vite, the React plugin, TypeScript, Vitest (for streak/date/plan logic tests).
- **Hash routing (`#/lessons/kid-charlemagne`) with a 50-line router** instead of react-router. Works on any static host without rewrite rules and keeps the offline service worker trivial.
- **Hand-rolled service worker** (`public/sw.js`) instead of vite-plugin-pwa/Workbox. A 40-line Vite plugin in `vite.config.ts` injects the list of built files and a content-hash cache version at build time, so the whole app (including Fretboard Lab) is precached on first visit. Same-origin requests are cache-first; YouTube and Google Fonts go to the network.
- **`base: './'`** so the build also works from a sub-path (e.g. GitHub Pages), not just a domain root.
- **System font stack**, no web fonts, so the app looks the same offline.

## Data
- **One localStorage key, `practice-coach`**, holding settings, sessions, lesson reviews, done-when checks, custom loop points and today's in-progress draft. Every read/write is wrapped in try/catch; a banner in Settings warns if saving fails (e.g. private mode).
- **Everything is normalized on load and import** (`normalize()` in `src/store/store.ts`), so old or hand-edited backups can't crash the app.
- **Export includes Fretboard Lab's own saved settings** (`fretboard-lab` key) so export → reset → import restores everything. Reset clears both.
- **Today's draft (timers, checks, note) is persisted** with a running-timer start timestamp, so locking the phone, switching apps or reloading never loses time.

## Plan, Today, Progress
- **Current week = whole weeks since the plan start date** (default: the day you first open the app). Settings offers two ways to move it: "Start this week today" (rewrites the start date so weeks keep advancing) and "Pin it" (a fixed override until unpinned).
- **Blocks 2–9 have no week-by-week detail yet** (the brief only specified Block 1). Today still works for them: triads rotate string sets weekly, arpeggios rotate maj7/m7/7, and the Concept part uses the block's device with Fretboard Lab links I picked (e.g. Block 2: E°7 = C7♭9 from the 3rd; Block 3: G altered scale). The Plan screen says so plainly.
- **Week 2 triads "alternate maj/min"** is two Lab links (major, minor) rather than one, since the Lab shows one chord quality at a time.
- **Timers count up, one at a time**: starting a part pauses the other. A soft chime + vibration plays once when a part reaches its target. The screen is kept awake (Wake Lock API) while a timer runs.
- **Finish → minutes are editable** (pre-filled from the clocks, or from the done parts' targets if no clock ran), so a session practiced without timers can still be logged.
- **A session left open past midnight** shows as "Unfinished session from Mon" with Log it / Discard, and logs to the day it started.
- **Several sessions per day are allowed**; the day's share text sums them.
- **Streak rules** (`src/lib/streaks.ts`, unit-tested): a day counts with ≥1 session; the streak stays alive until today ends; one freeze per Mon–Sun week auto-covers a single missed day between two practiced days; two misses in a row break it. Frozen days bridge the streak but don't add to its length. If yesterday was missed, the freeze shows as "covering yesterday — practice today".
- **Share with Dad**: Web Share API first; if unavailable, the `sms:` link (with Dad's number from Settings) and then copy-to-clipboard. "Text Dad" and "Copy" are always available as separate buttons. Uses the `sms:NUMBER?&body=` form, which works on both iOS and Android.
- **Sessions can be deleted** from Progress (two-step confirm) to fix mistakes.

## Lessons
- **The Chase Maddox concept videos are lessons too** (`kind: 'concept'`, approved), so Today's Application part opens them in the same player with speed, A–B loop and moments. They show "Concept video — no bar map" instead of "Analysis coming".
- **Lessons with several candidate videos** (Sookie Sookie) show a video switcher in the review card; Approve/Reject records which video you picked. The already-rejected paywalled video is listed so it doesn't get re-added. "Undo" puts a lesson back to its original status.
- **The video stays pinned at the top** of the lesson page (sticky) while you scroll the controls, and is kept mounted across the Watch / Understand / Drill tabs so a bar-map click can seek it.
- **A–B loop**: polls `getCurrentTime()` every 50 ms and seeks to A once past B, with a 300 ms cooldown so one wrap counts as one pass. If B is at the very end of the video, the ENDED event closes the loop. Setting B turns the loop on and jumps to A. Changing speed by hand stops the ladder.
- **Speed ladder** counts passes per speed (0.25 → 0.5 → 0.75 → 1×, N passes each, default 4, stored in Settings and adjustable on the lesson page), then stops at full speed.
- **Moments are editable**: "Save current A/B here" overwrites a pre-defined loop (for fine-tuning the approximate times), "Save A/B as a new moment" adds one, Reset restores the defaults. Stored per lesson in localStorage.
- **Drill presets I added** beyond the brief's four: B♭ Lydian dominant and A minor pentatonic for Kid Charlemagne; F minor pentatonic / F blues for Sookie Sookie; major pentatonic for Affirmation; arpeggio/shell presets for the Chase Maddox videos.
- **Video errors** (embedding disabled 101/150/153, removed 100, offline) show a plain message and an "Open on YouTube" button that starts at the current A point. Offline also offers Retry.
- **Testing note**: YouTube is blocked in the build sandbox, so the loop and ladder were tested against a stub of the IFrame API (simulated clock and playback rate). Test the real player on your phone.

## Fretboard Lab
- **The original file is kept untouched at `reference/fretboard-lab.html`**; the served copy is `public/fretboard-lab.html`. The only changes to the served copy are additive: a "URL presets" block right after its state is loaded, a `syncControls()` for hash changes, two lines in the mode/hash wiring, and three CSS lines for `?embed=1`. Diff the two files to see exactly what changed.
- **Preset params** go in the query string or after `#`: `mode`, `bpm`, `label`, `theme`, `embed`, plus the current mode's control ids (`root`, `type`, `voicing`, `set`, `move`, `zone`, `pos`, `start`, `pat`, `scale`, `fing`, …). `set` accepts an index or string names like `GBE` / `DGB` / `ADG`. Roots accept `Bb`, `B♭`, `A#`. `type=` also works as an alias for `scale=` in Scales mode. Invalid values are ignored, so a bad link falls back to the saved state instead of breaking.
- **Presets override the Lab's saved `fretboard-lab` state on load and are then saved**, so the Lab reopens where the last deep link left it.
- **In-app, the Lab runs in a full-height iframe** with `embed=1` (hides the big title) and `theme=` matching the app. A slim bar shows what the preset is, a Back button (when you came from a link) and a full-screen link.
- **Arpeggio position for B7 / C7 drills**: the brief didn't give one; I used frets 7 and 8 so they sit near the Kid Charlemagne lines.
- **`src/lib/lab.test.ts` lists every Lab link the app ships** (116 across all blocks, weeks and lessons). Each was checked in Chromium against a deliberately different saved Lab state: right mode and every control value.
- **Test files are excluded from the app typecheck** (`tsconfig.app.json`); Vitest type-strips them when it runs them.

## Polish and deploy
- **Checked at 375 px and 320 px** on every screen: no horizontal page scroll; wide content (concept chips, tables, heatmap) scrolls inside its own box. Buttons and tabs on Today are at least 40×40 px (most are 48–56 px tall).
- **Offline verified in Chromium**: after one online visit, every screen and Fretboard Lab (with presets) load with the network off; lesson videos show "needs a connection" with Open on YouTube and Retry.
- **Export → reset → import verified** to restore the app data and the Lab's settings byte for byte.
- **`vercel.json` / `netlify.toml`** set `no-cache` on `sw.js`, `index.html` and `fretboard-lab.html` and long-term caching on hashed `assets/`, so updates reach the phone quickly.

## v0.2 quick wins (from Clay's 11-17 voice notes)
- **Drills show the whole neck** (frets 0–15, the same view as the neck map) in every Lab mode, including the chord drill. On a phone the neck scrolls sideways inside its box, like the neck map, and re-centers on the current note at each step.
- **Click volume and tone** live in Fretboard Lab's saved state (`clickVol`, `clickTone`) so there's one setting: the app's Settings → Metronome click and the Lab's new "Click" panel both edit it. Tones: Classic (the original sound), Woodblock, Beep, Low. Volume 70% equals the original loudness.
- **Fire and ice**: a Mon–Sun strip on Today and Progress shows a flame on practiced days and a snowflake on days the freeze covered. The streak pill and stat use the flame too.
- **Groundwork for the stats page**: sessions now save seconds per part (`partSeconds`). The Lab tells the app which mode is open and when you're active (touches or a running click); the app counts that time per mode per day (`labTime`), pausing after 90 s idle or when the app is in the background. Sessions logged before this only have totals, so charts start from now.
- **Fixed a sideways scroll in the Lab on phones** (also present in the original file): grid items can now shrink below their content width. The tempo row wraps when the new Click button doesn't fit.

## Player assessment (v0.3)
- **Code owns the frame, content is data.** The question flow, placement rules and scoring are code (`src/assessment/engine.ts`, `scoring.ts`). Genre modules, skill ladders and questions are plain data (`genres.ts`, `skills.ts`, `general.ts`), so an AI can later write new genre modules from the blues template and they slot straight in. The draft question bank is in `docs/assessment-question-bank.md`.
- **Nine full genre modules** (blues, jazz, soul/R&B, funk, gospel, country, bluegrass, reggae, rock), each with 20 artists across eras and instruments, 10–12 songs, a forms ladder, feels, a second language ladder, must-have skills and graded applied questions. Every spot-check answer is unit-tested to appear in its options. Latin, fusion, worship, folk, metal and pop are taste-only for now.
- **Adaptive placement.** Top-3 genres in order; #1 gets the full module, #2/#3 the short one; how many of the 20 artists you know sets the depth (0–4 = "listen first"). Every ladder is a binary search from a middle rung, so each area takes 3–4 questions, then Know → Play → Use → Explain follow-ups at the rung reached. Tested length: about 8 minutes for Clay, about 5½ for a beginner.
- **Spot checks:** a missed check at or below your top rung moves that area down one step; the results screen says which and why (Clay's choice). Missed applied-theory checks are listed too.
- **Know/can-play grids:** select once = know, twice = can play (a check mark vs. a filled chip with a play icon).
- **Results are rule-based for now** (player type, the read, biggest unlock, listening list) from one `AssessmentResult` object; an AI writer can replace `buildRead` later without touching the flow.
- **Finishing the assessment replaces the plan (Clay's choice).** `src/plan/generate.ts` picks blocks from a library of 18 focuses (`src/plan/foci.ts`: Clay's original nine, now with week-by-week content, plus foundation blocks) by scoring need (low on the ladder, or know-but-don't-use), goals, genre fit and "same licks", assuming a step of growth after each block. The plan starts today; the previous plan and start date are saved and one click restores them. Check: Clay's answers rebuild a plan that starts with "See the chord, hit the chord".
- **Session minutes in generated plans** follow Clay's example: warm-ups short, transcription about half (30 min = 5/5/5/15, 60 min = 8/8/14/30).
- **Application offers 3–5 songs every week**, rotating: songs you want to learn, the block's featured tune, songs from your genres you know but can't play yet, and one discovery pick from another genre. Each links to a YouTube search for a transcription with tab on screen; lesson videos become an "extra resource".
- **One plan shape for everything** (`src/plan/model.ts`): the original plan is materialized into the same JSON as a generated one, so Today, Plan and Settings have one code path. Done-when checks for generated plans are keyed by plan id.

## Vision first (v0.4, from Clay's feedback: "if I don't have the vision for why, it all falls apart")
- **The assessment opens with the vision, before anything is measured** (Clay wasn't sure; dream first, then measure against it, is easy to flip in `engine.ts`). In the player's own words: "What would you love to be able to play comfortably and fluidly?", where they see themselves playing, up to 3 signature songs or solos, and what about each they want to play (the fast runs, lines through the changes, melody and chords together…).
- **The goals list that mirrored Clay's gaps is gone.** It's replaced by a general "What do you want to learn?" list in plain words (solo better, play the songs I love, rhythm and groove, fingerstyle, write my own songs, get gig-ready…) plus "which excites you most".
- **Plans are built toward the vision, about 70/30 wants vs. needs.** Blocks are milestones toward the signature pieces: the skills inside the music they named, with stepping stones when a skill isn't reachable yet (e.g. voicings before chord-melody). Each new block for a piece starts from a different part of it. Remaining blocks follow their wants; assessment needs drive the daily warm-ups (about 30% of each session) and fill gaps.
- **Every block and part has a "why"** in terms of the player's vision. The last block for a piece ends with "Milestone: play it start to finish, record it, compare with week 1". If a signature piece has a lesson in the library (Kid Charlemagne), its block links that lesson and loops one of its moments each week.
- **"Not feeling this block? Swap it"** rebuilds the plan without that block; earlier blocks stay the same.
- **Seven new blocks** for wants outside Clay's style: learning songs from the record, lead essentials, speed, fingerstyle, writing, gig-ready, reading.
- **Without AI yet**, the written vision is shown back (results, Home, Plan) as the "why"; the plan is built from the structured answers (pieces, what about them, wants). An AI planner can later read the written vision too.

## Desktop-first layout (v0.4)
- **Left sidebar on desktop (≥960 px); on phones a top bar with a menu that slides in from the left.** The bottom tab bar is gone (Clay asked for a left-side nav with a drop-down).
- **Home is a dashboard (`#/`):** the vision with progress toward each signature piece, "jump back in" to today's session, this week's drills, streak, song of the day, our pick (a lesson), and listen this week. Today's session moved to **Practice (`#/practice`)**.
- **The running timer shows on every page** (sidebar on desktop, top bar on phones) and links back to Practice.
- **Lesson page on desktop:** big video on the left (sticky), Watch / Understand / Drill on the right. Practice parts and lesson cards go two to a row on wide screens.

## The AI coach (v0.5)
- **Why the switch:** hand-written branches and ladders only cover the players someone thought of in advance. Clay's blues case study was a way of thinking, not a script. So the assessment is now run by an AI interviewer that writes each question for the player in front of it, following Clay's method (`docs/interviewer-rules.md`, enforced in `api/_lib/prompts.ts`). The old offline assessment stays as the offline fallback (`#/assessment/tap`).
- **Three blocks in a fixed order, skills → taste and genre → vision**, each 1½–3 minutes, each ending in "here's what I heard" that the player can correct. Corrections win in the results. Clay's reasoning: every player has fundamentals to build whatever their style; taste and vision then steer the plan.
- **No rating scales anywhere.** Specific yes/no questions on a six-step scale (not yet · know it · play it slowly · at tempo · use it in music · can teach it), quick checks with right answers, taste from "which would you learn next?" between named recordings, up to five ranked genres.
- **Where the code sits:** Vercel functions in `practice-coach/api/` (`interview`, `results`, `module`, `auth`, `health`), one Claude call each, structured outputs validated with zod. The same handlers mount at `/api` in `vite dev`/`vite preview`. Model: Claude Opus 5.5 with server-side refusal fallbacks on. Prompt caching on the system prompt.
- **Passcode, not accounts.** The site is public, so every AI route needs `x-passcode` = `APP_PASSCODE` (a Vercel environment variable). The player enters it once (hub or Settings); it's stored on the device. Fail-closed: no passcode on the server means the coach is off.
- **The server owns the frame, the AI owns the questions.** Block budgets (16 / 10 / 7 screens) are enforced server-side; unanswerable screens (no options, bad quiz answer) are dropped; the AI may return up to 3 screens per call when later ones don't depend on earlier answers. The AI keeps private "notes" (≤80 words) that are fed back each call, so it doesn't re-ask.
- **Results → Build → Plan.** The results writer returns profile, skill levels with evidence, gaps, vision needs/have/missing, taste, and 4–10 modules of 1–3 weeks (Clay: shorter than 6–8 week blocks; anything can be repeated). The Build page lets the player keep / swap / drop / reorder / set weeks / add their own (the `module` route writes one on request) and set minutes and days; "Make this my plan" converts modules into the same plan shape the app already runs (`src/plan/fromModules.ts`), with the previous plan restorable.
- **Lab presets written by the AI are validated** against the Lab's vocabulary (`api/_lib/lab-vocab.ts`); invalid ones are dropped rather than shipped.
- **Testing:** the client flow was driven end to end in Chromium against a stand-in server (passcode, all three blocks incl. a correction, results, build with swap/add/weeks/reorder, plan applied, Practice and Home). Real-model runs against test players still need the API key in a session (`ANTHROPIC_API_KEY` as an environment variable on the Clay-camfield environment); that's the next step once the key is in place.
- **Vercel lessons (cost a few deploys):** on the Node runtime, web-standard handlers must be exported as `GET`/`POST` (a `default` export runs as a `(req, res)` handler and a returned `Response` is never sent); relative imports need `.js` endings in the compiled ESM output; structured outputs reject the full result schema ("compiled grammar too large"), so results come in two calls (`/api/results` core, then `/api/modules`); a long structured answer at normal speed blew the 60 s function limit, so those calls use fast mode (about 2.5× output speed, 2× token price) and the functions declare `maxDuration` 300.
- **First live run (sample player, Clay-shaped):** 31 screens in 2.2 min, results in 18 s, curriculum in 34 s. The read, gaps and modules were specific and tied to the named pieces; Lab presets attached to warm-ups; songs chosen from the player's genres. Follow-up: run more sample players (beginner, worship, country, metal, jazz student) the same way.

## Clay's first review of the live coach (v0.5.1)
Clay ran the assessment, results and Build page himself and recorded an hour of notes. The clear, easy asks went straight in; the open design questions are collected in `docs/open-questions.md` for the next conversation.
- **No "what do you mostly play" question.** It boxed him into one genre. Genres now come only from the ranked list (at least twelve offered, plus a typed "Other"), and the skills block probes across them.
- **Skills block opens with experience and habits** (how long, toured/sessions/taught/church, how they learn and practice now), then climbs *know → play → use* per skill. Levels in the results are evidence-only: nothing is inferred, and "can teach it" appears only when asked and confirmed. Clay saw "at tempo" and "can teach it" on skills nobody asked him about.
- **Influences are typed, not picked.** "Name 3–10 players who shaped your playing" and "who do you want to sound more like now" are free text (autocomplete is an open question). Technique questions use plain names ("hybrid picking"), never "Hendrix-style".
- **"I don't know" on every yes/no**, typed "Other" on every list, and a dictation button on long answers (Web Speech API; falls back to typing where unsupported).
- **Vision asks what's inspiring you right now and what you'd work on first**, and the curriculum leads with that. Clay: his plan "wasn't inspiring" because it started from the gaps the coach picked, not from what he wanted.
- **Block budgets widened to 22 / 12 / 9 screens** (about 8 minutes) because the skills read was too thin. Summaries no longer start "Here's what I heard" (it read as a form letter).
- **Results are core-only; the curriculum is drafted on the Build page.** It saves 30+ s on the results screen, and the modules can take the player's latest build settings. Modules default to one week (Clay: a week "could be days"; shorter is an open question).
- **Build page: any minutes a day** (15/30/45/60/90/120 or a custom number) and 1–7 days; session parts scale by ratio to the chosen length. Swap/Add errors are shown with their reason (the first run's "Bad request" came from a too-strict request schema on the server; fixed).
- **Practice page: drills open inline.** A Fretboard Lab preset now opens in a frame inside the practice part (with the quiz panel hidden in embed mode) so a drill doesn't take you off your routine. The Plan page got a "Start today's practice" button.
- **Listening list is albums**, with Spotify and YouTube search links (direct artist/album links need Spotify's API; open question).

## The transcription standard (v0.5.2)
- **Clay set the bar with three baseline videos:** Rens Warnar Music's *Kid Charlemagne Solo with TAB*, DW Scores' *Satin Doll by Joe Pass – Transcription (w/Tabs)* and François Leduc's *Over the Rainbow – Ted Greene (Transcription)*. The full recording (or the solo) with tabs or notation on screen, synced to the audio, free to watch. All three are approved lessons now (video, looper, drills), and the library lives in `api/_lib/transcriptions.ts` so both the server prompts and the client use the same list.
- **Module songs link to the lesson when the library has them;** otherwise to a YouTube search, as before. The coach now marks each application song `how: "transcription"` (a video like that almost certainly exists) or `how: "ear"` (a one-off live or interview performance, an obscure track), and for an "ear" piece writes a learn-by-ear instruction and adds an alternative with the same lesson value that does have a transcription. The Build page shows "tabs on screen" / "by ear" next to each song.
- **Why not let the AI name videos:** it invents plausible video titles and IDs. It only decides how a song is best learned; the app finds the video (today: the library or a search; later: a YouTube Data API search judged for tabs on screen and approved in the Lessons review queue).
- **The coach cannot listen.** Audio and video are not inputs to the model, so nothing it says about an unseen performance is heard. A by-ear guide (section the video, loop it slow, chord tones in the Lab, what to listen for) is the honest fallback; machine transcription from an uploaded file is a later draft-to-correct, not a finished tab.

## Buildable-now batch (v0.5.3)
- **Updates no longer take over mid-session.** The new service worker installs and waits; the app shows "A new version is ready" (not during the assessment) and the player presses Reload when they're ready. Before this the new worker claimed the page and deleted the running version's cache, which is what blanked the results screen in Clay's first run. `src/lib/sw.ts` owns the flow.
- **Guided practice is the default.** One part at a time with a four-step stepper, the current part's card (timer, Done, Lab inline, song options), and "Done · next part". Timers start only when the player presses play (Clay: "timers that start when you say so"); when a part's time is up the page says so and leaves the choice to the player. "List" shows all four cards as before; the choice is remembered in Settings.
- **Session length follows the plan.** The 30/60 toggle is now "Short · N min / Full · N min", computed from the parts, so a 45- or 90-minute plan from the Build page shows its real length; Short is about half. Internally the two modes still use the `30`/`60` keys so older plans and sessions keep working.
- **Learn it by ear (`#/ear?title=&artist=`).** For songs the coach marked `how: "ear"`. The player pastes the YouTube link (kept on the device), marks the sections as they go by ("Verse 1 · Mark here"), and loops one section at a time with the speed ladder. The coach's guide (`/api/ear`) names the song underneath, gives its form and changes, says what to learn from the original first, and lists what to listen for in each section with a Lab preset for the chord tones. The prompt forbids tabs or note names for the performance itself and makes the model state in one sentence that it could not hear the recording. Test case: Eric Gales' Blackbird from an interview.
- **Why the guide is honest by design:** the model takes text, images and PDFs, not audio or video. Anything it "heard" would be invented. The guide is a skeleton plus listening instructions; the player's ear does the transcribing. Machine transcription from an uploaded file can come later as a draft to correct.
- **Sample players.** A persona runner (`personas.mjs` in the session scratchpad) drives beginner rock, worship, country, metal and jazz-student players through the live coach with keyword "truths" per skill area; results are read for prompt problems.

## Genre emphasis per module (v0.5.4, Clay's item 21)
- **One emphasis genre per module, up to two listening genres.** The coach recommends the emphasis from the player's ranked genres and the idea; the module's songs and transcriptions are all in that genre. Listening takes a second genre for diversity, and each module carries 2–3 album picks from its listening genres; Home's "Listen this week" now follows the current module (falling back to the results list, then the old tap list).
- **A genre change touches only the songs.** The ♭9 sound lives in gospel, R&B, jazz, country, fusion and funk alike, so the drop-down on a module (Build page, Plan block page) asks the coach (`/api/songs`) for the same concept in the chosen genre and swaps the songs and the application instruction. Concept, warm-ups and done-when checks stay.
- **"New song" on any song** (Build, Plan block, Practice) asks for a different song for the same idea in the module's genre. Rejected titles are remembered per module and never come back, which is also the fix when a song's transcription video turns out to be poor: reroll until the video is good.
- **Plans rebuild in place.** When the active plan came from these modules, a genre change or reroll regenerates the plan's songs with the same plan id and start date, so done-when checks, position and history survive.

## Practice and Plan never leave the app (v0.5.5, Clay)
- **Every song link is inside the app.** A song in the library opens its lesson; a by-ear piece opens the by-ear page; everything else opens the song page (`#/song`). The old "YouTube search in a new tab" links are gone from Practice, Plan, Build and Home, including the original plan's tune link and the tap-assessment plan generator.
- **The transcription video is found in-app.** `/api/video-search` runs the search on the server (YouTube Data API when `YOUTUBE_API_KEY` is set on Vercel, otherwise the public results page parsed server-side) and returns up to twelve results ranked for "transcription with tabs on screen" from their titles. The player sees thumbnails, channel, length and a hint, and picks one; it plays in the app's looper with sections and the speed ladder. The ranking is a title heuristic, so the player confirms by watching. A paste box covers the case where the server is off.
- **"Video isn't good" and "New song" live on the song page.** Rejected videos are remembered per song and never offered again; "New song, same idea" rerolls the song in the module's genre. The chosen video and sections are kept on the device, so the song opens straight into the looper next time.
- **The plan carries its own modules.** Genre changes and rerolls used to look the module up in the Build list, which the Build page replaces when it drafts a new curriculum; Clay's running plan had lost the link and showed no reroll. Plans now store the modules they were built from, and edits rebuild the plan in place.
- **Known limit:** YouTube's embedded player is still YouTube's player, inside the app. A few videos refuse to embed; the page says so and offers another pick (and, as a last resort, a link out).

## Practice rework from Clay's Nov 25 review (v0.6)
- **Any session length, on the page.** "Session · 45 min · Edit" with presets and a number; the four parts keep their shares. Short/Full is gone.
- **List is the default; Guided is a Settings option.** No toggle on the page.
- **Each part is its own page.** "Start exercise" opens the part with the instruction, the timer (started on arrival), a tempo field, and the tool for doing it: the Lab embedded full-width for warm-ups and concepts, the song viewer (video search, looper, New song) for the application. "Done · move on to arpeggios" checks the part off and opens the next; the last one opens the session log. No more Lab drop-downs inside cards, no links out to the Lab page, no "Why" lines.
- **The log writes itself.** Per part: what it was, minutes from the clock (over target is fine), tempo from the Lab click (the Lab now reports its click tempo to the app) or typed. All editable; the total is the sum. Saved per exercise so the card and exercise page show "Last time: 15 min · 80 bpm", and a daily rule suggests +5 bpm after two clean sessions at the same tempo.
- **Share, not "Text Dad".** Share uses the device's share sheet; Copy text copies. The phone-number setting is gone.
- **Existing plans are migrated.** Plans saved before the plan carried its modules get them rebuilt from the blocks on load, so New song and the genre drop-down work without re-making the plan.
- **Activity log (Clay: "watch everything you do").** Page visits with duration, timer starts and pauses, Lab mode and tempo, loops and ladder steps, videos played, songs picked, rejected and rerolled, sessions logged: one line each, on the device, 60 days or 3,000 lines, pausable and clearable from Settings. The weekly coach review reads a daily summary of it; raw lines never leave the device. Taps and hold durations are not recorded: noisy, and the meaningful signals are already here.

## The coach that thinks between sessions (v0.6, Clay: "a living thing")
- **Observe → reflect → act with a leash → remember → stay accurate.** The coach used to think twice (assessment, plan). Now it also reviews the week: `/api/review` gets compact summaries of the plan, the logged sessions (per part: minutes, tempo), the activity log's daily summary, the done-when checks, its own running notes and the player's earlier accept/veto decisions, and returns a plain note plus up to four small proposals, each with its evidence (dates, numbers). Kinds: tempo target, extend or advance a module, swap a warm-up, change the genre emphasis, change the session length, or just a note.
- **Accept or veto, every time.** Proposals apply in place (tempo targets show on the exercise page as "Try 75 bpm today"; extend edits the module's weeks; advance pins the next block; swap writes the new warm-up; emphasis reruns the songs; session length sets the minutes). Vetoes are remembered and fed back, so the coach doesn't nag.
- **Memory is text, not training.** The coach keeps running notes (≤120 words) across reviews: patterns, decisions, what to watch. That plus the player's reactions is what "trains itself" means here. Nothing is sent anywhere except these summaries, when the player asks for a review (or taps the card when one is due: three sessions and six days since the last).
- **Daily rule without a model call:** two clean sessions at the same tempo → "try +5 bpm" on the card.
- **Proof moves the skill map.** When a module ends, a two-question re-check (`/api/recheck`): one quiz with a right answer, one yes/no at the module's target level. A pass lifts the skill to that level; a miss caps it below. Results go into the next review's evidence.
- **Vamps.** The module writer now gives concepts their chords ("G7 | G7 | Cmaj7 | Cmaj7") and a tempo; the exercise page loops them in the browser (bass on one, stabs on one and three, a quiet click) so "loop a G7 vamp and play half-whole lines" is something you can do, not read. Older modules get a vamp parsed from chord symbols in their text.
- **First live review on a realistic week** proposed raising the spider from 70 to 75 (logged at 70 four times, done-when says 80), noticed the turnaround had dropped out of rotation after a "still sloppy" note, and left the session length alone because the four sessions varied around the setting. That is the behaviour we want: small, cited, no drama.

## Fretboard Lab, from Clay's Nov 25 practice notes
- **Restart, not Previous.** Every drill (chords, arpeggios, scales, technique) now has Start click · ↻ Restart · Next. Restart goes back to the first chord or note and realigns the click, so a cycle that drifted can be reset without stepping back through every key.
- **Slide between positions.** Arpeggios and scales have a slider under the Position select; dragging it moves the box up the neck and the select follows. Hybrid shapes and player-made shapes (pick your own notes) stay on the list for later.
- **Arpeggio around the chord.** In the chord drill, "Show this chord's arpeggio around the shape" overlays the chord's tones across the neck in faint dots, so the chord, its arpeggio and the next voicing are visible together.

## The Gig tab (v0.7, from Clay's Dec 2 note)
- **Its own tab, not part of the practice plan.** Clay: learning a 40-song set means bouncing between YouTube, Spotify, a chart site and a lyric sheet; the Gig tab puts it in one place. Setlists (build, paste-import, reorder, cut, learned marks, print), a song library, and per song: a chart, a lyric sheet, the learning videos, and an editor.
- **Charts are written the way Clay writes them by hand.** Nashville numbers with jazz qualities (6-7, 4Δ, 57, b6Δ, 7ø, 5#°, 1/3, 57(#9)), bars between "|", "%" for a repeated bar, ":||" to close a repeat, section letters (I, V, Pre, C, C2, B, A, Solo, Vamp, Tag, Out), the key boxed top-right, the form as a roadmap underneath. One text line per section is the source of truth (`src/lib/nashville.ts` parses it); the renderer shows four bars a line. Numbers ↔ names and any key, at a tap; "Make this the key" keeps a transposition.
- **Lyric sheets match his PDF style.** Title, "Key: G", section letters, lines; one or two columns; any font size; chords above the words as numbers, names or hidden. Lyrics are pasted from his own sheet (none ship in the repo: they're copyrighted); the importer reads the title, key and section letters. "Place chords" lets you click a word to put a chord in front of it, click a chord to remove it; chords live in the text as [brackets].
- **Learn: videos stay in the app.** Four kinds per song (the record, chords moving with the song, a guitar tutorial, a backing track), found with the in-app search and played in the workbench with the looper.
- **The coach drafts charts.** `/api/chart` writes the changes from memory in the notation above, in the band's key, with a confidence and tips (the riff, the stop, the ending); the player reviews the draft before it's applied, and the song keeps a "check against the record" note unless confidence was high. No lyrics from the model.
- **The 2 Shades of Soul set ships as the example**: 33 titles with artists, keys and the cuts, from Clay's setlist document. *(Dec 3: the number charts transcribed from his handwritten "Charts v3" pages were scrapped at his request; the example now loads without charts and the coach drafts them on demand. His `5"` / `5''` mark meant a 5 11 chord, written `511` in the app, which the notation already supports.)*
- **Printing** uses the browser: the chart or sheet prints on its own, nav and controls hidden. Page count is controlled by columns and font size.
- **Left for later:** drag-to-reorder (arrows for now), dragging a chord along a line (click to place, click to remove for now), exporting a whole setlist as one PDF, Spotify links, and chord-chart videos as a source for building charts automatically.

## Playlist links → a whole gig sheet (v0.7.1, Clay)
- **Paste a Spotify, Apple Music, YouTube / YouTube Music or Deezer playlist (or album) link** on the Gig page or inside a setlist. `/api/playlist` reads the public page's own track data (Spotify's embed page, Apple's JSON-LD, YouTube's playlist data, Deezer's public API): no API keys and nothing of the player's account. Private playlists can't be read this way; the app says so and offers paste. YouTube video titles are cleaned ("Artist - Title (Official Video)", `Artist "Title"`, trailing years → title and artist; a video titled "Title - Artist" is only swapped when the channel is named after the artist). Dec 3: YouTube moved its playlist page to a new layout (`lockupViewModel`) and every YouTube link came back empty; the reader now understands both layouts, and falls back to the playlist RSS feed (first 15 videos) when the page gives nothing.
- **Preview, then import.** The tracks show with checkboxes and an editable set name; imported songs get the artist and an unknown key ("?") until a chart or the player sets one.
- **"Draft charts for N songs"** runs the coach over every song in the set without a chart, one at a time, applying each draft as it lands (the key comes from the coach when the song had none), with progress and Stop. That is the "make the whole gig sheet off my playlist" flow; every chart still says to check against the record unless the coach was sure.
- **Not done:** reading private playlists (would need Spotify/Apple sign-in), Tidal and Amazon Music links.

## Gig tab, second pass: Planning Center meets Ultimate Guitar (v0.7.2, Clay's Dec 2 late note)
- **One song page, not four tabs.** The sheet in the middle; beside it Play (the video, auto-picked, playable while you read), Edit (the song as one text, saved as you type, with a chord palette and the coach's draft) and More (learned, tips, notes). A sticky toolbar: Numbers / Names, key − / + with "Keep", A− / A+, Chords + lyrics / Lyrics / Chart only, 1 or 2 columns, Place chords, Autoscroll, Perform, Print.
- **The sheet reads like a chart, not binary.** Qualities are superscripts (1⁷, 6⁻⁷, 4^Δ), the repeat-bar sign is drawn (two dots and a slash, never a missing glyph), repeats show as real ‖: :‖ bars, sections have full names in brackets ([Verse 1], [Chorus]) the Ultimate Guitar way, the key is a plain "Key G" line (the boxed key from the handwritten pages is gone), and the form reads "Intro › Verse › Chorus".
- **Lyrics find themselves.** Opening a song with no lyrics fetches them from LRCLIB (an open lyrics database with a public API) and lays them out condensed: stanzas become sections, a repeating chorus is shown once and named in the form, a one-off stanza after the choruses becomes the Bridge. Pasting still works. No lyrics ship in the repo.
- **Perform mode (music stand).** Full screen, big type, one song or the whole set with Prev / Next and arrow keys, autoscroll, numbers or names, tap to hide the bar. Shows "Next: …" at the bottom.
- **Add any song by typing it.** The setlist's add box searches Deezer's public catalog as you type (title · artist · album) and adds on Enter even when the song is nowhere in the library; it then gets its chart and lyrics like the rest. "Draft charts for N songs" also fetches lyrics for each.
- **Twelve functions, one dispatcher.** Vercel's Hobby plan allows 12 serverless functions; the 13th route silently never deployed (every new route 404ed while the site still updated). All `/api/*` routes now go through `api/[name].ts`.
- **Still open:** drag-to-reorder and drag-a-chord editing, a chord line per lyric line (today the section's bars sit above its lyrics unless chords are placed), reading private playlists, Tidal / Amazon Music links.

## The app listens to the record (v0.9, Dec 8, from Clay's Dec 3 note)
- **Why.** Clay: the coach's from-memory charts were off (This Christmas, for one), the lyrics-and-chart page "didn't work at all", and "if it's not accurate, there's no point". He has used Chordify and calls it horrible. He asked for charts built from the original recording, cross-checked against published charts and other versions, with the open-source chord recogniser I had found, and said: "first start with the audio integration with the charts."
- **Everything runs in the browser; nothing is uploaded and nothing is paid for.** The chord recogniser is BTC (Park et al., ISMIR 2019, the authors' released large-vocabulary checkpoint, 170 classes: 12 roots × 14 qualities plus "other" and "no chord"), exported to ONNX (`public/models/btc_large_voca.onnx`, 13 MB) and run with onnxruntime-web (WASM, one thread). Its input, a log constant-Q spectrogram, is computed in plain JavaScript (`src/audio/cqt.ts`) and matches the authors' librosa pipeline to within 0.1%, including their 10-second chunking (verified frame-for-frame against their Python code; 99% of chord frames identical on their test recording, the rest being decoder differences at chord edges). Beats and tempo come from essentia.js (RhythmExtractor2013, multifeature). All of it runs in a Web Worker (`src/audio/worker.ts`); a four-minute song takes 10–20 s on a laptop. Music.AI and the like were rejected: paid per minute, and the audio would leave the device.
- **Audio in, without leaving the app.** Two routes: upload a file the player has, or "Listen to the video here": the browser's tab-audio share (Chrome and Edge on a computer) records this tab while the in-app video plays, then the recording is charted. The YouTube iframe's sound can't be read directly, so the share dialog is the only no-download way; the player ticks "Also share tab audio". The video track is stopped at once; only audio is kept, in memory, and discarded after.
- **From frames to a chart (`src/audio/bars.ts`, pure functions, unit-tested).** Chord frames (every 93 ms) become timed segments; beats become bars once the downbeat is chosen as the beat the chord changes land on (meter 4 unless 3 is clearly sharper); each bar takes the chord that sounded longest, with the model's colour flicker (G, GΔ, G6, Gsus) pooled by root and family so a colour only wins when it held most of the bar; a bar splits into two chords only when its halves disagree. The key is the one most of the chord time fits, with a bonus for starting and ending on the tonic. Sections are the longest block length (16, 12, 8 or 4 bars) at which blocks repeat, matched with tolerance (same roots, other colours still match); they are named "Part 1", "Part 2"… and "Ending" (letters were tried, but B and C read as Bridge and Chorus on the sheet) until the coach names them from the lyrics. Chord names are written into the chart (the sheet renders numbers in any key).
- **The tracker is checked against the chords.** Beat trackers can lock onto 4/3 or 3/2 of the pulse on shuffles and 12/8 feels. Chord durations should be whole numbers of beats, so the pulse that makes them so is scored; if another pulse fits well (≥ 0.72) and clearly better (+0.12) than the tracker's, the tracker runs again constrained to that tempo. Free-timed recordings are left alone (tested).
- **Verified** with a synthesised soul tune of known chart (G, 96 bpm, verse/chorus/tag): key, tempo, meter, all 50 bars and the form (Part 1 ×2, Part 2, Part 1, Part 2 ×2, Ending) come back exactly. The authors' free-timed test recording charts in 16 s with 87–89% bar confidence and a 3/4 reading that is probably the tracker's grid, not the song's: a known limit, noted for the cross-check step.
- **What it writes.** "Use this chart" replaces the song's bars with the heard sections (Part 1…, Ending), keeps the song's lyric sections (bars cleared, so there is one chart on the page), sets key, tempo and form, and stores the bar timeline on the song (`heard`) for the cross-check step. The coach's from-memory draft stays as a secondary button, labelled as from memory.
- **Model limits to carry into the cross-check.** BTC's vocabulary has no 9ths, 11ths or 13ths, no slash chords and no alterations; those colours and voicings must come from published charts, other recordings and the coach, which is the next task.
- **Caching.** The model, the 15 MB inference WASM and the 2.6 MB listening worker chunk are not precached by the service worker; they load on first use and live in a cache that survives app versions (`practice-coach-big`), so a new deploy does not re-download them.

## Dec 14 pass: the video out of the way, no scroll boxes, the gig sheet's leftovers, the cross-check (v0.10)
From Clay's Dec 14 note: build what's left, clean up the gig sheet, build the cross-check from the brief, make the YouTube video bigger with its progress bar off the tabs ("full screen within a parameter set, not the entire screen"), and no boxes with scroll bars anywhere ("I'd rather just scroll down on the whole page").
- **The app owns the video controls.** The YouTube player runs with its own controls off (`controls: 0`), so its bar and overlays never sit on the tabs, and the app draws the transport under the video: a scrub bar (with the A–B loop drawn on it), Play / Pause, −5 s / +5 s, the time, and the speed ladder. The player is still YouTube's embed inside the app; only the chrome moved. Lessons and the Gig song page share it (`VideoTransport`).
- **"Big" is an in-app mode, not the browser's full screen.** Big lays the video and transport over the whole app window (fixed, dark), keeps the loop, speed and the marks as a row of chips, hides the forms, and closes with Esc or the button; Space plays, ← → skip 5 s. Browser full screen was rejected: it would drop the app's own controls and the marks, which is the "entire screen" Clay didn't want.
- **No nested scroll boxes.** The Fretboard Lab measures itself (a ResizeObserver posts `{type:"size", height}` to the parent) and every embed sets its iframe to that height, so the page scrolls, not the frame (`useLabHeight`; Taller/Shorter buttons are gone). The song editor grows with its text; chip rows wrap instead of scrolling sideways; the playlist preview is uncapped. The only scroller kept is the neck's sideways swipe inside the Lab on a phone (the SVG has a minimum width so the frets stay readable), with its scrollbar hidden.
- **Gig sheet leftovers.** Drag-to-reorder in the setlist (a pointer-captured handle; the arrows stay); a chord line per lyric line when a section has bars and lyrics but no chord has been placed (`spreadBars`: the bars are spread over the lines by count, early lines take the extra, a short progression cycles; labelled as an estimate until "Place chords" pins them); song lengths from the playlist, Deezer and the listener, with the setlist's running time ("1 h 20 min", untimed songs counted) in the header and on the print page; "Print all charts" prints the whole set one song per page with its own toolbar (numbers/names, lyrics, columns); and fan-channel "Title - Artist" videos are settled with a Deezer catalog lookup when the channel name doesn't decide it (a batch of five at a time; failures leave the old artist-first guess).
- **The cross-check (`/api/crosscheck`).** Claude Opus 5.5 with Anthropic's server-side web search and web fetch (at most 8 searches and 6 page reads a song; `ultimate-guitar.com` blocked on both, per its terms) gets the listener's bar timeline (compressed to runs: "bars 5–8: F (0:09–0:17, matched 91%)", low bars marked LOW), the current chart, the lyric sections, the chart key and the player's notes, and returns the checked chart in numbers with per-section confidence, every bar still in doubt (section, bar, what the listener heard, what the sources say, what was chosen, how to settle it by ear), the sources with what each contributed, and a summary. The rules in the prompt: the recording is primary (a well-matched heard bar beats a chart on the root); colours the model cannot hear (6-7 vs 6-, 1Δ, 17sus4, slash basses, 9/11/13) come from the sources when they agree and the hearing allows; sources that disagree with each other are decided by the recording and recorded as a doubt; the bar count is the recording's; sections are named from the lyrics, one chart section per lyric section in sung order so the sheet shows each lyric under its own chords; never invent a source; "the listener heard", never "I heard". The call streams, resumes a paused tool turn, reports how many searches and reads it made, and has a 270 s budget inside the function's 300 s. If the web tools are refused for the account (a 4xx, not a timeout) it checks from memory and the card says so. The player reviews the result (summary, sources as links, doubts, the sheet with "?" on doubtful bars) and presses "Use this chart"; the doubts stay on the song and the sheet keeps flagging their bars (tooltip = the doubt) until the next check. The listener's timeline (`song.heard`) was being dropped by `normalize()` on reload; fixed, with a test.
- **Verified** with unit tests (the merge, the heard-bar summary, the prompt, normalisation) and a stubbed-API Playwright smoke (`scripts/smoke/dec14-smoke.cjs`). The live cross-check itself needs the deployed key: not run here (no `ANTHROPIC_API_KEY` or passcode in this environment), so the first real run is Clay's.

## Dec 15 pass: quieter, one Practice tab, time that counts itself (v0.11)
From Clay's two Dec 15 recordings (the product-planning note and his answers to six questions): "the chime plays every time I click the practice tab… noisy as heck", "no sounds when you go between tabs"; Lessons, Plan and Practice as three tabs is too much; Approved / Review / Rejected and "Real music, tabs on screen" are curation and AI wording, not for a player; "no start and stop buttons", time on a lesson counts, idle after five minutes "until they click on it again"; the one tab is called Practice. Built now because each was settled in his own words; the plan and concept-page redesign (below) is not.
- **The chime** fires only at the moment a part's clock crosses its target while the page is open and visible, never on arrival (`useTargetChime` takes its first reading as the baseline), and only if "Chime" is on in Settings (default off). The cause of the noise: a session left running on Dec 14 was past its target, so every visit to Practice chimed. Nothing else in the app makes a sound on its own.
- **No "Unfinished session" card.** A draft from an earlier day is settled when the app opens or the date rolls over (`lib/settle.ts`): with five minutes on the clock or a part checked it is logged for its own day the way the finish card would have filled it in (minutes from the clock, the plan's part labels for that date, the note, the tempo), with a toast; with less it is dropped and its note kept in the activity log. Nobody is asked. A clock left running across midnight is settled at the rollover.
- **One Practice tab.** Clay said "Practice", then asked for the most economical shape; Learn is a face inside it, not a second tab, because Today, Library and Plan are the same thing at three distances (now, everything learnable, what is up). They are a segmented row of links at the top of each screen; the routes did not move (`/practice`, `/lessons`, `/plan`), so nothing linked or bookmarked breaks, and the song and learn-by-ear pages light the Practice tab. The nav is Home, Practice, Fretboard Lab, Gig, Progress, Settings; Assessment left the menu and is reached from the Plan face and Settings. On a phone the top bar names the face.
- **Library.** The status filters are gone: the list is the lessons whose video has been checked, the concept chips, and below, plainly, the songs still waiting on a checked video with their note. Rejected lessons are not shown. Approve/reject stays on the lesson page folded into a details block, because it is Clay's curation tool. "Real music, tabs on screen" became "Library"; Clay will send the rest of the wording he wants changed, so nothing else was reworded.
- **Practice time counts itself** (`lib/time.ts` pure rules, `lib/activeTime.ts` the listener, store `timeLog`). On a learning page (an exercise, a lesson, the Lab, a gig song, perform mode, the song and learn-by-ear pages; not the lists, Home, Progress or Settings) time counts while the tab is visible, up to five minutes after the last touch (pointer, key, scroll), then stops until the next touch. A playing video, a running clock and the Lab's own activity messages count as touches, so watching a transcription for twenty minutes is twenty minutes. Each visit is written to the day's log by page key when the page changes or the app goes to the background; the per-visit lines also go to the activity log for the coach ("practice[lesson:joe-pass-satin-doll 22m]"). The Practice page shows the day ("Today's practice · 34 min · Satin Doll 22 · Fretboard Lab 12") with Adjust, which sets the day's total (stored as a signed correction). A day's minutes are everything counted plus whatever a logged session says beyond the exercise pages it was timed on, so a timed session never counts twice; a day counts as practiced, for the streak and the week strip, with a logged session or ten counted minutes. Progress totals, the heatmap and the history use the same number, and history rows list the counted pages. The timers and the finish card stay for now: "no start and stop buttons" belongs to the plan redesign.
- **Video search** scores interviews, podcasts and documentaries below everything else with the hint "An interview or talk, not a transcription" (an interview had landed in a lesson slot).
- **Not built, by design, until the shape is agreed with Clay:** plans you pick from (five concept-based plans or a typed goal, a year-long plan or a one-week diminished case study, everything editable, the app always suggesting a routine from taste and goals), concept pages (a short theory blurb, the scale and arpeggio in the Lab, licks as a tab picture with its sound, a backing track, a transcription, a week per concept), the Library's search and taste-based shelf, and the assistant that would drive them. Each needs a tab renderer or a new plan model; sketches first (see open-questions).
- **Verified** with unit tests (the idle accounting, the day arithmetic, page keys, labels, normalisation of the log and the setting; 18 files, 114 tests), `tsc -b`, and a Playwright smoke (`scripts/smoke/dec15-smoke.cjs`): a draft left running yesterday settles into a 12-minute session with no card and a toast, six tabs, three faces, the Library without filters, the chime off, seconds counted on the Satin Doll page, Progress, the phone menu and titles. The older smokes still pass.

## Dec 15: plans you own (v0.12, phase 1 of the plan editor)
From Clay's three Dec 15 rules ("every point of the plans customizable", "any concept, theory or technique I could ever want", "a right turn on a dime") and the sketch in `docs/plans/plan-editor.md`. Built with the recommended defaults; nothing waits on a menu.
- **The model.** A plan is weeks; a week is items; an item is one thing the app can open (`src/plan/plans.ts`): a concept page, a library lesson, a song page or gig song, a Lab preset, a listen pick, a note, a lick, or a routine with its own timed parts. An item's `ref` is a page reference the time log can match (`lesson:`, `gig:`, `lab:<query>`, `song:<title>|<artist>`, `ear:`, `concept:<slug>`). Weeks have no dates: `current` is an index, `currentSince` a day, `nudgeDays` the reminder. One plan runs at a time; the rest are paused where they were. The draft before a plan starts is the same shape (`planDraft`), so the week editor is one piece of code.
- **Migration, once.** Saved data with no `plans` array gets its old block/module plan (Clay's original nine blocks if none was generated, plus the restorable previous plan) turned into paused plans at the week they were on, by `src/plan/migrate.ts`: each block week becomes a week titled "<block> · week n", its four session parts become one routine item with four editable parts (Lab preset, lesson or first option as each part's ref, the vamp kept), extra Lab links become Lab items, song options become song items, done-whens become notes on the last week. Nothing runs until he resumes it or starts another; Today shows the practice-anything box and "nothing planned, which is fine". The migrated plan is written back to storage once so it survives the first reload.
- **Sessions run on a routine's parts**, not on the four fixed part ids. `Draft.routineId` says which routine today's clocks belong to; starting a part of another routine logs the first routine as a session automatically (`logDraft`), so a right turn mid-session costs nothing and nothing is "incomplete". Part ids are unique across plans and are the time-log keys (`exercise:<partId>`). A routine's length is its own: "Edit" on the routine page or "Scale" in the week editor rescales the parts keeping their shares, 10 minutes or 12 hours (Clay: "it just scales with whatever time limit you choose"). The global session-length setting is no longer shown.
- **Counted time per item.** A generic page opened from an item (Lab, song, ear) carries `?pi=<itemId>` and counts under `item:<id>`; lesson, gig and concept pages keep their own keys and an item matches them through `itemKeys`. "This week" rows show the minutes on each item for the days since the week started; Today shows today's. "Also today" lists pages opened that are not in the week, with "+ This week" to keep one.
- **Every point editable.** Tap-to-edit (`EditableText`) on plan title and goal, week title and why; each item row opens to title, line, kind, minutes and "Opens:" (change through the same add sheet, or clear); a routine's parts have title, line, minutes, vamp, tempo and their page; rows move, go to next week ("Not this week") or are removed; weeks are added, reordered, extended (a copy after itself), made current, ticked, reopened, removed. Nothing is locked.
- **Start a plan.** A typed box ("What do you want to work on?", 1–4 weeks or the coach's choice) → the new `plan-draft` route → a draft to edit → "Start this plan" or "Try again with a note". The concept map (Clay's five groups plus Technique, Fretboard, Ear, Repertoire, Players; ~105 seeds with Lab presets, every preset checked against the vocabulary by a test) fills the box; anything not on the map is typed and gets a page by slug. The five plans from his notes are "Suggested starts" written by hand (`src/content/starts.ts`), copied into a draft on pick. "From your assessment" drafts from the vision statement. Paused plans resume where they were ("Keep my current plan").
- **The `plan-draft` prompt** (after the same-day "content and plans" recording): the idea is the same for every player; the profile steers only which songs, genres and tempos (about a third); songs are case studies with where it happens and what the player does there; plain titles, no repeating the player's goals back, no "your X goal", no cute names, only real players and recordings for the instrument; notation is tabs. The server validates every Lab preset and lesson id and caps sizes; the client converts the draft to a plan (`fromDraft.ts`): a song that matches a baseline transcription becomes a library lesson item, an unsure song a learn-by-ear item.
- **The weekly review** reads the running plan's current week (items, ticks, minutes counted) and applies proposals to it: extend = a copy of the week after itself, advance = tick and move on, swap_warmup = replace the named routine part or add a Lab item, emphasis = a note on the week, session_length = rescale the week's routines.
- **Dropped from the UI** with the old block screens: swap block, restore previous plan, module genre picker, the recheck card (rechecks return on "Done with this week" in phase 2), the plan start date and pin in Settings. `RecheckCard` and `ModuleGenre` stay in the tree, unused. The old `plan`/`previousPlan` fields stay in the store for the migration and are not written to any more. `applyBuild` (the AI curriculum) and the tap assessment now create a plan of weeks and start it; the one running is paused, not lost.
- **Concept pages, minimal.** `/concept/<slug>` shows the seed (title, group, one line, Lab chips opening the Lab inline, a vamp, library lessons that mention it) or, for anything typed, the title and "Not on the map yet"; "Add to this week" and "Plan a week on this". The coach-written, checked page with case studies is phase 2 (`docs/plans/under-the-hood.md`).
- **No in-render redirects.** The Plan face renders the Start screen itself when no plan runs, and the draft screen renders a card when there is no draft, because a `navigate()` during render raced the hash change after "Start this plan" and landed on the wrong screen.
- **Verified** with 19 test files / 123 tests (the concept seeds and starts against the vocabulary, refs and pages, counted time per item, routine scaling, the migration of Clay's plan, one active plan, the right turn logging a session, draft → plan), `tsc -b`, the build, and a Playwright smoke (`scripts/smoke/plans-smoke.cjs`): first load migrates, Start a plan, a suggested start to a draft, the week editor (rename, add from the sheet, tap-to-edit the week title), start, the Plan face, Today with the anything box and the week, a routine part running in the Lab, a concept page adding itself, a typed goal drafting through a stubbed route, Home, Settings, Progress, a phone width with no overflow. The live `plan-draft` route has not been called with a real key from here.

## Dec 15 (late): the first live draft, "module", and reading the coach's answer ourselves

**The first live plan draft failed, twice.** Clay typed a goal, pressed Draft it, waited 30–60 s and
got "Unexpected AI error (AnthropicError: failed to parse structured output: SyntaxError:
Unterminated string in JSON at position 1404)". The answer had hit `max_tokens` (9000; thinking
counts inside it, and a four-module draft is 6–10k tokens of JSON on its own). The SDK's `parse()`
throws on the half-written JSON before the code can look at `stop_reason`, so the `max_tokens`
branch in `ask()` was dead code, the error read like a parse bug, and the client's automatic retry
ran the same doomed call again.

What changed in `api/_lib/claude.ts`:
- `ask()` streams (`messages.stream().finalMessage()`); the SDK's request timeout then covers only
  the connection, not a long answer. The function already allows 300 s.
- The output format goes to the API as a plain JSON schema, without the SDK's parser, and
  `readStructured()` reads the finished message: stop reason first (`max_tokens` → "ran out of room,
  ask for fewer modules", not retryable; `refusal` → 422), then JSON, then the zod schema. Pure and
  unit-tested (`api/_lib/claude.test.ts`); `askWeb` uses the same reader.
- The draft's budget is 32k tokens; the waiting copy says "about a minute, sometimes two".
Not verified live: there is no key in the build environment. Clay will try the same sentence again.

**"Module", not "week".** Clay, twice (picker and recording): "just say module… I like module", with
"a progress bar of how far you've made it in those". Every word the player reads now says module;
the Plan face shows modules done over modules in the plan. The code keeps `weeks`, `Week`,
`addWeek`… and the coach's JSON array is still `weeks` (the prompt says so in one line): renaming
the model would touch the store, the migration and every test for no behaviour. Migrated block
titles read "Title · 2 of 3" instead of "Title · week 2".

**"Change what it opens" in the item menu.** Clay found Move up / Move down / Remove and concluded he
could not change an item's concept. He could (open the item, Change next to "Opens:"), so the
problem was discoverability; the menu entry opens the same picker.

**Titles name the specific thing.** Clay: "It just says diminished sound… E diminished seven". The
draft prompt now asks for the key, chord or shape in a title. The suggested starts already do.

## Dec 18: the Lab in all twelve keys, and a loop that holds its chords

**Twelve keys above every Lab frame.** Clay, testing the diminished start: "The thing about the Lab
is, it's not a chord. It's a chord shape. You should be able to play everything in all 12 keys."
The Lab always had a Root select inside its own controls and a `move=c4` cycle, but on a phone,
inside a plan item, neither reads as "play this in F♯". `LabKeys` (`src/components/LabKeys.tsx`)
puts the twelve keys as chips above the frame on the Lab page and the exercise page, plus a
"Cycle 4ths" chip for chords and arpeggios. A tap sets the frame's hash (`root=F%23&move=…`); the
Lab already re-applies a preset on `hashchange` and merges it over the URL's preset, so the key
changes in place with no reload, and the click, the counted time and the Lab's own state carry on.
The hash carries both the key and the cycle setting every time, because the Lab merges the original
query underneath it (a hash with only `move` would put the root back). The plan item is not
rewritten: the chips are a view, and the item keeps the key it was written in. Technique drills
have no key and show no row.

**The loop holds its chords.** Clay: "The loop still sounds bad. On the chords, at least on the
loop, those need to be at least sustained notes." The vamp used to stab a triangle chord on beats
1 and 3 for under a second and a sine bass for under two. Now, on beat 1, the bass and every voice
start together and hold for the bar: 30 ms in, flat, a short release before the next bar; a
low-pass at four times the fundamental takes the buzz off the triangle; voices sit at 0.05, the
bass at 0.2. The click is unchanged. Everything runs through one master gain so Stop fades a held
chord in 80 ms instead of letting it ring to the end of its bar. Not heard from here (the build
environment has no speakers): Clay's ear decides whether it is right.

## Dec 18: the health route checks the key for real

Clay's Anthropic key carries an expiry and the Console started emailing him about it. Until now
`health` said `ai: true` whenever a key was *set*, so an expired key would have looked healthy
while every coach call failed. `keyCheck()` in `api/_lib/claude.ts` now asks Anthropic with a
free call (`models.retrieve`, no tokens) and the route adds `key: ok | invalid | unreachable |
missing` with a `detail`. Only an authentication or permission error condemns the key; a rate
limit means it works; connection or server trouble judges nothing (`classifyKeyError`, tested).
Cached per warm instance, ten minutes for a good answer and one for a bad one, so page loads do
not hammer Anthropic. Settings says plainly when the key is dead and what to do; the auth error
from any coach call says the same. The swap itself is Clay's: new key in the Console, replace
`ANTHROPIC_API_KEY` in Vercel, redeploy. The key never passes through chat or the repo.

Same day, after the swap: `health` also returns `build`, the short commit Vercel deployed (its own
`VERCEL_GIT_COMMIT_SHA`). A changed environment variable reaches the app only through a fresh
deployment, and from outside there was no way to tell whether one had happened: `key: "ok"` on the
old instance only proved the old key was still alive. Now a redeploy is visible as a new `build`,
and a push of a real commit is the way this session forces one.

## Dec 18 (evening): the session tests the live site, with the passcode as a bearer token

Clay wants the lesson workflow and the coach's content proven to work, not unit-tested. No session
has ever been able to call Anthropic from the cloud container: an Anthropic key cannot be stored as
a network secret there, and a plain env var would be readable by every command in the session. So
the test target is the **deployed site itself**, the same path the phone takes, with Clay's real
key and Vercel's real timeouts. The passcode is stored as a network secret on the Clay-camfield
cloud environment; the proxy adds it as `Authorization: Bearer …` to requests to the live host and
nothing else, and no file or chat message carries it. `checkPasscode` therefore accepts that header
as well as the app's own `x-passcode` (tested in `http.test.ts`). The app keeps sending `x-passcode`.
Same-day note: the passcode was typed into the chat once while setting this up; it should be
rotated in Vercel (and in the app and the secret) after the testing pass.

## Dec 18 (night): the concept page is the MVP module, written in six layers

Clay's two Dec 18 recordings (`docs/plans/mvp-module.md`) made the MVP concrete: every module is
one concept, built from the ground up in layers anyone can skip, the same for every player, with
the player's genres steering only which use cases and recordings lead. Step 1 built the page.

- **Stored, not regenerated.** A page is written on first open and kept in a `concepts` slice
  (slug → page, when each layer was written, which layers the player folded away). Any layer can
  be rewritten alone with a note; the coach is sent the page as it stands so the new layer fits
  and does not repeat recordings. A page never rewrites itself.
- **Five layers from the coach, one placeholder.** `concept` route, one call, ~45 s live:
  head (one sentence and 3–6 bullets), shapes (Lab presets), uses (comping progressions the vamp
  loops, with genre), cases (recordings with *where* and `how`), backing (a full form with a
  task). Licks (layer 3) wait for the tab renderer and the page says so in one line.
- **Everything checked before it is stored**, on the server (`cleanConceptWrite`, tested): Lab
  presets against the vocabulary, progressions as chord symbols one bar per "|" with at most two
  chords a bar, tempos 40–200, sizes capped, duplicate recordings dropped; and again on load
  (`normConcept`), because the store trusts nothing.
- **Case studies open the right place**: a recording that matches a library transcription opens
  the lesson ("Open the tabs"); `how: transcription` opens the song page's in-app video search
  ("Find the video"); `how: ear` opens the ear page ("By ear").
- **Skip is a fold, remembered per concept.** Clay: "anyone can skip these at any point". The
  layer nav at the top dims a folded layer; nothing is deleted.
- **Fallbacks.** With the AI off the seed's presets stand in for layer 1 and the page says the
  coach writes it once the AI is set up; a page whose coach-written shapes came back empty also
  shows the seed's presets. "Not on the map yet" is gone: any slug gets a page.
- **Not merged yet:** the plan's "module" (a week of items) and the concept page are still two
  things; the recommendation to make them one is in `docs/open-questions.md` for Clay.
- The inline Lab (concept page, ear guide) gained the twelve-key row from Dec 18.


## Dec 18 (late): a module is one concept page

Clay, asked the naming question from `docs/plans/mvp-module.md`: **"Yes, merge them."** Before
this a plan's module was a list of items and a concept page a separate screen; now a module *is* a
concept, and its items are only what sits on top of the page for this player.

- **`Week.concept`** (a slug) is the module's concept page. The six layers are not copied into the
  plan: the page is stored once in `concepts` and every module that names it shows the same page
  (the same for every player, as he dictated). A module's `items` keep their job for what is
  his alone: one routine for one sitting, a song or lesson to learn fully, a listen pick, a
  done-when note. The code's field stays `weeks`; the word the player reads stays "module".
- **Old plans migrate themselves.** A saved module with no `concept` field takes the slug of its
  first concept item and drops that item during `normalize`; a module saved with `concept: null`
  stays without one (the player cleared it). The hand-written starters build the same way
  (`withConcepts`); the two modules that had no concept item ("ii–V–I · on a tune", "Chord melody ·
  your arrangement") were given one by hand.
- **The coach writes one concept per module** (`plan-draft` schema and prompt) and no concept or
  lab items, because the page has the shapes; a second concept may still be an item when a module
  truly needs two. Verified live after the deploy: three modules, each with a concept and four
  items (routine, song or lesson, listen, done-when), 24 s.
- **One card for the module's face.** `ModuleConcept` on Today, the Plan face, the module editor
  and the draft: the concept's name and first line, six layer chips that open the page at that
  layer (`/concept/<slug>?layer=<id>`), the minutes counted on the page. The editor gets a
  Concept field: type any concept on guitar (any slug gets a page) or pick from the map, or none.
- **The page knows when it is the module.** "Your module" sits under the title with the module's
  items and "Done with this module"; a module with no concept yet gets "Make this the module's
  concept" (which also drops a duplicate concept item). Module minutes now include time on the
  page (`weekMinutes`).
- Not changed on purpose: the plan editor's item kinds (a concept item still exists for a second
  concept); the page's own words are still rewritten with a note rather than edited inline (open
  question).

## Dec 18 (v0.2, milestone 1): code is the source of truth for every musical fact

Clay's v0.2 brief (`docs/AUDIT-v0.2.md`): v0.1's content did not hold up, because facts came from
the model's memory. From here nothing on screen may state a musical fact the engine did not
compute or a creator did not say in their own words.

- **`src/theory/`** is pure functions with tests: notes with spelling kept (A♭ ≠ G♯ as a note,
  same pitch class), intervals by letter and semitone, chords spelled from a symbol through a
  degree formula so each tone keeps its letter (B°7 = B D F A♭; the ♭♭7 of B is A♭), scales by the
  Lab's own ids so "Open in Lab" maps one to one, `degreeOf(note, chord)` ("13", "♭9", "11"),
  transposition to all twelve keys in Lab spellings, the fretboard (string and fret to pitch,
  positions, span, playability, rhythm adds up) and the Diminished facts (`diminishedFor('G7')` →
  B°7, the four equivalents, rootless 7♭9, half-whole and its whole-half twin, the map of a
  progression's V7s to their °7s).
- **Two spellings.** Strict letter spelling is kept (F°7 = F A♭ C♭ E𝄫) and the display respells
  double accidentals and C♭/F♭/B♯/E♯ (F A♭ B D), because that is how a guitarist reads a chord.
  `chordNotes(chord, strict)` picks.
- **Tension names depend on the chord kind.** Over a dominant 1→♭9, 3→♯9, 6→♯11, 8→♭13; over a
  minor 6→♭5 and 8→♭13; over a major 8→♯5 and 10→♭7. Chord tones always use the chord's own name
  (B°7's A♭ is "°7"). These are conventions, written down in `degrees.ts` so they can be changed
  in one place.
- **The vamp parser (`src/lib/vamp.ts`) is not yet on the engine.** It has its own interval table
  for voicing; moving it onto `parseChord` is a later cleanup, noted in the audit.
- The brief's required cases are tests: B over D7 = 13, G over Dm7 = 11, G7♭9 without its root =
  B°7 = A♭°7 = D°7 = F°7, C♯°7 = rootless A7♭9, G half-whole = A♭ whole-half.

## Dec 18 (v0.2, milestone 2): licks are data, generated offline and checked by code

- **Content is data.** `src/content/generated/diminished.json` holds the Diminished demos and
  licks: tab notes, the chord frame, the computed analysis of every note by degree, the summary
  line, jobs and level (all computed), and two lines of words (title, takeaway, technique) the
  coach wrote from the computed facts only. No player triggers an AI call; everyone sees the same
  checked lesson. A test re-validates the committed JSON on every run, so a lick that stops
  passing (the rules tightened, say) fails the build rather than reaching the screen.
- **The gate** (`src/theory/licks.ts`, tested): over a V7 every note is a chord tone or in that
  dominant's half-whole scale and a ♭9 sounds; the first note over the target chord is one of its
  tones on beat 1 or 3 and the last note of the lick is a chord tone of what is under it; span
  ≤ 5 in position, frets 0–17, no jump of more than three strings; rhythm fits the bars. Over a
  non-dominant chord a note may be a chord tone, in C major, or a short (≤ ½ beat) approach note
  resolving by half step. A bend is judged by its fretted and its sounding pitch.
- **The coach is handed computed facts, not asked for theory**: the rule, the °7, the half-whole
  scale, and a fret map of every allowed note in two windows (marked °7 tone / Cmaj7 tone). That
  map is why the first run passed 13 of 13 first time with no repairs; the fret numbers were real
  positions. Repair (up to three tries, the failing checks named) and drop are built but were not
  needed.
- **What the gate cannot see, the script steers:** the first run kept one idea three times and
  no gospel or blues lines. Each round now asks for the styles with the fewest kept licks, lists
  the kept lines ("title (style): summary; jobs") so the coach varies the idea, and drops repeated
  titles. The second run covered all seven styles with distinct lines.
- **Where it runs.** The generator is a passcode-protected route in the one Vercel function (the
  key stays in Vercel); `npm run generate:licks -- diminished` calls it, re-validates locally,
  writes the JSON and logs the pass rate. From this session the request goes through the proxy
  that holds the passcode (`NODE_USE_ENV_PROXY=1`); on Clay's machine `PASS` in the environment.
- **`.js` specifiers, not `.ts`.** Vercel compiles each TypeScript file on its own and keeps the
  import specifier, so `.ts` specifiers made the whole function fail to load (every route 500 for
  a few minutes). The engine imports with `.js` like the API does; a small Node resolve hook maps
  `.js` to `.ts` so the offline script can run the sources directly.
- **Explain facts** include each note's length and technique mark, so a technique line never says
  "slide" where the tab says hammer.

## Dec 18 (v0.2, milestone 3): the lesson is six steps, drawn from data

- **Two tiers on a concept page.** A slug with a generated, checked lesson (`src/content/concepts/`,
  only `diminished` so far) renders the brief's 0–5 shape; every other slug shows the Lab shapes
  the seed map knows and one line saying the lesson is not written yet. The live `/api/concept`
  writer, its prompts, schemas and the `concepts` store slice are deleted, not hidden: a page that
  writes itself from memory is exactly what the brief forbids. The route list is shorter by one.
- **Everything on the page is computed or quoted.** The rule's diagram (G7♭9 over B°7, shared
  notes lit, the dropped root struck through), the why box, every key's °7 and its notes, the Lab
  presets, the degree under every tab note, the Satin Doll map and the backing loop all come from
  `src/theory/`; the only prose is the lesson's rule line, the licks' titles, takeaways and
  technique notes (written from computed facts at generation time), and fixed captions.
- **Step 4 is a placeholder until milestone 4.** It says creator moments arrive with the next
  build and claims nothing about any recording.
- **Tab is SVG at natural size and pans sideways on a phone.** Scaling a two-bar tab to 375 px
  made the fret numbers unreadable; a horizontal pan inside the card is how every tab app does it
  and the one case where the "no nested scroll boxes" rule gives way.
- **Playback** is the vamp synth's voices for the chords plus a plucked tone for the line (bends
  glide up), count-in, loop, 0.5×/0.75×/full. The engine reports the beat for the playhead and
  signals the end of playback separately, so a count-in (no beat yet) is not mistaken for "stopped".
- **Progress is per step, remembered.** `lesson[slug] = {done, skipped, hiddenMoments}`; the module
  card's chips and the page's bar read the same state. Skipped counts toward the bar (the brief:
  nothing is ever incomplete).

## Dec 18–19 (v0.2, milestone 4): creator moments come from creators' words, through the Data API

- **What the finder reads.** Trusted channels (`src/content/channels.json`, seeded with Chase
  Maddox, Open Studio and Jens Larsen, marked unconfirmed until Clay says so) → `channels.list`
  by handle → the uploads playlist → `playlistItems.list` → `videos.list` for title, description,
  length and `status.embeddable`. Chapters are only the timestamp lines in a description. Never
  `search.list`, never audio, video, frames or captions.
- **The coach sees text, and its quotes are checked.** It is handed titles, descriptions and
  chapter lists and asked which chapters are about the concept, with tags from a fixed list and a
  verbatim quote. Code keeps a quote only if it is a run of the creator's own text (title, chapter
  or description); otherwise the claim is the chapter title itself. The script re-checks every
  moment against the candidate text it came from before writing the JSON, the same way licks are
  re-validated.
- **No key, no moments; no scraping around it.** `YOUTUBE_API_KEY` is not set in Vercel, so the
  first run stopped with a message instead of writing anything. A fallback that read the public
  watch pages was tried and dropped: YouTube answers automated page reads with a bot check, and
  working around that is not the app's business. The brief names the Data API; that is the path.
  Step 4 says plainly that no moments have been found yet.
- **Step 4 plays the chapter in-app.** The same YouTube player, A–B loop and transport as the
  song pages, cued to the chapter's start and end at 0.5×, 0.75× or full; a credit line with the
  creator and video title and a small link to the original; 👎 hides a moment locally.
- **A `tag` mode re-runs only the coach** over candidates saved from a scan, so tag rules can be
  tuned without reading YouTube again.
- **First run (Dec 19, key in Vercel):** 600 uploads read, 71 with chapters, 34 mention the
  concept, 24 handed to the coach, 10 picks, 10 kept, none rejected, 19 s. Six are "direct" (the
  chapter title itself names the concept), four "related" (a whole short video whose title does,
  or a chapter whose description line does). Open Studio gave one; its descriptions rarely carry
  chapters. The moments JSON is committed and a test keeps it to trusted channels, real ranges and
  creator words.

