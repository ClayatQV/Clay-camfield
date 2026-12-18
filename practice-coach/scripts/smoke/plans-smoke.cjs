// Smoke (Dec 15 plans, phase 1): the old plan migrates to a paused plan of weeks; Start a plan
// shows the typed box, the concept map and the suggested starts; a suggested start opens as a
// draft; the week editor edits an item and adds one from the sheet; starting the plan puts it on
// Today and the Plan face; the routine page runs a part; a typed goal drafts through a stubbed
// /api/plan-draft; a concept page adds itself to the week; the practice-anything box finds things.
const { chromium } = require('playwright')
const out = {}
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  await ctx.addInitScript(() => {
    try {
      const raw = localStorage.getItem('practice-coach')
      const d = raw ? JSON.parse(raw) : {}
      d.ai = { ...(d.ai || {}), passcode: 'secret' }
      localStorage.setItem('practice-coach', JSON.stringify(d))
    } catch {}
  })
  await ctx.route('**/api/health', (r) => r.fulfill({ json: { ok: true, ai: true, passcode: true } }))
  // the concept page writes itself on first open (Dec 18); keep this smoke about plans
  await ctx.route('**/api/concept', (r) => r.fulfill({ json: { title: 'Whole tone', group: 'theory', head: { line: 'Six notes a whole step apart.', bullets: ['no leading tone'] }, shapes: [{ label: 'G whole tone', lab: 'mode=scales&root=G&scale=whole&pos=3', note: null }], uses: [], cases: [], backing: [] } }))
  await ctx.route('**/api/plan-draft', async (r) => {
    const body = JSON.parse(r.request().postData() || '{}')
    r.fulfill({
      json: {
        title: `Plan: ${body.goal}`,
        goal: 'Hear it and use it on a tune.',
        group: 'theory',
        weeks: [
          {
            title: 'The sound',
            why: 'One idea.',
            concept: 'whole tone',
            items: [
              { kind: 'concept', title: 'Whole tone', sub: null, minutes: 10, concept: 'whole tone', lab: null, lesson: null, gig: null, song: null, vamp: null, vampBpm: null, parts: null },
              { kind: 'lab', title: 'G whole tone', sub: null, minutes: 5, concept: null, lab: 'mode=scales&root=G&scale=whole&pos=3', lesson: null, gig: null, song: null, vamp: null, vampBpm: null, parts: null },
              { kind: 'song', title: 'Satin Doll', sub: 'bridge: the 7♯5 run', minutes: 20, concept: null, lab: null, lesson: 'joe-pass-satin-doll', gig: null, song: { title: 'Satin Doll', artist: 'Joe Pass', how: 'transcription' }, vamp: null, vampBpm: null, parts: null },
              { kind: 'routine', title: 'Whole tone routine', sub: null, minutes: null, concept: null, lab: null, lesson: null, gig: null, song: null, vamp: null, vampBpm: null, parts: [{ title: 'Scale', sub: 'up and down', minutes: 5, lab: 'mode=scales&root=G&scale=whole&pos=3', lesson: null, song: null, vamp: null, vampBpm: null }, { title: 'Lines', sub: 'over the vamp', minutes: 10, lab: null, lesson: null, song: null, vamp: 'G7#5 | Cmaj7', vampBpm: 80 }] },
              { kind: 'note', title: 'Done when: a whole-tone lick on a 7♯5', sub: null, minutes: null, concept: null, lab: null, lesson: null, gig: null, song: null, vamp: null, vampBpm: null, parts: null },
            ],
          },
        ],
      },
    })
  })
  const p = await ctx.newPage()
  const errs = []
  out.errs = errs
  p.on('pageerror', (e) => errs.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && !/youtube|ytimg|net::ERR|favicon/i.test(m.text()) && errs.push(m.text()))
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('practice-coach')))
  const B = 'http://localhost:4173/#'

  // ---- first load: the old plan is a paused plan; the Plan face sends you to Start
  await p.goto(`${B}/plan`); await p.waitForTimeout(800)
  const d0 = await store()
  out.migrated = d0.plans.map((x) => ({ title: x.title, status: x.status, weeks: x.weeks.length, current: x.current, source: x.source }))
  out.activeAtStart = d0.activePlanId
  out.startH1 = await p.locator('h1').first().innerText()
  out.startBox = await p.locator('textarea[aria-label="What do you want to work on?"]').count()
  out.groups = await p.locator('[aria-label="Concept map"] .chip').allInnerTexts()
  out.starts = await p.locator('[aria-label="Suggested starts"] strong').allInnerTexts()
  out.keepCurrent = await p.locator('[aria-label="Your plans"] strong').allInnerTexts()
  await p.locator('[aria-label="Concept map"] .chip', { hasText: 'Theory' }).click(); await p.waitForTimeout(200)
  out.theoryConcepts = (await p.locator('[aria-label="Concept map"] .card .chip').allInnerTexts()).slice(0, 5)
  await p.screenshot({ path: 'shots/plans-start.png', fullPage: true })

  // ---- a suggested start opens as a draft
  await p.locator('[aria-label="Suggested starts"] .card', { hasText: 'Diminished' }).getByRole('button', { name: 'Open' }).click(); await p.waitForTimeout(500)
  out.draftUrl = p.url().replace(/.*#/, '')
  out.draftEyebrow = await p.locator('.eyebrow').first().innerText()
  out.draftTitle = await p.locator('h1').first().innerText()
  out.draftItems = await p.locator('.item-list .item-row').count()
  await p.screenshot({ path: 'shots/plans-draft.png', fullPage: true })

  // ---- the week editor: rename an item, add from the sheet (Library tab)
  await p.locator('.week-card a.btn', { hasText: 'Edit' }).first().click(); await p.waitForTimeout(500)
  out.weekUrl = p.url().replace(/.*#/, '')
  out.weekH1 = await p.locator('h1').first().innerText()
  out.weekItemsBefore = await p.locator('.item-edit').count()
  await p.locator('.item-edit .item-main').first().click(); await p.waitForTimeout(200)
  const title = p.locator('.item-fields input[aria-label="Title"]').first()
  await title.fill('Diminished, my way'); await p.waitForTimeout(200)
  await p.getByRole('button', { name: 'Add' }).first().click(); await p.waitForTimeout(300)
  out.sheetTabs = await p.locator('.sheet [role="tab"]').allInnerTexts()
  await p.locator('.sheet input[aria-label="Search"]').fill('rainbow'); await p.waitForTimeout(200)
  out.sheetHits = await p.locator('.sheet .link-row strong').allInnerTexts()
  await p.locator('.sheet .link-row').first().click(); await p.waitForTimeout(300)
  out.weekItemsAfter = await p.locator('.item-edit').count()
  await p.locator('.item-edit .item-main').first().click(); await p.waitForTimeout(100)
  await p.locator('h1.editable').click(); await p.waitForTimeout(100)
  await p.locator('input.editable-input').fill('Diminished week, renamed'); await p.keyboard.press('Enter'); await p.waitForTimeout(200)
  out.weekH1After = await p.locator('h1').first().innerText()
  await p.screenshot({ path: 'shots/plans-week.png', fullPage: true })
  const d1 = await store()
  out.draftItemTitles = d1.planDraft.weeks[0].items.map((i) => i.title)

  // ---- start the plan
  await p.locator('.back-link').click(); await p.waitForTimeout(400)
  await p.getByRole('button', { name: 'Start this plan' }).click(); await p.waitForTimeout(600)
  out.planUrl = p.url().replace(/.*#/, '')
  out.planBody = (await p.locator('.screen').innerText()).slice(0, 400)
  const d2 = await store()
  out.activeAfterStart = d2.plans.find((x) => x.id === d2.activePlanId)?.title
  out.draftCleared = d2.planDraft
  out.planFaceWeek = await p.locator('.this-week h2').innerText()
  out.planFaceItems = await p.locator('.this-week .item-row').count()
  // Dec 18: the module is its concept page; the card shows it with six layer chips
  out.planFaceConcept = await p.locator('.this-week .module-concept strong').first().innerText().catch(() => null)
  out.planFaceLayers = await p.locator('.this-week .layer-chips .chip').count()
  out.planFaceModuleHasConcept = d2.plans.find((x) => x.id === d2.activePlanId)?.weeks[0].concept
  out.planFaceConceptItems = d2.plans.find((x) => x.id === d2.activePlanId)?.weeks[0].items.filter((i) => i.kind === 'concept').length
  out.planWeeks = await p.locator('.week-card').count()
  out.pausedListed = await p.locator('[aria-label="Paused plans"] strong').allInnerTexts()
  await p.screenshot({ path: 'shots/plans-face.png', fullPage: true })

  // ---- Today: the plan, the anything box, this week
  await p.goto(`${B}/practice`); await p.waitForTimeout(500)
  out.todayPlanLine = await p.locator('.screen-head a').first().innerText()
  out.todayItems = await p.locator('.this-week .item-row').count()
  out.todayLayers = await p.locator('.this-week .layer-chips .chip').count()
  // a layer chip opens the page at that layer
  await p.locator('.this-week .layer-chips .chip', { hasText: 'Apply it' }).click(); await p.waitForTimeout(600)
  out.layerUrl = p.url().replace(/.*#/, '')
  // the last layer sits near the foot of the page, so it can only scroll as far as the page allows
  out.layerScrolled = await p.evaluate(() => window.scrollY > 100 && (document.getElementById('layer-backing')?.getBoundingClientRect().top ?? 9999) < window.innerHeight)
  out.moduleOnPage = await p.locator('[aria-label="Your module"] strong').first().innerText().catch(() => null)
  await p.goto(`${B}/practice`); await p.waitForTimeout(500)
  await p.locator('input[aria-label="Practice anything"]').fill('octaves'); await p.waitForTimeout(200)
  out.anythingHits = await p.locator('.anything-hit strong').allInnerTexts()
  await p.locator('input[aria-label="Practice anything"]').fill('kid charlemagne'); await p.waitForTimeout(200)
  out.anythingSong = await p.locator('.anything-hit strong').first().innerText()
  await p.screenshot({ path: 'shots/plans-today.png', fullPage: true })

  // ---- the routine page: open it, start a part, tick it
  await p.locator('.this-week .item-row a', { hasText: 'routine' }).first().click(); await p.waitForTimeout(600)
  out.routineUrl = p.url().replace(/.*#/, '')
  out.routineH1 = await p.locator('h1').first().innerText()
  out.routineParts = await p.locator('.part-card, .parts-grid > *').count()
  const startBtn = p.locator('.card.part a.start-btn').first()
  out.routineStartButtons = await p.locator('.card.part a.start-btn').count()
  if (await startBtn.count()) { await startBtn.click(); await p.waitForTimeout(1500) }
  out.exerciseUrl = p.url().replace(/.*#/, '')
  out.exerciseH1 = await p.locator('h1').first().innerText()
  out.exerciseLab = await p.locator('iframe').count()
  // the key row re-keys the Lab in place (Clay: "all 12 keys")
  out.labRootBefore = await p.frameLocator('iframe.exercise-lab').locator('#a-root').inputValue().catch(() => null)
  await p.locator('.lab-keys .chip', { hasText: 'F♯' }).click(); await p.waitForTimeout(500)
  out.labRootAfter = await p.frameLocator('iframe.exercise-lab').locator('#a-root').inputValue().catch(() => null)
  out.labKeyPressed = await p.locator('.lab-keys .chip[aria-pressed="true"]').innerText().catch(() => null)
  const d3 = await store()
  out.draftRoutine = d3.draft ? { routineId: d3.draft.routineId, running: d3.draft.running } : null
  out.runningPill = await p.locator('.run-pill').count()
  await p.screenshot({ path: 'shots/plans-routine.png', fullPage: true })

  // ---- a concept page: add to this module (the module already has its concept, so it becomes an item)
  await p.goto(`${B}/concept/whole-tone`); await p.waitForTimeout(500)
  out.conceptH1 = await p.locator('h1').first().innerText()
  out.conceptLabChips = await p.locator('.chips .chip').count()
  await p.getByRole('button', { name: 'Add to this module' }).click(); await p.waitForTimeout(300)
  const d4 = await store()
  const act = d4.plans.find((x) => x.id === d4.activePlanId)
  out.conceptAdded = act.weeks[act.current].items.map((i) => i.kind + ':' + i.title).slice(-1)
  // the module editor shows the concept field; clearing it and setting a new one from the page
  await p.goto(`${B}/plan/week/${act.weeks[act.current].id}`); await p.waitForTimeout(400)
  out.editorConcept = await p.locator('button[aria-label="Change the concept"]').innerText()
  await p.locator('button[aria-label="Change the concept"]').click(); await p.waitForTimeout(100)
  await p.getByRole('button', { name: 'No concept on this module' }).click(); await p.waitForTimeout(200)
  out.editorCleared = (await store()).plans.find((x) => x.id === d4.activePlanId).weeks[act.current].concept
  await p.goto(`${B}/concept/whole-tone`); await p.waitForTimeout(400)
  await p.getByRole('button', { name: 'Make this the module’s concept' }).click(); await p.waitForTimeout(300)
  const d4b = (await store()).plans.find((x) => x.id === d4.activePlanId).weeks[act.current]
  out.madeConcept = d4b.concept
  out.madeConceptDroppedItem = d4b.items.filter((i) => i.kind === 'concept' && i.title === 'Whole tone').length
  await p.goto(`${B}/concept/some-thing-new`); await p.waitForTimeout(400)
  out.newConceptH1 = await p.locator('h1').first().innerText()
  out.newConceptNote = await p.getByText(/Not on the map yet/).count()

  // ---- typed goal → stubbed coach draft
  await p.goto(`${B}/plan/start`); await p.waitForTimeout(500)
  await p.locator('textarea[aria-label="What do you want to work on?"]').fill('whole tone sounds')
  await p.getByRole('button', { name: 'Draft it' }).click(); await p.waitForTimeout(800)
  out.typedDraftUrl = p.url().replace(/.*#/, '')
  out.typedDraftTitle = await p.locator('h1').first().innerText()
  const d5 = await store()
  out.typedDraftItems = d5.planDraft.weeks[0].items.map((i) => `${i.kind}:${i.ref ?? '-'}`)
  out.typedDraftConcept = d5.planDraft.weeks[0].concept
  out.draftScreenLayers = await p.locator('.week-card .layer-chips .chip').count()
  await p.screenshot({ path: 'shots/plans-typed-draft.png', fullPage: true })

  // ---- Home shows the running plan's week
  await p.goto(`${B}/`); await p.waitForTimeout(500)
  out.homeJump = await p.locator('.jump .eyebrow').innerText()
  out.homeWeek = await p.locator('.jump h2').innerText()
  await p.screenshot({ path: 'shots/plans-home.png', fullPage: true })

  // ---- Settings and Progress render
  await p.goto(`${B}/settings`); await p.waitForTimeout(400)
  out.settingsPlan = await p.getByText(/Running:/).first().innerText()
  await p.goto(`${B}/progress`); await p.waitForTimeout(400)
  out.progressOk = await p.locator('h1').first().innerText()

  // ---- phone: the start screen and the week editor fit
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  await m.route('**/api/health', (r) => r.fulfill({ json: { ok: true, ai: true, passcode: true } }))
  const mp = await m.newPage()
  await mp.goto(`${B}/plan/start`); await mp.waitForTimeout(600)
  out.phoneOverflow = await mp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  await mp.screenshot({ path: 'shots/plans-phone-start.png', fullPage: true })

  console.log(JSON.stringify(out, null, 2))
  await browser.close()
})().catch((e) => { console.log(JSON.stringify(out, null, 2)); console.error(e); process.exit(1) })
