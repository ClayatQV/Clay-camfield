# Open questions from Clay's first review (Nov 19)

Things from the review that need a decision or a design conversation before building. Easy, clear fixes from the same review were made directly (see the commit "Review fixes from Clay's first run").

## Assessment and algorithm
1. **How long is long enough?** Clay: "it needs to be as long as it can be, or as short as it can be, but still long enough to get everything." Budget is now 22 + 12 + 9 screens (about 8 minutes). Do we let the coach keep going past that when it still has real gaps in its picture, with a hard cap (say 12 minutes)? Or hold the line and accept a less complete first picture, refined by practice data later?
2. **Know → apply → fluid per skill.** The rules now ask for this ladder explicitly. Should every area get all three steps (longer, more accurate) or only the areas that matter for this player's vision (shorter)?
3. **Skill map presentation.** Clay didn't like per-skill labels like "at tempo" and "can teach it" showing up when they weren't asked. Levels are now evidence-only. Open: does he want per-skill levels at all, or one overall picture per area ("chords: strong; applying harmony while improvising: the gap")? Or both, with the detail folded away?
4. **Player personality types.** Clay's favorite part was the type ("Soul-Jazz Melodic Pro"). He wants it to be more like a real personality test (Enneagram / Working Genius / StrengthsFinder) with named types and a write-up that says what you're good at, where you want to be, how to get there — not a restatement of answers. Needs a workshop: what are the types? What dimensions define them (melody-first vs harmony-first, feel vs technique, groove vs lead, explorer vs master, …)?
5. **Influences with autocomplete.** He wants to type influences and have names pop up (like a search), top 3–10, and for the coach to also suggest players he hasn't heard of. The free-text version is in; autocomplete needs a data source (an artist database or an AI lookup per keystroke). Worth it now or later?
6. **Experience and learning habits.** Now asked (toured / sessions / taught / church; lessons / YouTube / transcriptions / books; routine or not). Does this need its own short block, or is a few questions in Skills enough?
7. **"Not boxing players into a genre."** The single "what do you mostly play" question is gone; genres come ranked (up to 5, with Other typed). Is 5 enough, or should the rank be up to 10?

