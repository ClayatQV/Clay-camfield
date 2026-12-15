// Smoke (Dec 15 pass): six-tab nav with one Practice tab and its three faces, the Library without
// status filters, a session left running yesterday settled on load (logged, no card), the chime
// switch in Settings, and practice time counted on a lesson page without a start button.
const { chromium } = require('playwright')
const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const yesterday = key(new Date(Date.now() - 86400e3))
  // Seed the passcode and, once, a draft left running yesterday with 10 min on Chords (checked) and Arpeggios running 2 min.
  await ctx.addInitScript((y) => {
    try {
      const raw = localStorage.getItem('practice-coach')
      const d = raw ? JSON.parse(raw) : {}
      d.ai = { ...(d.ai || {}), passcode: 'secret' }
      if (!(d.sessions && d.sessions.length)) {
        d.draft = { date: y, lengthMode: 30, elapsed: { triads: 600, arps: 0, concept: 0, application: 0 }, running: 'arps', startedAt: Date.now() - 120000, done: { triads: true, arps: false, concept: false, application: false }, note: 'left running' }
      }
      localStorage.setItem('practice-coach', JSON.stringify(d))
    } catch {}
  }, yesterday)
  const p = await ctx.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && !/youtube|ytimg|net::ERR|favicon/i.test(m.text()) && errs.push(m.text()))
  await ctx.route('**/api/health', (r) => r.fulfill({ json: { ok: true, ai: true, passcode: true } }))
  const out = { errs }
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('practice-coach')))

  // ---- Practice: the stale draft is settled quietly, no card, one session logged for yesterday
  await p.goto('http://localhost:4173/#/practice'); await p.waitForTimeout(900)
  out.staleCard = await p.getByText(/Unfinished session/).count()
  const d1 = await store()
  out.draftAfter = d1.draft
  out.sessions = d1.sessions.map((s) => ({ date: s.date, minutes: s.minutes, labels: s.partLabels, parts: s.parts }))
  out.toast = await p.getByText(/Logged your session from/).count()
  // nav: six tabs, Practice active; the three faces
  out.nav = await p.locator('.sidebar .nav-item').allInnerTexts()
  out.navActive = await p.locator('.sidebar .nav-item.active').innerText()
  out.faces = await p.locator('.practice-tabs a').allInnerTexts()
  out.faceCurrent = await p.locator('.practice-tabs a[aria-current="page"]').innerText()
  out.timeCard = await p.locator('.time-card').count()
  out.timeCardText = await p.locator('.time-card .time-total').innerText()
  await p.screenshot({ path: 'shots/dec15-practice.png', fullPage: true })

  // ---- Library: no status filters, plain header, waiting songs listed below
  await p.goto('http://localhost:4173/#/lessons'); await p.waitForTimeout(500)
  out.libraryH1 = await p.locator('h1').first().innerText()
  out.statusSeg = await p.locator('[aria-label="Status"]').count()
  out.toReview = await p.getByText(/To review|Approved|Rejected/).count()
  out.libraryCards = await p.locator('.lesson-card').count()
  out.waiting = await p.locator('.lesson-waiting').allInnerTexts()
  out.libraryFace = await p.locator('.practice-tabs a[aria-current="page"]').innerText()
  out.navActiveLibrary = await p.locator('.sidebar .nav-item.active').innerText()
  await p.screenshot({ path: 'shots/dec15-library.png', fullPage: true })

  // ---- Plan face
  await p.goto('http://localhost:4173/#/plan'); await p.waitForTimeout(400)
  out.planFace = await p.locator('.practice-tabs a[aria-current="page"]').innerText()
  out.navActivePlan = await p.locator('.sidebar .nav-item.active').innerText()

  // ---- Settings: the chime switch (off) and the assessment link
  await p.goto('http://localhost:4173/#/settings'); await p.waitForTimeout(400)
  out.chimeLabel = await p.getByText('Chime when a part reaches its minutes').count()
  out.chimeOff = await p.locator('[aria-label="Chime"] button[aria-pressed="true"]').innerText()
  out.assessmentLink = await p.getByRole('link', { name: 'Open the assessment' }).count()

  // ---- Counted time: a few seconds on a lesson page with touches, then leave
  await p.goto('http://localhost:4173/#/lessons/joe-pass-satin-doll'); await p.waitForTimeout(1200)
  for (let i = 0; i < 3; i++) { await p.mouse.click(640, 300); await p.waitForTimeout(700) }
  await p.waitForTimeout(800)
  await p.goto('http://localhost:4173/#/practice'); await p.waitForTimeout(600)
  const d2 = await store()
  out.timeLog = d2.timeLog
  out.timeCardAfter = await p.locator('.time-card .time-lines').count() ? await p.locator('.time-card .time-lines').innerText() : null
  // the Progress page shows the counted day and the logged session
  await p.goto('http://localhost:4173/#/progress'); await p.waitForTimeout(500)
  out.historyRows = await p.locator('.card.history').count()
  out.progressTotals = await p.locator('.stat .stat-value').allInnerTexts()
  await p.screenshot({ path: 'shots/dec15-progress.png', fullPage: true })

  // ---- Phone: the top bar names the face
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  await m.route('**/api/health', (r) => r.fulfill({ json: { ok: true, ai: true, passcode: true } }))
  const mp = await m.newPage()
  await mp.goto('http://localhost:4173/#/lessons'); await mp.waitForTimeout(500)
  out.phoneTitleLibrary = await mp.locator('.topbar-title').innerText()
  await mp.goto('http://localhost:4173/#/practice'); await mp.waitForTimeout(300)
  out.phoneTitlePractice = await mp.locator('.topbar-title').innerText()
  await mp.locator('button[aria-label="Open menu"]').click(); await mp.waitForTimeout(200)
  out.phoneNav = await mp.locator('.drawer .nav-item').allInnerTexts()
  await mp.screenshot({ path: 'shots/dec15-phone-menu.png' })

  console.log(JSON.stringify(out, null, 2))
  await browser.close()
})().catch((e) => { console.error(e); process.exit(1) })
