# Plan: an adaptive assessment engine that works for any player

## Context
Clay wants the assessment to (1) accurately place any guitarist, at any level, in any genre, (2) capture where they want to be, (3) work out what it takes to get there, and (4) keep them inspired. Today's engine (`src/assessment/engine.ts`) is a fixed script: 9 skill ladders (`skills.ts`) plus 9 hand-written genre modules (`genres.ts`), with the same questions for everyone. It can only measure what has a hand-written ladder, and it spreads its questions evenly instead of focusing on what matters for this player's goal.

The new design: one **shared skill map** for all of guitar; a **target** built from the player's vision; **adaptive question choice** that measures only what matters for that target (like an adaptive test), on a **6-step mastery scale**; and **test players with known true levels**, so accuracy is measured, not guessed. The assessment is split into **three blocks** in a fixed order.

**Agreed with Clay:**
- 6-step levels.
- Song breakdowns from taps now (AI later).
- One adaptive skills block covering theory and technique.
- No rating scales anywhere ("too vague"): only specific questions about what you know, can play and would choose.
- A fixed block order.

## Three blocks, fixed order (each feeds the next)
Modeled on how good assessments are built:
- **Adaptive tests (GRE / GMAT / Duolingo English Test):** for the skills block.
- **Specific forced choices (Enneagram / CliftonStrengths style):** for taste. Always between specific named things, never vague statements.
- **Several questions per trait:** so one careless answer can't skew a result.

1. **Vision and goals (about 4 min): the target.**
   - The written vision (`v1`), where (`v2`), signature pieces + what about each (`v3`, `v4:*`), wants (`w1`, `w2`).
   - Practice for (`g1`), push length / minutes / days (`g3`–`g5`), setup (`g6`).
2. **Genre and taste (about 5 min): who you are as a player.**
   - **Top 3 genres + others** (`s1`–`s4`).
   - **Per genre:** the artist and song know / can-play grids (existing). The forms and feels checklists also count as skill evidence.
   - **Influences and targets.**
   - **New, about 6 "Which would you most want to learn next?" items.** Each picks 1 of 4 specific named solos or records, tagged on taste dimensions: harmonically sophisticated ↔ raw/bluesy, groove ↔ lead, clean ↔ gritty, vintage ↔ modern, composed ↔ improvised. These build a **taste profile** that drives song, lick and listening picks.
3. **Skills: theory and technique (about 8 min), adaptive.**
   - **Opens with playing experience** (`x1`–`x6`). Experience sets the starting difficulty, like an adaptive test's first estimate: a rusty pro starts high, a beginner low.
   - **Then the adaptive engine below**, aimed at the Vision target and weighted by the Taste genres.
   - **Question mix:** graded theory questions (right answers), specific technique questions you can't fudge ("clean 16ths at 120 bpm?"), and 6-step level questions.

**How the blocks run:**
- **Saving:** each block saves on its own. A "Block 1 of 3 done — continue or take a break" screen sits between blocks.
- **Hub:** an assessment hub (`#/assessment`) shows the three blocks with status and time, plus Start / Resume / Retake.
- **Plan:** it's built when block 3 finishes.
- **Retakes:** retaking one block later re-scores just that block and offers to rebuild the plan.

## The algorithm

**Mastery levels (per skill):** 0 Not yet · 1 Know it · 2 Play it slowly · 3 Play it at tempo, comfortably · 4 Use it musically (improvising, songs) · 5 Explain / teach it.