## Results and the plan
8. **Don't assume what to work on first.** The coach now asks "what's inspiring you right now, what do you want to work on first?" and the curriculum leads with it. Open: how much should the coach push back when what inspires you skips a real gap (e.g. wanting altered licks before chord tones)? Mention it, offer it as an optional module, or stay quiet?
9. **Module length in days, not just weeks.** Clay: "a week could be days." Options: keep 1–3 weeks (simple), or allow 3–21 days per module, or make a module "until done when is met." Which?
10. **"Done when" wording.** He didn't like it ("four original diminished licks memorized" felt weird). Keep done-when checks but phrase them as things you can hear yourself do? Replace with "you'll know it's working when…"? Drop them?
11. **Build page as its own mini-assessment.** The bigger idea: not just keep/swap/drop the coach's modules, but a builder where you choose what kinds of practice you want (technique drills, triads daily, transcriptions), minutes per kind, days per week per kind (e.g. drills 5 days, a song 2 days), and the coach fills the specifics. This is a real design piece; sketch it together before building.
12. **Specific videos, not YouTube searches.** *(Nov 22: in-app video search with a tabs-on-screen ranking, chosen videos saved per song; the AI judge of results and a YouTube Data API key are still open.)* Clay set the standard with three baseline videos (now in the app as approved lessons and in `api/_lib/transcriptions.ts`): Rens Warnar Music "Kid Charlemagne Solo with TAB", DW Scores "Satin Doll by Joe Pass - Transcription (w/Tabs)", François Leduc "Over the Rainbow - Ted Greene (Transcription)". The rule: the full recording or solo with tabs or notation on screen, synced to the audio, free. Module songs that match the library now link straight to the lesson page (video + looper); the coach marks each song as "transcription" or "by ear" and suggests an alternative with the same lesson value when a named piece has no such video (e.g. Eric Gales' Blackbird from an interview). Open: growing the library beyond three (hand-curated by Clay, or a YouTube Data API search with the AI judging "tabs on screen" and Clay approving in the Lessons review queue). Also: Spotify links should land on the artist/album page, which needs Spotify's API for IDs.
13. **Transcriptions as the core material.** "We gotta be able to learn stuff note for note." Beyond linking videos: do we build our own tabs/notation viewer synced to the video (the Kid Charlemagne bar map is a start), or lean on YouTube videos with tab on screen plus the A–B looper?
14. **Practice page flow.** *(Built Nov 21: guided mode, one part at a time, timers on demand, Lab inline; List mode kept.)* Original note: Clay wants it sequential (warm-up 1 → warm-up 2 → concept → application) without leaving the page, timers that start when you say so, and the Lab in view without losing your place. Drills now open inline; the timer already carries across pages. Open: a true step-by-step "guided session" mode (one part at a time, Next button, auto-advance at time) versus the current card list?
15. **Session length beyond 30/60.** *(Built Nov 21: Short / Full computed from the plan.)* Original note: Any minutes can be set on the Build page and parts scale, but the Practice toggle still shows 30/60. Replace the toggle with the plan's own length and a "short day" option?

## Product
16. **Gig setlist learning.** *(Built Dec 3 as the Gig tab: setlists, number charts, lyric sheets, in-app videos, coach-drafted charts. Open: drag-to-reorder and drag-a-chord editing, one-PDF export of a set, Spotify links, building charts from chord videos.)* Import a Spotify playlist or a setlist and get help learning 40 songs fast (charts, keys, forms, the tricky parts). A separate feature; where does it sit on the roadmap?
17. **Free assessment as the front door.** Free assessment + profile online, "Build your practice routine," one free week or module, then pay. Shapes what needs accounts and payments. When?
18. **Speed.** Questions arrive in 6–13 s batches. Prefetching the next batch while the player answers isn't possible when questions depend on answers, but the coach could prepare two alternative next screens (yes-branch / no-branch) for yes/no questions. Worth the extra cost (roughly double per call)?
19. **Taste beyond artists.** He wants the taste profile to open doors: albums, not just artists (done), and recommendations he wouldn't find himself. How far should the coach go off his known names?
20. **Learn-by-ear guide when no transcription exists** *(First version built Nov 21 at `#/ear`; open: should every "ear" song get a guide automatically when the module is built, and when do we add audio-assisted drafts?)* (test case: Eric Gales' Blackbird, from an interview).** The coach cannot hear audio, so the honest version is: identify the underlying song (Blackbird), teach its skeleton from the original (form, key, the tenths), have the player mark section starts in the video, loop each section slowed with the Lab showing the chord tones, and give "what to listen for" per section as hypotheses. Later: an uploaded audio file through pitch detection and stem separation gives a rough draft to correct (works best on solo guitar). Decide: build the by-ear mode now as the fallback for every "ear" song, or wait until the library is bigger?

## To add (not yet started)
21. **Genre emphasis per module (Clay, Nov 22).** *(Built Nov 22.)* Two different things, decided:
    - **Listening: up to two genres per module**, for diversity. The listening picks for that stretch of weeks (Home "listen this week", Plan, Results) draw from both, with the overall taste profile as the fallback when a module has none.
    - **Material: one genre emphasis per module.** The coach recommends a genre for the module (e.g. a ♭9 module recommends blues for this player), but a **genre drop-down on the module** lets the player hear the same idea in any genre: pick "gospel" and the coach swaps in a use case of the ♭9 sound in gospel, and the transcription song changes with it. The concept stays, the vehicle changes.
    - **Reroll on any song.** If the player doesn't like the song chosen for the transcription, a "Pick a new song" button asks the coach for another in the same genre that teaches the same idea, keeping what they've already rejected out.
    - **Decided: a genre change touches only the songs.** The concept (a dominant ♭9, a diminished ♭9 sound), the warm-ups and the done-when checks stay as they are; only the application songs and their transcription videos change, because the same ♭9 sound lives in gospel, R&B, jazz, country, fusion and funk. If the student isn't inspired by the chosen song, "Pick a new song" regenerates a different transcription video for the same idea in the same genre.
    - Build notes: `emphasis` (one genre) and `listening` (up to two genres) become fields on the module; the module writer, Swap and Add take them as hard constraints; the genre drop-down and the reroll call the single-module route for songs only, with the concept, the genre and the rejected titles; rerolled songs that match the transcription library link straight to the lesson. Lab warm-ups stay neutral.

## Built Nov 25 (from the Nov 25 review)
- Practice page: any length, exercise pages, no inline Lab, no Why lines, Share/Copy, self-filling log with tempo. Guided kept as a Settings option.
- Activity log on the device; weekly coach review with accept/veto and memory; end-of-module re-checks; vamp loops for concepts.
- Still open: a microphone level meter as a "sound was happening" signal (no transcription); audio-assisted transcription drafts; growing the video library; the AI judge for "tabs on screen".
- Lab (Clay, Nov 25): hybrid arpeggio shapes and player-made shapes (choose the notes yourself, keep them), plus a scale overlay next to each chord's arpeggio. The slider and the arpeggio overlay are in; shapes are the next step.

## Gig tab, open after the Dec 2–3 passes
- Drag-to-reorder songs and drag-a-chord editing (arrows and click-to-place today).
- A chord line per lyric line when the section's bars are known but no chords have been placed (today the bars row sits above the section's lyrics; "Place chords" refines).
- Private playlists (needs Spotify / Apple sign-in), Tidal and Amazon Music links.
- A YouTube Data API key for steadier video and playlist reads; the public-page readers work but can change under us (it already happened once, Dec 3: the playlist page changed layout; fixed, with the RSS feed as a safety net).
- Video titles that run "Title - Artist" with an unrelated channel name (e.g. "I Want You Back - The Jackson 5" on a fan channel) still land artist-first; fix in the editor, or we add a Deezer lookup to confirm which half is the artist.
- Setlist timing (durations from the import are read but not yet shown as a running total).

## Charts from the recording (Dec 8)
- **Tab-audio capture needs a live try in Clay's Chrome.** The file-upload path is verified end to end in headless Chromium; the "Listen to the video here" share dialog can't be automated. Check: the dialog offers this tab, "Also share tab audio" is ticked, the YouTube player keeps playing, Stop writes the chart.
- **Where the recording comes from when there is no file.** Tab capture records in real time (a 4-minute song takes 4 minutes). Is that acceptable, or does Clay want a faster route (he owns the records; dropping the file in is instant)?
- **12/8 and shuffle feels.** The tracker can lock onto 4/3 of the pulse; the chord-based check catches it when the chords are steady. On free-timed ballads the meter may read 3/4 wrongly. Add a "the feel is 4 / 3 / 12/8" switch on the result, or leave it to the cross-check?
- **Colours the model cannot hear.** 9ths, 11ths (Clay's 5 11), 13ths, slash chords and alterations are not in the model's vocabulary; they must come from published charts, other versions and the coach (next task). Should the heard chart mark bars where the model's confidence was low, so the coach knows where to look hardest?
- **The chart UI itself.** Clay: the chart section "is just pretty bad in general" and needs refining; he offered direct feedback or an interview. Not started; waiting for his notes.
- **Parked note from Clay (Dec 8): "amp desktop app testing cloud".** Stored for context at his request; no action yet.

## Dec 14 pass (video, scroll boxes, gig sheet, cross-check)
- **"Clean up the feature case on the gig sheet."** Read as "feature set" (the leftovers: drag-reorder, chords per lyric line, timing, print the set, the fan-channel title fix). If Clay meant something else by "case" (the capitalisation of section names? a case of features he had in mind?), say which.
- **The cross-check has not been run live.** No API key or passcode here. First real run: open a song that has been listened to (or has a chart), Edit → "Cross-check against published charts", wait two to three minutes, read the summary, sources and doubts, then "Use this chart". Things to check: did it actually read pages (the card says "Read N pages"), did it keep the recording's bar count, are the doubts the bars that are really in question, and does the "?" on the sheet match. If the card says "From memory: the web tools were unavailable", the account needs web search enabled.
- **Cost and time per cross-check.** Roughly one to two minutes of reading and a few hundred thousand input tokens a song (page reads are the bulk); on the order of a dollar a song at Opus 5.5 rates, more with many fetches. It runs one song at a time from the button; "Draft charts for N songs" does not cross-check. Should it, with a confirmation?
- **Should the cross-check run by itself after a listen?** Today it is a separate button so the player sees what it rests on. Could chain automatically (listen → check) if Clay prefers.
- **Doubts after edits.** A doubt is pinned to a section label and bar number; editing the bars of that section can leave the "?" on the wrong bar until the next cross-check. Clear doubts on edit, or keep them as a reminder?
- **Big mode on phones.** Verified at desktop size in headless Chromium; needs a look on Clay's phone (the transport row wraps; the marks are chips).
- **The setlist drag on touch.** Verified with a mouse in headless Chromium (pointer events are shared); a finger drag on a phone needs a try (the handle sets `touch-action: none`, the rows `pan-y`).
- **A YouTube Data API key** (unchanged): the public-page readers still work, and fan-channel titles are now settled with Deezer, but a key would make video and playlist reads steadier.

## Dec 15 pass (chime, one Practice tab, counted time) and what Clay answered
- **Wording.** Clay: "a lot of just AI slop wording around on the website. I'll probably have to go through and tell you exactly what's good and what's not." Only the Lessons header changed ("Library"). Waiting for his list: screen by screen in a Plaud, or a note with the lines he dislikes.
- **Ten counted minutes make a practice day.** Chosen for the streak and the week strip; Clay set the five-minute idle rule but not this threshold. Five? Fifteen? Any time at all?
- **Exercise pages and the timers.** Counted time on an exercise page and a logged session for the same stretch are reconciled (the session counts only beyond the counted exercise time). When the plan redesign removes the start/stop buttons, the finish card's minutes and tempo per part go with them. Is the tempo reached per part still wanted, and from where (the Lab's click already reports it)?
- **Plans you pick** (his answers): the first plan should come from a typed goal, or from "five different lesson plans… concept based", with a practice phase where you build your own routine while the app keeps suggesting one from your taste and goals; everything editable; a year-long plan or a one-week case study; "instead of this strict practice routine for the next 17 weeks, because I kind of hate that". Proposal to agree before building: a plan is a list of weeks, each week a list of items (a concept page, a song, a lick set, a listen), with add, reorder, extend a week and "pivot to this gig song"; the coach drafts one from the goal or the assessment and the player edits it; nothing is scheduled to the day unless the player wants it. Which five starting plans? Candidates from his notes: diminished, ii–V language, chord melody, Benson phrasing, Wes arpeggios. Sketched in `docs/plans/plan-editor.md` (Dec 15); Clay's reply to the sketch: "I want every point of the plans to be customizable… if the AI makes it and it's 70% there you can switch things in and out and make it perfect for you." Then: "It should be able to go into any concept, theory or technique I could ever want to on guitar. Think of your major groups like theory, harmony, rhythm, melody, solos." and "The ability for my practice routine to take a right-hand turn on the drop of a dime… frictionless so I can stay inspired." The sketch now has a concept map (his five groups plus Technique, Fretboard, Ear, Repertoire, Players), coach-written concept pages for anything, and a "practice anything" box on Today. Settled: the routine (each start brings its own, every part editable); the five starters become "Suggested starts". Open: the group names, weeks without dates (recommended), one active plan (recommended), licks source, whether the weekly review keeps running (recommended yes). Phase 1 built Dec 15 with the recommended defaults (weeks without dates and a per-plan nudge, one plan running at a time, the review keeps running on the week's items). Still his to change: the group names, and whether the unit is called a week or a step.
- **Concept pages.** His shape: "a quick lecture… very short, very concise, gives me the exact core concepts", then the scale and arpeggio in the Lab, then "a couple licks that are kind of offbeat… a picture of a tab, what it sounds like… maybe some chords, if there's the backing track… and then there's the transcription of it", a week per concept, days spent where he likes, "frictionless, liquid… fluent practicing always". Needs a tab renderer (the app has none) and a lick source: written by the coach and played back by the app (synthesised, checkable by ear), or found as transcription videos? Both cost; which first?
- **The assistant.** Lands with the plan editor ("build me a diminished week", "I'm learning Satin Doll for a gig"). Not before the plan model exists.
- **Assessment out of the menu.** Reachable from the Plan face, Settings and Home's card. Fine, or does it want a permanent spot on Home?
- **Chime default off.** If Clay wants it back: Settings → Session → Chime → On. It only sounds at the crossing now.

## Dec 15, from the "guitar-learning content and practice plans" recording (after phase 1)
- **Under the hood.** Clay: "do we need to go under the hood and rewire what things are pulling from?" The answer and the proposal (a concept library written once with case studies, researched with sources and checked, personalised on top at about a third) are in `docs/plans/under-the-hood.md`, with six interview questions. He offered to be interviewed on scope; ask them before building phase 2.
- **Case-study songs.** "Songs and listening aren't referring to diminished anything… I want literal case studies: a Charlie Parker blues, in this bar there is a specific diminished lick." The plan-draft prompt now asks for this (artist, where, what happens); the stored, checked version is phase 2.
- **Wording he flagged this time:** "Horn lines on guitar" listing guitarists and "Bird"; prose repeating his assessment back ("your Armstrong and Stevie phrasing goal", "jazz is the genre you know by ear but haven't played much"); "Diminished bite"; "Not feeling this block? Swap it" and "coach's pick"; "Eight modules towards your vision" ("maybe the vision's more for reference"). The old block/module screens are gone with phase 1; the module, songs and results prompts still need the same prose pass as the plan-draft prompt.
- **Weeks or steps?** "Maybe we don't even do weeks. Maybe there's just a certain amount of steps, or a suggested time… go at your own pace till you complete the whole thing." Built: weeks with no dates, done when he says, a per-plan reminder after N days. Open: the word. Rename "week" to "step" is a small change if he wants it.
- **A second AI engine for research** ("incorporate some sort of OpenAI… to cross-reference"): recommended instead a research pass with web sources plus a check pass on the same key (what the chart cross-check already does). His call.
- **Session length:** "it just scales with whatever time limit you choose… a 10-minute routine… a 12-hour routine." Built (routines scale to any length, parts keep their shares). The old 30/60 setting is gone from the screens.
- **The migrated plan.** His old nine-block plan is now a paused plan called "Six months, nine blocks" with 26 weeks, resting at the week he was on; the module weeks keep their old titles (including "Horn lines on guitar") until he renames them, one tap each. He can also just leave it paused and start from the map.

## Dec 15, from the "app testing" recording (evening, after phase 1 went live)

Clay tried phase 1 on his phone and recorded as he went. What he hit, what was done the same night,
and what is left for him to edit.

### Fixed the same night
- **The typed draft failed twice**: "Unexpected AI error… failed to parse structured output…
  unterminated string in JSON at position 1404", after 30–60 s, on "I want to seamlessly incorporate
  diminished sounds into my playing" with the module count on auto. Cause: the coach's answer hit its
  token budget (9000, with thinking counted inside it) and the SDK's parser threw on the half-written
  JSON before the stop reason was read, so the app showed a parse error and retried blindly. Now the
  budget is 32k, the call streams, the app reads the answer itself, and a cut-off answer says "ran
  out of room… ask for fewer modules" with no blind retry. Verified by unit tests only: there is no
  key in the build environment. **Clay: please try the same sentence again.**
- **"Suggestions are not starting up."** From the recording this looks like the same failure ("Try
  again with the note" on a suggested start's draft also calls the coach). If it was something else,
  say what you tapped.
- **"I can't change the concept" on an item.** You could (open the item, then Change next to
  "Opens:"), but not from the ⋮ menu. The menu now has "Change what it opens".
- **Week → module** everywhere the player reads, and a progress bar across modules on the Plan face.
- **Vague titles.** The draft prompt now requires the specific thing in a title ("E°7 arpeggio from
  the 3rd of C7", not "diminished arpeggios"). The suggested starts already name the key and shape.

### Answered in chat
- **Does time count on Today before I open a lesson?** No. Time counts only on a lesson, song,
  concept, Lab or exercise page; Today and the Plan face count nothing. The minutes you saw change
  were the ones you edited on the item and the time from the exercise page.

### Checklist for Clay (edit, strike, reorder; none of this is built yet)
1. ~~**Lab in all 12 keys.**~~ Built Dec 18: twelve key chips above every Lab frame (Lab page and
   exercise page), plus "Cycle 4ths" for chords and arpeggios; a tap re-keys the Lab in place. The
   item keeps the key it was written in; the chips are a view.
2. ~~**The loop's chords sound bad.**~~ Built Dec 18: the vamp holds the bass and the chord for the
   whole bar with a soft attack, a short release and a low-pass; Stop fades it. **Clay: listen and
   say whether it is right** (nobody here can hear it).
3. **The concept page in the order you gave**: skippable visual intro → theory → shapes (Lab) →
   about ten licks as the app's own tabs with a listen → songs and transcriptions. This is phase 2
   plus the tab renderer, and it needs the research-and-check pass in `docs/plans/under-the-hood.md`.
   Large.
4. **Library: search, "jump back into learning", recommend a song in a genre, and a Repertoire
   section** that logs what you have learned. Medium.
5. **Do the suggested starts really teach the idea?** You asked of the diminished start: "are these
   actually incorporating the diminished sound, or are these just things?" The Lab items are the
   sound itself (°7 from the 3rd, the half-whole scale, 7♭9 through the cycle). The song lines
   ("every dominant in the bridge takes the ♭9") were written from memory when the starts were
   built and have not been checked against the recordings. That check is the phase-2 research pass;
   until then, treat those lines as claims.
6. **The Practice tab walk-through.** "I might have to walk you through exactly what I want a
   practice tab to look like." Record it; nothing on Today or the routine page changes until then.
7. **Interview questions 5 and 6** (how much the assessment shapes a plan; the research engine):
   you said a Plaud on each is coming.

### Also from the recording
- The Bible app's reading plans as a reference for how following a plan should feel, and Open
  Studio (Peter Martin, Adam Maness) for how to teach a thing: both worth a look together before the
  concept page is designed.

## Dec 18: the Anthropic key is expiring (Console emails)

- **Clay's step, nobody else can do it:** make a new key in the Anthropic Console, replace
  `ANTHROPIC_API_KEY` in the Vercel project `ai-guitar-coach` (Settings → Environment Variables),
  redeploy, then delete the old key. Tell the session when it is done: `POST /api/health` now
  reports `key: "ok"` or `"invalid"` from a real check, so the swap can be confirmed from here.
  - Dec 18: done through the Vercel step (Clay: "Key is in Vercel"). He asked the session to drive
    his browser for it; a cloud session cannot reach his computer, and the key must not pass through
    chat anyway, so he did the clicks. The session pushed a commit to force the redeploy and checks
    `health` for `key: "ok"` on the new `build`. **Still to do: delete the old key in the Console.**

## Dec 18 (evening): the MVP recording and the live-test setup

- **Rotate `APP_PASSCODE`** after the live testing pass: it was typed into the chat once. New value
  in Vercel → redeploy → type it into the app's Assessment/Settings passcode field → update the
  "Practice Coach passcode" network secret on the Clay-camfield cloud environment.
- **Delete the old Anthropic key** in the Console (the new one is live and verified).
- **MVP scope (Plaud "12-18 Voice Memo: Guitar Coach MVP Scope"):** a guitar practice
  content-generating app: the Lab fretboards, the lessons it gives, the transcriptions, and practice
  accountability with analytics; dialed in for Clay first; the assessment is possibly not essential
  for the MVP. He wants the lesson workflow and the AI content functioning correctly before UI. A
  checklist from this is the next deliverable for him to edit.

## Dec 18 (night): after step 1 of the MVP module

- ~~**Module = concept?**~~ Clay, Dec 18: "Yes, merge them." Built the same night (DECISIONS,
  "a module is one concept page"): a module carries its concept, the page is the module, the
  items are what sits on top of it.
- ~~**Editing the page's words.**~~ Superseded by v0.2: the lesson is generated data checked by
  code; the words are regenerated with the licks, not edited in place.
- ~~**Licks (layer 3)**~~ v0.2: 10 licks + 3 demos per concept, tabs only (SVG), notation later.
- ~~**The page writes itself on first open**~~ v0.2: no AI call on open; the live writer is gone.
- **Rotate `APP_PASSCODE`** (typed into chat once today) and **delete the old Anthropic key**:
  both still to do.

## Dec 18 (v0.2, after milestone 3)

- **Trusted channels** for milestone 4: Chase Maddox, Open Studio, Jens Larsen are the seed.
  Confirm, add or strike before the moment finder runs.
- **`YOUTUBE_API_KEY`** is not set in Vercel (health says `youtube: false`). Milestone 4 is built
  and waits on it: a Google Cloud project with the YouTube Data API v3 enabled, an API key
  restricted to that API, pasted into Vercel → redeploy → `npm run find:moments -- diminished`.
  Reading the public pages instead was tried and dropped (bot check; not the design).
- **The tab pans sideways** on a phone at natural size instead of shrinking to fit. Say if you would
  rather see two bars stacked.
- **Lick playback tone**: the plucked synth is a first pass; say if it needs to be rounder or
  brighter, or if you want the chords off by default.

