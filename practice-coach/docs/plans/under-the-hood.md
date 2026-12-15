# Under the hood: where the coach's content comes from, and what to change (Dec 15)

Clay's question, from his Dec 15 recording ("Customer Consultation: guitar-learning content and
practice plans"): *"Do we need to redo the infrastructure? Am I changing just features on the site?
Do we need to go look a little bit more under the hood and revamp what things are pulling from?"*
His examples: a module called "Horn lines on guitar" that lists Grant Green, Pat Martino and
"Bird"; prose that repeats his own assessment back at him ("your Armstrong and Stevie phrasing
goal"); songs and listening picks that are "just songs in that genre," not case studies of the idea
("a Charlie Parker blues where in this bar there is a specific diminished lick"); "Diminished bite"
as a title; 30/60-minute sessions instead of any length; "week one" routines instead of "the
diminished routine."

## How it works today (facts)

- **There is no content database.** Every plan, module, song pick, listen pick and done-when check
  is written fresh by the model (`claude-opus-5-5`) on each request, from a prompt. The only authored
  content is: 7 library lessons (hand-checked videos), 3 baseline transcriptions, the Fretboard Lab
  vocabulary (scales, chord types, voicings, moves), a genre list, and the gig set.
- **The assessment steers everything.** The module prompts send the whole assessment result
  (profile, vision, gaps, taste) and ask for modules "towards the vision," in the player's terms.
  That is why the prose over-personalises and why a module gets titled after his goal
  ("horn lines") while listing guitarists: the model is pattern-matching the request, not teaching
  from a stable page.
- **Songs come from the model's memory, filtered by genre.** The song prompt asks for recordings in
  the player's genres that fit the module; nothing asks for *where in the song the idea happens*.
  So they are plausible songs, not case studies.
- **Nothing is checked after writing** except Lab presets (validated against the vocabulary) and
  lesson ids. There is no second pass that asks "is Grant Green a horn player?"
- The chart cross-check (Dec 14) is the one place the app does research with sources: Claude with
  web search reads published charts and reconciles them. That machinery exists and can be reused.

## The answer: yes, one real change under the hood, not a rebuild

The site's structure is fine (one API function, prompts, the Dec 15 plan model). What needs to
change is **what a plan is built from**: from "generate everything per request from the assessment"
to **a concept library the app builds once, checks, and keeps, with the player's profile layered on
top (Clay's "30%")**.

1. **A concept page is written once and stored**, not regenerated. For any concept (typed or from the
   map): what it is (short), how it functions (the same for everyone: "a diminished scale is always
   a diminished scale"), the two or three standard use cases, the Lab presets that show it, and
   **case studies**: real recordings where the idea is audibly used, each with the artist, where
   (bar or timestamp), what happens there, and a transcription video when one exists under the
   standard (tabs or notation on screen, synced, free). The page is the same for every player;
   only which case studies lead changes with the player's genres.
2. **Research and a check pass, with sources.** The page is written in two steps: a research pass
   that uses web search (the same `askWeb` the cross-check uses) to find case studies and
   transcription videos, then a check pass that reads the draft and rejects anything it cannot
   stand behind (a guitarist under "horn lines," a song that does not use the idea, a player
   name that is not real). Sources are kept on the page. This does not need a second AI vendor:
   accuracy comes from grounding in sources and a checking step, not from a different model.
   One key, Clay's own, as now.
3. **Plans draw from the library, then personalise.** A plan for "diminished" takes the stored page's
   case studies and Lab presets; the profile decides the order, the genres to lead with, the gig
   songs to pull in, and the routine length. The prose stays general. The assessment becomes a
   reference, not the author.
4. **Prose rules, everywhere.** No repeating the player's goals back, no "your X goal," no cute
   titles, no name-dropping; the plan-draft prompt already has these rules (built Dec 15); the
   module, songs and results prompts get the same pass with Clay's wording list.

Already in place from phase 1 (Dec 15): routines scale to any length, keeping their shares; weeks
have no dates (done when Clay says); routines are named for the idea; every line is editable; the
`plan-draft` prompt asks for case-study songs with "where it happens," general prose, and plain
titles.

## What it costs and what it needs

- Build: the concept store (a `concepts` slice: slug → page, sources, written-at), the route
  (`concept` in the one function: research + check, 1–3 minutes a page, roughly a dollar a page at
  Opus rates with web reads), the page UI (replacing the phase-1 minimal page), and the plan-draft
  route reading stored pages first. Two to three sessions.
- Case-study timestamps need a video the app can open, so each case study carries a transcription
  search like the song page does; where no video meets the standard, the case study says so and
  gives the bar in the published changes instead.
- A tab renderer for licks is still separate (phase 3 in the plan-editor doc).

## Questions for Clay (he offered an interview)

1. For a concept page, what order do you read in: the short lecture first, or the case study
   first and the theory after?
2. A case study is "song, bar, what happens there, the video." Is one strong case study per genre
   enough, or do you want several per concept and pick?
3. Which genres should case studies lead with by default: your assessment genres, the gig set, or
   whatever is clearest for the idea?
4. "Maybe we don't even do weeks, maybe steps": keep the word *week* (no dates, done when you say)
   or rename the unit to *step* / *module*? Everything else about it is already pace-free.
5. How much of the plan should the assessment shape? You said about a third; is that order and
   song choice only, or also how much fundamentals ride along?
6. The second-engine idea (OpenAI for research): the recommendation is a research-and-check pass
   with web sources on the same key. Fine, or do you want a second vendor for an independent
   opinion anyway?

## Clay's answers (Dec 15, evening: the picker in the handoff chat, then the "app testing" recording)

1. **Reading order on a concept page.** Picker: short lecture first. On the recording he spelled the
   whole page out, with diminished as the example:
   1. An introduction you can skip: what it is, how it is built. "Any visuals are better. The less
      text and the more visuals of explaining, the better." Most people will skip it; keep it short.
   2. The theory that matters: stacked minor thirds, symmetrical so it moves in minor thirds, what it
      resolves to, the 7♭9 relationship.
   3. The exercise of learning it: the scale or the arpeggio, shapes under the fingers (the Lab).
   4. A page of **licks**: "maybe ten different uses of how a diminished lick can function", as the
      app's own generated tabs with a listen (a YouTube clip is fine when one exists; it is not
      required). Not a transcript of a video.
   5. Then a song or a transcription: the case studies.
   So: intro → theory → shapes → licks → songs. The phase-2 page gets a licks section the sketch did
   not have, and the tab renderer (phase 3 in the plan-editor doc) moves up because licks need it.
2. **Case studies per concept: several, he picks.** A case study is song, artist, the bar where the
   idea happens, and what the player does there.
3. **Genres that lead: his assessment genres, "for sure."**
4. **The unit of a plan is a "module"** ("just say module… I like module"). Modules have no dates; a
   progress bar shows how far through them he is; a module usually takes about a week. Built the
   same evening: every word the player reads says module, the Plan face has the bar, the code's
   field is still `weeks`.
5. **How much the assessment shapes a plan:** not on this recording. He said a Plaud on it is coming.
6. **Research engine:** not on this recording either; same.

Two more things from the recording that belong here:
- **"What are you using to reason when making decisions about what content comes up?"** Answered in
  the chat: today the coach writes in one pass from the assessment with no lookup and no check;
  phase 2 gives it research with sources, a check pass, and a stored page to read from. One rule
  went into the draft prompt the same night: item titles name the specific thing (the key, the
  chord, the shape).
- **Teaching references he rates:** Open Studio (Peter Martin and Adam Maness) for how they break a
  thing down and teach it; the Bible app's reading plans for how following a plan should feel.
