# Smoke scripts

Playwright and live-API scripts used while building. They are not part of `npm test`;
run them by hand when you change a screen or a route. Chromium + Playwright are
preinstalled in the Claude cloud container (`require('playwright')` just works);
locally, `npx playwright install chromium` first.

## Browser smokes (against a local build)

```bash
npm run build && npx vite preview --port 4173 &
mkdir -p shots
node scripts/smoke/gig2-smoke.cjs      # Gig song page, auto lyrics, editor, perform mode, quick-add
node scripts/smoke/playlist-smoke.cjs  # playlist-link import UI (stubbed API)
node scripts/smoke/lab-smoke.cjs       # Fretboard Lab embed + Restart buttons
node scripts/smoke/smoke4.cjs          # Practice: exercise pages, session log, coach review card
node scripts/smoke/ai-e2e.cjs          # AI assessment flow with stubbed /api routes
node scripts/smoke/listen-smoke.cjs path/to/song.wav   # the listener: upload a recording, read back the heard chart, apply it
node scripts/smoke/dec14-smoke.cjs     # video transport + Big mode, Lab frame height, chords per lyric line, cross-check review (stub), setlist drag/timing, print the set
node scripts/smoke/dec15-smoke.cjs     # six-tab nav + Practice faces, Library without filters, a stale draft settling itself, the chime switch, counted time on a lesson page
node scripts/smoke/plans-smoke.cjs     # plans of weeks: migration, Start a plan, a suggested start → draft → week editor → running, Today, a routine part, a concept page, a typed goal (stubbed plan-draft)
node scripts/smoke/concept-smoke.cjs   # the concept page (Dec 18): writes itself through a stubbed /api/concept, six layers, Lab inline with keys, loops, case links, Skip survives a reload, one-layer rewrite with a note, AI-off fallback
```

`listen-smoke.cjs` runs the real chord model and beat tracker in headless Chromium (10–20 s a song).
A synthetic test tune with a known chart (G, 96 bpm, verse/chorus/tag) is a good input: generate it
with a few lines of numpy (see DECISIONS.md, "The app listens to the record") and expect key G,
96 bpm, 50 bars, form Part 1 ×2 · Part 2 · Part 1 · Part 2 ×2 · Ending. `BASE=https://… ` points it
at a deployed build instead of the local preview.

Each script stubs `/api/*` with `ctx.route(...)` and seeds the passcode with
`ctx.addInitScript` **before** the app boots (a late `localStorage` edit gets
overwritten by the app's own write on reload). Screenshots land in `shots/`.

## Live API runs (against the deployed site)

```bash
PASS='<the APP_PASSCODE from Vercel>' node scripts/smoke/live-run.mjs out/
PASS='<the APP_PASSCODE from Vercel>' node scripts/smoke/personas.mjs out/ worship   # one of the sample players
```

They call `https://ai-guitar-coach-pi.vercel.app/api/*` through `curl` (Node's
fetch ignores the sandbox proxy). Never put the passcode in a file or a commit.