**1. Skill map** (`src/assessment/map/nodes.ts`). About 150–200 nodes, each `{ id, area, label, requires[], genres?, prompts?, check? }`.
- **Universal areas:** chords, scales, arpeggios, fretboard, theory, ear, improvising, rhythm/comping, technique (alternate/economy/legato/hybrid/sweep/tapping/palm muting/downpicking at bpm tiers), fingerstyle, timing, reading, repertoire and performing.
- **Genre nodes:** the same map, tagged with their genre (the skank, hybrid-picked chicken pickin', the Bird blues…).
- **Seeding:** port today's ladder rungs and genre forms/language rungs into nodes. Ladder order becomes the dependency chain; add cross-links (e.g. chord-melody needs drop 2 and melody by ear).
- **Genre data:** each genre gets `coreNodes` with weights, alongside today's artists and songs.

**2. Target: where you want to be** (`map/targets.ts`). The vision answers become `Record<nodeId, { level, weight, source }>`:
- **Signature pieces:** the element taps (`vision.ts ELEMENT_OPTS`) map to node sets at level 3–4, weight 3. A piece with a library lesson (Kid Charlemagne) also uses its bar-map concepts.
- **Wants:** the favorite want gets weight 2.5, other wants 2.
- **Home genre:** its core nodes at weight 1.5; other top genres at 1.
- **Role:** rhythm adds comping/timing nodes.
- **Everyone:** a light set of universal basics at 0.5.

**3. Estimating current level** (`map/beliefs.ts`). Each node holds an interval `[lo, hi]` on the 0–5 scale; uncertainty is `hi − lo`. This is recomputed from the answers each time, so Back and resume keep working as today.
- **Yes at level L on node N:** `N.lo ≥ L`. Each skill it depends on gets `lo ≥ min(L, 2)`.
- **No at level L:** `N.hi ≤ L−1`. Each skill that depends on it gets `hi ≤ max(1, L−1)`.
- **Checklist screens** ("tap what you can do", today's feels and must-haves) give evidence on many nodes in one tap: ticked → `lo ≥ 3`, not ticked → `hi ≤ 2`.
- **Artist and song grids** give exposure evidence (repertoire and genre nodes) and drive the listening list (unchanged).
- **Graded spot checks:** a missed check caps that node and the skills that depend on it one step lower. It also lowers the player's **trust factor**, which discounts unverified self-report "yes" answers by up to 1 step at scoring.

**4. Picking the next question** (`map/select.ts`). For every candidate question (a node at a level near the middle of its interval, or a checklist over a cluster of related nodes):
- **score = target weight × uncertainty × (1 + number of relevant dependent nodes it would resolve) ÷ time cost.**
- **Ask the highest score.** Stop when the time budget (about 5 minutes for this section) is spent or nothing scores above a threshold.
- **Spot checks:** asked when a high-weight node reaches level ≥2, at most about 5 per assessment.
- **Question wording comes from templates per level** ("Can you play X at tempo, comfortably, without stopping?"), with per-node overrides for specific, observable claims (e.g. "clean 16ths at 120 bpm").

**5. Gap and path** (scoring + `plan/generate.ts`).
- **Gap per node:** `max(0, target − current) × weight`.
- **Readiness per signature piece:** `Σ min(current, target) / Σ target` over its nodes. This drives the progress bars on Home and Results.
- **Planner change:** keep the slot structure (signature pieces round robin, then wants) and the "why" text. Each block in `plan/foci.ts` declares the node ids it trains, and blocks are scored by the gap they close on ready nodes (dependencies at ≥2). That replaces the area heuristics.

## Files
- **New `src/assessment/map/`:** `levels.ts`, `nodes.ts` (skill map + genre `coreNodes`), `targets.ts`, `beliefs.ts`, `select.ts`.
- **`src/assessment/engine.ts`:** split `walk()` into three block walks (`walkVision`, `walkTaste`, `walkSkills`) plus a block-break screen. Reuse the generator replay design (`walk`, `flowState`, `answeredScreens`) per block. The skills walk replaces the fixed skill ladders and the genre forms/language ladders with the adaptive engine. Screen ids: `n:<node>:L<level>`, `n:<node>:check`, `c:<cluster>`, `t:<taste item>`.
- **`src/assessment/taste.ts` (new):** the "which would you learn next" items (specific named solos and records, each tagged on taste dimensions) and the taste profile scoring.
- **`src/store/store.ts` + `src/assessment/actions.ts`:**
  - `assessment.blocks.{vision,taste,skills}`, each with `{ draft, result, takenAt }`.
  - The combined `AssessmentResult` is built from the latest result of each block.
  - `normalize()` keeps older single-flow results readable.
- **`src/screens/Assessment.tsx`:**
  - A hub view with the three blocks.
  - The block-break screen.
  - Flow screens unchanged.
  - **No new rating-scale screen types.**
- **`src/assessment/scoring.ts`:**
  - Add `nodes`, `target`, `gap`, `readiness` and `trust` to `AssessmentResult`, with `engine: 2`.
  - Derive today's `skills` area summary from the nodes, so `plan/foci.ts` `need`/`done`, `AssessmentResults.tsx` and saved older results keep working.
  - Keep `playerType`, `biggestUnlock`, `buildRead` and `visionFrom`, rewired to the nodes.
- **`src/assessment/personas.ts`:** rewrite. Personas define **true node levels** and an honesty style (accurate / overclaims by 1). `simulate()` answers from the truth: yes if the true level ≥ the level asked; checks are answered right if the true level ≥2.
- **`src/plan/foci.ts`, `src/plan/generate.ts`:** blocks name the nodes they train; picks are scored by gap.
- **`src/screens/AssessmentResults.tsx`:**
  - The skill map shows the 6-step levels for the nodes that matter to this player.
  - A new "Distance to your vision" card shows readiness per signature piece.
  - **`Home.tsx`:** milestones use readiness when it's there.
- **`docs/assessment-algorithm.md`:** a plain-language spec of the above for Clay to mark up.

## Test players (each an automated test)
1. Clay (rusty pro; blues/soul/jazz; three signature pieces)
2. Beginner rock player
3. Worship rhythm player
4. Country hybrid picker
5. Metal shredder
6. Jazz student (strong theory, little repertoire)
7. Acoustic singer-songwriter (mostly strums)

Plus an "overclaiming" version of Clay.

## Verification
- **`npx vitest run`, new assessment tests:**
  - **Accuracy:** for every test player, the estimated level is within ±1 of the true level on ≥90% of target nodes (mean error reported).
  - **Focus:** no questions on nodes irrelevant to the target. The metal player sees no Bird blues; the worship player sees no shred.
  - **Length:** estimated time ≤10 minutes for every player.
  - **Honesty:** the overclaiming persona's quick checks pull its levels back to within ±1 of the truth.
  - **Plan:** the first block closes the biggest weighted gap toward the top signature piece. Clay's plan still opens toward his named pieces.
  - **Blocks:**
    - Each saves and resumes on its own.
    - Retaking only the taste block changes song picks, not skill levels.
    - The skills block's first questions differ for a rusty pro and a beginner, because experience sets the starting difficulty.
  - **Taste:** each test player's taste profile leans the way their named influences do. Clay → harmonically sophisticated + soulful; the metal player → gritty + technical.
- **Existing tests:** lab links (`src/lib/lab.test.ts`, extended to the new plans), streaks, plan and share stay green.
- **Browser check:** `npm run build` + `vite preview`, with Playwright scripts like the ones in the scratchpad (`assess.cjs`, `e2e.cjs`). Tap through all three blocks at 1280 px and 375 px, including stopping between blocks and resuming from the hub. Confirm results, readiness, plan replacement and restore work; no console errors.
- **Deploy:** commit, push the branch and `main`, and confirm the GitHub Pages deploy succeeds.
