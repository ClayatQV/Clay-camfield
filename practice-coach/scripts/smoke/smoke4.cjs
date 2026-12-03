// Smoke: the weekly coach review card (stubbed /api/review) — due logic, ask, accept a tempo proposal, veto another.
const { chromium } = require('playwright')
const REVIEW = {
  note: 'Three sessions this week, 31 minutes on average. Triads logged at 84 bpm twice and marked done both times. The concept part ran short on Nov 23 (4 of 8 minutes). Nothing logged for the application two days running.',
  proposals: [
    { id: 'p1', kind: 'tempo', title: 'Raise Triads (G–B–E) to 90 bpm', evidence: 'Logged at 84 bpm on Nov 23 and Nov 24, both marked done.', change: { label: 'Triads (G–B–E)', bpm: 90, moduleId: null, weeks: null, genre: null, minutes: null, warmup: null }, risk: 'low' },
    { id: 'p2', kind: 'session_length', title: 'Try 25-minute sessions this week', evidence: 'Two of three sessions stopped before the application part.', change: { label: null, bpm: null, moduleId: null, weeks: null, genre: null, minutes: 25, warmup: null }, risk: 'low' },
    { id: 'p3', kind: 'note', title: 'The concept part is where time runs out', evidence: 'Concept logged 4, 5 and 6 minutes against an 8-minute target.', change: { label: null, bpm: null, moduleId: null, weeks: null, genre: null, minutes: null, warmup: null }, risk: 'low' },
  ],
  memory: 'Triads clean at 84. Tends to run out of time at the concept. Accepted a tempo raise on first review.',
}
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 })
  const p = await ctx.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && !/youtube|ytimg|net::ERR|favicon/i.test(m.text()) && errs.push(m.text()))
  await ctx.route('**/api/health', (r) => r.fulfill({ json: { ok: true, ai: true, passcode: true } }))
  let reqBody = null
  await ctx.route('**/api/review', async (r) => {
    reqBody = r.request().postDataJSON()
    await new Promise((x) => setTimeout(x, 300))
    r.fulfill({ json: REVIEW })
  })
  await p.goto('http://localhost:4173/#/')
  await p.waitForTimeout(400)
  const cardBefore = await p.locator('.coach-review').count()
  // Seed three sessions with part details and a passcode
  await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('practice-coach') || '{}')
    const day = (n) => new Date(Date.now() - n * 86400e3).toISOString().slice(0, 10)
    d.sessions = [1, 2, 3].map((n) => ({ id: 's' + n, date: day(n), minutes: 30, parts: { triads: true, arps: true, concept: true, application: false }, lengthMode: 60, partLabels: ['Triads (G–B–E)'], partDetails: [{ part: 'triads', label: 'Triads (G–B–E)', minutes: 9, tempo: 84 }, { part: 'concept', label: 'guide tones', minutes: 5, tempo: null }], finishedAt: new Date().toISOString() }))
    d.ai = { ...(d.ai || {}), passcode: 'secret' }
    localStorage.setItem('practice-coach', JSON.stringify(d))
  })
  await p.reload()
  await p.waitForTimeout(500)
  const cardAfter = await p.locator('.coach-review').count()
  await p.getByRole('button', { name: /Ask for a review/ }).click()
  await p.waitForTimeout(900)
  const note = await p.locator('.coach-review > p').first().innerText()
  const proposals = await p.locator('.proposal').count()
  await p.screenshot({ path: 'shots/review.png', fullPage: true })
  await p.locator('.proposal').nth(0).getByRole('button', { name: 'Accept' }).click()
  await p.waitForTimeout(400)
  await p.locator('.proposal').nth(1).getByRole('button', { name: 'Not now' }).click()
  await p.waitForTimeout(400)
  const pills = await p.locator('.proposal .pill').allInnerTexts()
  const store = await p.evaluate(() => JSON.parse(localStorage.getItem('practice-coach') || '{}'))
  // Exercise page shows the coach's target
  await p.goto('http://localhost:4173/#/practice/exercise/triads')
  await p.waitForTimeout(400)
  const targetLine = await p.locator('.screen-head .small').first().innerText().catch(() => '')
  console.log(JSON.stringify({ cardBefore, cardAfter, reqKeys: reqBody && Object.keys(reqBody), sessionsText: reqBody && reqBody.sessions.split('\n')[0], note: note.slice(0, 80), proposals, pills, tempoTargets: store.coach?.tempoTargets, memory: store.coach?.memory?.slice(0, 40), targetLine, errs }, null, 1))
  await browser.close()
})()
