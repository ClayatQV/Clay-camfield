# The plan editor: a sketch (Dec 15, not built)

From Clay's two Dec 15 recordings. This is the design to agree on before any code; the
wireframes are in the "Plan editor sketch" artifact from the same session and are described
here in words so the file stands on its own.

## What Clay said (his words, so the sketch can be checked against them)
- "Instead of having this strict practice routine for the next 17 weeks, because I kind of hate that."
- "Maybe you could choose from five different lesson plans… it's concept based. And then you learn
  that concept, and then there could be a practice phase, and maybe you're building your own
  practice routine. Along the way, there always can be a suggestion for a practice routine based on
  your taste and what you want to accomplish as a player. Everything is editable."
- "Like the Bible plan… it might be a year long… Or you could have your own customizable. We're
  doing a one week diminished case study on diminished arpeggios."
- The concept week: "a quick lecture… very short, very concise, gives me the exact core concepts",
  then the scale and the arpeggio, then "a couple licks that are kind of offbeat… a picture of a
  tab, what it sounds like… maybe some chords, if there's the backing track… and then there's the
  transcription of it, and that could take a week… some days I just want to get right into the
  transcription."
- "The whole point is frictionless, liquid kind of fluent practicing always."
- After seeing the sketch (Dec 15, in chat): "I want every point of the plans to be customizable." and
  "So if the AI makes it and it's 70% there, you can switch things in and out and make it perfect
  for you."
- Then: "It should be able to go into any concept, theory or technique I could ever want to on
  guitar. Think of your major groups like theory, harmony, rhythm, melody, solos."
- Then: "The ability for my practice routine to take a right-hand turn on the drop of a dime if I
  wanted to practice anything else. Frictionless, so I can stay inspired and always practice what I
  need."
- The first plan comes from a typed goal (his answer to the Dec 15 question), and anything can be
  today's practice (a gig song, a lesson); the time counts (built Dec 15).

## Seven principles the sketch follows
0. **Every point is customizable.** Whatever the coach or a starter writes is a first draft in the
   player's plan, never a lock. The rule, in Clay's words: the AI gets it 70% there, the player
   switches things in and out. The list of what "every point" means is below, so nothing is locked
   by accident.
0b. **Any concept, theory or technique on guitar.** A plan can go into anything the player can name:
   typed, or browsed in the concept map by group (Theory, Harmony, Rhythm, Melody, Solos, Technique,
   Fretboard, Ear, Repertoire, Players). The coach drafts the weeks and writes the concept page; the
   player edits. The map is a seed for browsing, not a limit.
0c. **A right turn on a dime.** From anywhere, a few typed words or one tap take the player to whatever
   they want to practice now (a gig song, a lick, a concept just thought of). It counts, shows under
   "Also today", and one tap keeps it in the plan or leaves it as a detour. No routine is ever
   "incomplete"; what was done is what counts, and a routine resumes where it was left.
1. **The plan is a list you own, not a schedule that owns you.** Weeks are containers with no dates.
   "This week" moves when you say "done with this week" (the app nudges after ten days; no
   auto-advance unless Clay wants it).
2. **Everything in the app is an item.** A concept page, a lesson, a gig song, a Lab preset, a lick
   set, an album to listen to, a routine, a note. A plan is items grouped into weeks. Adding to the
   plan is a search over what the app already has.
3. **Today is this week plus what you actually did.** Counted time is attached to items by their page
   key (the Dec 15 `timeLog` keys: `lesson:…`, `gig:…`, `lab`, `concept:…`), so Today shows
   "Satin Doll 22 min" with no button, and a page you opened from Gig shows up under "Also today"
   with one tap to add it to the week.
4. **Suggestions, never assignments.** The coach proposes one routine for today from the week's items,
   the log and the taste profile: a single card you take, change or ignore. The weekly review's
   proposals become "add / remove / extend" on items.
