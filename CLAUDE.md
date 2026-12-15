# Clay-camfield — working notes for Claude

This repo holds **Practice Coach**, Clay Camfield's guitar practice app, in `practice-coach/`.
Start every session by reading `practice-coach/docs/HANDOFF.md` (where things stand),
then `practice-coach/DECISIONS.md` (why things are the way they are) and
`practice-coach/docs/open-questions.md` (what Clay still has to decide).

## Where it runs
- **Repo:** `ClayatQV/Clay-camfield`, app root `practice-coach/`. Work on the branch the session
  gives you, then also push to `main`; every push to `main` redeploys.
- **Live site:** Vercel project `ai-guitar-coach` → https://ai-guitar-coach-pi.vercel.app/
  Vercel's Root Directory is `practice-coach`. Env vars live only in Vercel:
  `ANTHROPIC_API_KEY`, `APP_PASSCODE`, optional `YOUTUBE_API_KEY`.
- **Clay's personal accounts only.** This is Clay's own project: his GitHub, his Vercel, his
  Anthropic key. Never route anything through QuantaViable (QV) corporate tools or accounts.
- Hobby-plan Vercel allows **12 serverless functions**. All API routes are one function,
  `api/[name].ts`, dispatching on the last path segment. Do not add files under `api/`
  that export handlers; add a route to the `ROUTES` map instead.

## Clay's standing rules (he has said each of these; do not re-ask)
- **"It is guitar tabs, not guitar taps."** Never write "tap/taps" for notation in player-facing
  text or prompts. Notation is "tabs".
- **The player never leaves the app for YouTube.** Practice and Plan search, pick, play and loop
  videos in-app. A link out is only a last resort when a video refuses to embed, and it is labelled.
- **The app is "a living thing."** It observes practice (activity log), reflects weekly (coach
  review), proposes small evidence-based changes the player can accept or veto, remembers, and
  re-checks skills with proof. Keep proposals factual and cite evidence.
- **Transcription standard:** a full recording or solo with tabs or notation on screen, synced to
  the audio, free. Clay's three baseline videos are in `api/_lib/transcriptions.ts`. Songs with no
  such video get a learn-by-ear guide, and the coach must say it cannot hear audio.
- **Charts come from the recording, not from memory** (Dec 3): the app listens to the record in the
  browser (`practice-coach/src/audio/`, model in `public/models/`); the coach's from-memory draft is
  secondary and labelled. Accuracy is the whole point: cross-check against published charts and
  other versions before calling a chart done.
- **No rating scales** in the assessment ("too vague"): ask specific things a player knows, can
  play, or would choose.
- **Keep the plan vision-led**: signature pieces and wants first, needs in service of them.
- **Every point of a plan is customizable** (Dec 15): the coach's draft is a first pass ("if the AI
  makes it and it's 70% there you can switch things in and out and make it perfect for you").
  Nothing in a plan, starter, routine or suggestion is locked; every field is tap-to-edit.
- **Any concept, theory or technique on guitar** (Dec 15): the plan must be able to go into anything
  he can name. Major groups: theory, harmony, rhythm, melody, solos (plus technique, fretboard, ear,
  repertoire, players as proposed). A fixed menu of starter plans is not the design.
- **A right turn on a dime** (Dec 15): from anywhere he can switch to practising anything else with
  no friction; it counts, nothing is ever "incomplete", and the plan follows him, not the reverse.
- **The unit of a plan is a "module"** (Dec 15: "just say module"), not a week: no dates, done when he
  says, about a week long, with a progress bar across modules. Only the words the player reads changed;
  the code's field is still `weeks`.
- **Secrets never go in chat or in files.** The passcode and API key live in Vercel. Test scripts
  read `PASS` from the environment.
- Clay's notes often arrive as **Plaud voice recordings**; when he says "look at my Plaud" use the
  Plaud tools, read the newest transcript, and turn his items into a checklist he can edit before
  building anything large.

## How to work here
- `cd practice-coach && npm test` (Vitest) and `npm run typecheck` (`tsc -b`) must pass before a push.
- Browser smokes and live-API scripts are in `practice-coach/scripts/smoke/` (see its README).
- Record every non-obvious choice in `DECISIONS.md` (newest section at the bottom) and every
  question for Clay in `docs/open-questions.md`. Update `docs/HANDOFF.md` at the end of a session.
  A Stop hook (`.claude/hooks/handoff-check.sh`) blocks ending a turn while code has been committed
  after the last HANDOFF.md update; when it fires, refresh the handoff, commit and push.
- Clay reads results, not diffs: report what changed, what was verified live, and what is open.
- Commit messages: short imperative subject, a body that says why. No model names in commits.
