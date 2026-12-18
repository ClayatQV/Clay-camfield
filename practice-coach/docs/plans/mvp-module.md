# The MVP module: one concept, built from the ground up (Dec 18)

From Clay's two Dec 18 recordings ("Guitar Coach MVP Scope", "MVP Music-learning Module Design").
The MVP is **a guitar practice content-generating app**: the Lab fretboards, the lessons it gives,
the transcriptions, and practice accountability with analytics. Dial it in for Clay first. The
assessment is probably not essential for the MVP. "The way the module is structured first is
where I want to start"; routines come after.

## The teaching philosophy, in his words

- Everything is **concepts**. You set a goal ("I want to fluidly use diminished scales in my
  playing"); the concept is the diminished sound.
- **Concepts are the same for every player.** What differs is how each player gets the
  information: the straight line from point A ("I want to learn this") to point B (done). No
  zigzags, only what is essential, no fluff. One-stop shop.
- **Trial by fire needs context first.** Every lesson opens with a very short, essential
  description: one sentence of what it is and a couple of bullets. There can always be more.
- **Layered like a cake, from the ground up, and liquid:** anyone can skip any layer at any point
  ("I might know all the minute stuff, I just need a refresher on the skill"). No friction. He will
  say when he feels friction.

## The structure of every module (same for every concept; every layer skippable)

| # | Layer | What it is, with his diminished example | What exists today | What is new |
|---|---|---|---|---|
| 0 | **Head knowledge** | One sentence + a few bullets: what it is, how it is built (stacked minor thirds, symmetrical), how it functions (passing chord; four resolutions; over V7 back to I; ♯iv° in R&B and soul, the Ray Charles move; C♯° into Dm7 in a ii–V–I). | Nothing stored. The concept page says "Not on the map yet" for most slugs. | Generated once per concept and **stored**; a research-and-check pass later (`under-the-hood.md`). |
| 1 | **Scales and chords the concept outlines** | The °7 chord, the diminished scale(s), the arpeggio; for Ionian it would be the maj7. Under the fingers. | The Lab, 12 keys, presets validated against the vocabulary. | Presets chosen per concept and stored with it. |
| 2 | **Chords and comping use cases** | Harmonic application: IV → ♯IV° → I → vi ii V turnaround. Iconic sounds. Use cases auto-generated per genre where it applies (toggle the genre); a set of standard ones for comping. | Lab chord presets; the vamp player (held chords, click, tempo). | A list of use cases, each a short progression the vamp can play, with the genre named. |
| 3 | **Licks** | How people approach the sound in a single line: a two-bar tab with notation, a reference recording of what it sounds like ("Miles plays this diminished line over…"). A few per genre. | Nothing. The `lick` item kind exists in the plan model but renders as text with nothing to open. | **The tab renderer** (two bars, fret numbers on six lines, notation optional) with playback, plus a reference-recording search. |
| 4 | **Transcription, case-study songs** | A song with heavy use of the idea, or several use cases across songs (Pat Martino, Benson, Wes, Miles, Chick Corea, Parker; not all jazz). Where in the song it happens. | The song viewer with in-app video search and the looper; the three baseline transcriptions; the plan-draft prompt already asks for "where it happens". | Case studies stored on the concept with the bar; the check pass. |
| 5 | **Backing track** | Apply it, be creative. | The vamp player loops a one-line progression. | Longer forms from the module (a 12-bar blues, a ii–V–I, a turnaround) and a tempo; a YouTube backing track is a possible second option. |

Then, later, **routines** built from modules.

## One naming decision to make

**Decided Dec 18: Clay said "Yes, merge them."** A module now carries its concept (`Week.concept`),
the concept page is the module, the module's items are what sits on top of it for him
(DECISIONS, "a module is one concept page"). The paragraph below is kept as the reasoning.

Today the app's **module** is a unit of a plan (about a week of items, no dates, progress bar), and
a **concept** page is a separate, mostly empty screen. In the recording a module *is* a concept
lesson with the six layers. The first live draft from the deployed coach (below) already writes
modules that are one concept each ("Diminished 7th as a V7♭9", "Passing diminished chords",
"Half-whole lines over dominants"). Recommendation: **make them the same thing.** A plan is a list
of modules; a module is one concept built in the six layers; the items of today become the layers.
Nothing in the plan editor is lost: every layer stays tap-to-edit and skippable.

## What the deployed coach does today (first live run from this session, Dec 18)

`plan-draft` with Clay's own sentence, "I want to seamlessly incorporate diminished sounds into my
playing", module count on auto, 30-minute sessions: **HTTP 200 in 29 seconds**, three modules, so
the Dec 15 failure is fixed on the live site. Titles name the specific thing. Lab presets look
right (`arpeggios root=Ab type=dim7`, `chords type=7b9 voicing=drop2`, `scales scale=hwdim`).
Vamps are real progressions (`Am6 | Am6 | E7b9 | E7b9`, `C6 | C#dim7 | Dm7 | G7`). Songs: Django's
E7 bars in Minor Swing (transcription), Ted Greene's Over the Rainbow (library), Robben Ford's Talk
to Your Daughter (by ear). Listening: Djangology, Virtuoso. Done-when checks are concrete.

What is missing against the structure above: no head knowledge (the concept items point at pages
that do not exist), no licks (zero `lick` items, and nothing could render them), use cases only
inside routine parts, case studies named but unchecked (Django's diminished runs over E7 are a
claim written from memory), no backing track beyond the one-line vamp.

## Checklist (edit, strike, reorder)

1. ~~**The module as a stored concept with six layers.**~~ Built Dec 18 night (DECISIONS, "written in six layers"); the module/concept merge built the same night ("a module is one concept page"). Types, store slice, migration of today's
   items into layers, and a `concept` route in the one function that writes layers 0, 1, 2 and 4
   (text, Lab presets, use-case progressions, case studies with the bar). The concept page shows
   them in order, each collapsible and skippable; plan items of kind concept open it; "Not on the
   map yet" disappears. Generation per layer so each is fast and can be redone alone.
2. **Licks: the tab renderer.** Two-bar tabs (fret numbers on six lines; notation later), playback
   through the app's own tone engine at the module tempo, a reference-recording search per lick.
   The coach writes a few licks per genre; the player keeps, swaps or asks for more.
3. **Backing track.** The vamp player takes a form (12-bar blues, ii–V–I, the use case's
   progression) with a tempo; a second option is an in-app YouTube backing-track search.
4. **Live content checks** (possible from this session now): generate diminished, triads and
   inversions, ii–V–I, a blues turnaround; read every layer against the rules (specific titles,
   no prose repeating the player back, "tabs" never "taps", no fluff); fix the prompts; repeat.
5. **Research-and-check pass with sources** for use cases and case studies (the phase-2 plan in
   `under-the-hood.md`): find the recording and the bar, reject what cannot be stood behind.
6. **Then routines** built from modules, and the Practice tab walk-through he offered.

## Questions for Clay

- Module = one concept with six layers, replacing the separate concept page: yes?
- How many licks per layer 3 to start: a few per genre (the recording) or about ten (Dec 15)?
- Backing track: the app's own synth loop first, a YouTube backing-track search second?
- Which genres toggle the use cases by default: your assessment genres (you said yes Dec 15).