5. **Type, browse or ask.** A plan starts from anything typed, from a concept on the map, or from the
   assessment; the coach drafts the weeks and the player edits before starting. "Suggested starts"
   are a few the coach picks from the player's notes, taste profile and assessment. The assistant,
   when it comes, uses exactly the same actions.

## The concept map
Clay's five groups plus five a guitarist also reaches for. The app ships a seed list under each
(around a hundred entries in all, `src/content/conceptMap.ts`) so browsing has something to show;
anything typed that is not on it works the same way and the coach places it in a group when it
drafts. The Lab already renders the scales, arpeggios and chord shapes most Theory, Harmony and
Fretboard concepts need; Solos lean on the Library's transcription standard; Ear on the Ear page;
Repertoire on Gig and Library.

| Group | Holds, for example |
|---|---|
| Theory | intervals, scale construction, modes, chord construction and extensions, harmonic function, melodic minor and its modes, symmetric scales (diminished, whole tone), chord-scale relationships, analysing a tune |
| Harmony | drop 2 and drop 3 voicings, shell voicings, voice leading, ii–V–I, turnarounds, tritone substitution, secondary dominants, diminished passing chords, chord melody, comping, reharmonisation, modal interchange, upper-structure triads, quartal voicings, jazz blues and Bird blues, rhythm changes |
| Rhythm | swing eighths, subdivisions, syncopation, playing behind and ahead of the beat, triplets, displacement, comping rhythms (Charleston, Freddie Green), shuffle and straight, bossa and samba, funk sixteenths, odd groupings, phrasing over the bar line |
| Melody | guide tones, target notes, approach notes and enclosures, motif development, playing the head, embellishing a melody, question-and-answer phrasing, bebop scales, arpeggio lines, sequences, space |
| Solos | soloing over the blues, ii–V language, chord-tone soloing, building a solo, playing the changes vs modal, outside playing, quoting, trading fours, a solo transcription (Benson, Wes, Pass, Carlton), vocabulary by player |
| Technique | alternate, economy and sweep picking, Benson picking, hybrid picking, fingerstyle, legato, octaves and the thumb (Wes), string skipping, slides, bends and vibrato, shifting, muting, speed building, clean chord changes |
| Fretboard | note names everywhere, positions and CAGED, intervals on the neck, connecting scale shapes, arpeggio shapes, triads on string sets, octave shapes |
| Ear | intervals, chord qualities, hearing changes, transcribing by ear, singing lines, hearing progressions and keys |
| Repertoire | learning a tune (head, changes, solo), standards, blues heads, chord melody arrangements, gig songs, memorising, transposing |
| Players | Benson, Wes, Joe Pass, Kessel, Carlton, Ted Greene, Charlie Christian, Grant Green, Burrell, Martino, Jim Hall: a plan that goes into how one of them plays |

## Every point, and how it is changed
| Point | How |
|---|---|
| Plan title and goal | Tap to edit on the Plan face |
| Which weeks, how many, in what order | Add, remove, drag, duplicate (extend), make any week current |
| A week's title and why | Tap to edit in the week editor |
| Which items a week holds | Add from a search, remove, drag, "not this week" |
| An item's title, sub line, minutes, kind, the page it opens | Tap the row; `ref` can be any lesson, song, Lab preset, concept, album, or none |
| A routine's parts | Rows inside the routine item: what, how long, in what order (`parts`) |
| A starter plan | Copied into the player's plan on pick and opened as a draft first; the starter itself is never run |
| The coach's draft from a typed goal | Every row editable before Start; "Try again with a note" for a second pass |
| Suggested for today | Take it, open it as rows to swap or retime, or turn suggestions off |
| The weekly review's proposals | Accept or veto one by one, as now |
| The ten-day nudge | `nudgeDays` per plan, or null for off |
| Concept page: blurb, licks, transcription | Edit the text, add / remove / reorder licks, swap the lesson (phase 3) |
| Ticks and done | The player's to set and unset; nothing ticks itself |

Consequences for the code: no field of a plan is derived from a starter at read time (starters are
copied, not referenced); the routine item carries its own `parts`, so the session machinery runs
the parts it is given instead of the plan module's four fixed parts; every editor is edit-in-place
(tap the text), no separate edit mode, so changing a point costs one tap.

## The model (replaces blocks/modules; migration below)
```
Plan  { id, title, goal: string | null, source: 'starter' | 'typed' | 'assessment' | 'custom' | 'migrated',
        startedAt, weeks: Week[], current: number, status: 'active' | 'paused' | 'done', notes?: string,
        nudgeDays: number | null }
Week  { id, title, why: string, items: Item[], done: boolean }
Item  { id, kind: 'concept' | 'lesson' | 'song' | 'lick' | 'lab' | 'listen' | 'routine' | 'note',
        ref: string | null, title, sub?: string, minutes?: number, done: boolean, parts?: Part[] }
Part  { id, title, minutes: number, ref: string | null }   // a routine's steps, editable like items
Concept { slug, group, title, blurb, lab: string[], licks: Lick[], lessons: string[], where: string,
          source: 'seed' | 'coach' | 'you', updatedAt }     // data.concepts[slug]; written on first open
```
- A concept page is written by the coach the first time it is opened (route `concept`, one call,
  cached in `data.concepts`), for any slug on the map or typed; after that it is kept and editable.
  Seed entries carry a title and a group only; the page is written on demand.
- `ref` is the page key the time log uses (`lesson:joe-pass-satin-doll`, `gig:<id>`, `lab:<query>`,
  `concept:diminished`), so counted minutes land on the item without any new tracking.
- A `routine` item runs today's session machinery (exercise pages, timers while they last, the
  finish card) over its own `parts`, which the player edits like items. Starter plans define their
  own routine (Lab 5 · lick 10 · transcription 15); the migrated plan keeps the fundamentals routine
  as parts, so it is editable too.
- One plan is active; others are paused and resumable ("everything can come back to it").
- Store: `data.plans: Plan[]` + `data.activePlanId`; the old `plan`/`previousPlan` slices migrate once:
  each block or module becomes a week (two or three weeks become two or three weeks of the same
  items) with items for the warm-ups (lab), the concept (lab + vamp), the songs, the albums and the
  routine. Clay's original 26-week plan migrates the same way, so nothing is lost.

## Screens
**A. Start a plan** (Plan face with no active plan, or "Switch plan"). "What do you want to work
on?" with a type box at the top ("tritone subs", "Benson picking", "solo over rhythm changes",
"Satin Doll for the Jan 10 gig") → Draft. Below it the concept map as group chips (Theory · Harmony ·
Rhythm · Melody · Solos · Technique · Fretboard · Ear · Repertoire · Players); a tapped group lists
its concepts, each with a one-line sub and a "Plan" button that drafts one to four weeks (length
chosen on the draft). Below: "Suggested starts for you", three picks from his notes, taste profile
and assessment (the former five starters live here). Below that: "From your assessment" and "Keep
my current plan" (the migrated one). Picking anything copies it into a plan of the player's own and
opens it as a draft (screen E) before it starts.

**B. Plan face, active.** Title and the goal in one line, both tap-to-edit, "week 2 of 3", a small
progress ring. "This
week" card: the items with ticks and the minutes counted on each this week. Then the week list
(current highlighted, done weeks ticked) → tap opens the week editor; the list's menu adds a week,
reorders weeks, removes one, or makes any week current. Footer: Pause plan · Switch plan · Paused
plans (resume).

**C. Week editor.** Week title and "why" editable. Items as rows: handle, kind, title, sub line,
suggested minutes, tick; tap a row to edit its title, sub line, minutes, kind and the page it opens
(a routine row opens its parts, edited the same way); a row's menu: move up / down, remove, "not
this week" (moves it to the next). "+ Add" opens a sheet with tabs Library · Gig songs · Lab · Concepts · Listen · Note and a
search box. "Extend this week by a week" duplicates it. "Done with this week" ticks it and moves
"current". "Ask the coach to fill this week" drafts items from the title and why.

**D. Today face** (the current Practice page, rearranged). The counted-time card (built). Under it
the right turn: a "practice anything" box; a few words open the matching Library lesson, Gig song,
Lab preset or concept page (written on the spot if it does not exist), and the minutes count the
same. Leaving a routine half-way loses nothing: the parts done count and it resumes where it was. "This
week · Diminished: the sound": the week's items with the minutes counted today and a tick; tap opens
the page. "Suggested for today · 25 min": one card from the coach (Lab diminished arpeggio 5 · lick
2 over the vamp 10 · Satin Doll bridge 10) with Looks right · Change (opens it as rows to swap, retime or drop) · Not today; suggestions can be
turned off in Settings. The routine item opens today's session over its own parts. "Also today": anything you opened that is not in the week, with
"+ Add to this week" (or no tap, to leave it as a day's detour). One line at the bottom: "Open
anything from Gig or Library; it counts here."

**E. Typed goal → draft.** The goal box → "Drafting…" (the coach, one call) → the draft shown as the
week editor, every item editable, with Start this plan · Change (edit first) · Try again with a note.

**F. Concept page** (phase 2 without licks, phase 3 with; written by the coach on first open for any
concept on the map or typed, then kept and editable). "Diminished" → a blurb of five
lines (what it is, what it resolves to, where it goes) → "In the Lab": the scale and the arpeggio
as chips → "Licks": three to ten, each a tab picture, Play, the vamp to loop → "Transcription": the
lesson video → "Where it goes": every V7, the ii–V. The blurb is editable text, licks can be added,
removed and reordered, the lesson swapped. Time counts under `concept:diminished`.

**G. The assistant** (phase 4). A drawer on Practice. "Build me a diminished week" → the draft flow.
"Add Satin Doll to this week" → add item. Every write previews first and has undo.

## Build order
**Phase 1 was built on Dec 15** (see DECISIONS "Dec 15: plans you own"); the decisions below were taken with the recommended defaults, and the under-the-hood question (case studies, a stored concept library) is in `docs/plans/under-the-hood.md`.

- **Phase 1, one session:** model + one-time migration, Plan face (active plan, week list, week
  editor with add / remove / reorder / extend / done, pause / switch, tap-to-edit on every field
  including a routine's parts), Today's "This week" list wired to counted time, the concept map
  (groups and seed list, browse and type), suggested starts from notes and taste, any concept or
  typed goal → coach draft (route `plan-draft`, reusing the module prompt's rules and the Lab
  vocabulary), the "practice anything" box on Today. The routine item keeps the existing session
  machinery, so nothing else moves.
- **Phase 2:** concept pages written on first open (route `concept`: blurb, Lab chips, lessons, where
  it goes), the suggested-routine card, "Also today" pivots, the weekly review's proposals on items
  (add / remove / extend / swap song, and "you kept turning to X this week; add it?"), the ten-day
  nudge.
- **Phase 3:** licks on the concept pages (needs a tab renderer and a lick source, see decisions).
- **Phase 4:** the assistant drawer over the same actions.

## Decisions for Clay before phase 1
1. **The groups.** Clay's five (Theory, Harmony, Rhythm, Melody, Solos) plus Technique, Fretboard,
   Ear, Repertoire and Players. Rename, merge or drop any; the map is a seed, typing covers the rest.
   The former five starters become "Suggested starts".
2. **Weeks without dates** (advance by "Done with this week", nudge after ten days) or auto-advance
   every seven days? Recommended: no dates; the nudge is `nudgeDays` per plan, or off.
3. **The routine.** Settled by Clay's rule (every point customizable): each starter defines its own
   routine, the fundamentals routine stays in the migrated plan and is one tap to add anywhere, and
   every part of either is a row the player changes.
4. **One active plan at a time** with the rest paused (recommended), or several running at once?
5. **Licks** (phase 3): written by the coach and played back by the app, or found as transcription
   videos? Both cost; which first?
6. **Does the weekly coach review keep running** against the new plan (recommended: yes, with
   proposals on items)?
