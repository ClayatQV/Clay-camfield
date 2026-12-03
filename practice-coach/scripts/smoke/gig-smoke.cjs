// Smoke: Gig tab — seed the example set, chart in numbers/names/transposed, lyric sheet import + chord placing, setlist import, draft chart (stub).
const { chromium } = require('playwright')
const DRAFT = {
  key: 'C',
  tempo: 120,
  feel: 'medium swing',
  sections: [
    { label: 'A', bars: '| 6-7 | 2-7 | 57 | 1Δ | 4Δ | 7ø | 37 | 6-7 |', note: null },
    { label: 'B', bars: '| 2-7 | 57 | 1Δ | 6-7 | 2-7 | 57 | 1Δ | % |', note: 'ending: 2-7 57 1Δ' },
  ],
  form: ['A', 'A', 'B', 'A'],
  tips: ['Sinatra starts on the 6-7, not the 1.', 'The turnaround is 3-7 6-7 2-7 57.'],
  confidence: 'high',
}
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 })
  const p = await ctx.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && !/youtube|ytimg|net::ERR|favicon/i.test(m.text()) && errs.push(m.text()))
  // Seed the passcode before the app boots on every navigation (the app's own writes would otherwise overwrite a late storage edit).
  await ctx.addInitScript(() => { try { const raw = localStorage.getItem('practice-coach'); const d = raw ? JSON.parse(raw) : {}; d.ai = { ...(d.ai || {}), passcode: 'secret' }; localStorage.setItem('practice-coach', JSON.stringify(d)) } catch {} })
  await ctx.route('**/api/health', (r) => r.fulfill({ json: { ok: true, ai: true, passcode: true } }))
  await ctx.route('**/api/chart', async (r) => {
    await new Promise((x) => setTimeout(x, 300))
    r.fulfill({ json: DRAFT })
  })
  await ctx.route('**/api/video-search', (r) => r.fulfill({ json: { results: [{ id: 'vid00000001', title: 'Fly Me to the Moon (chords)', channel: 'C', length: '2:30', score: 2, hint: null }], source: 'page' } }))
  await p.goto('http://localhost:4173/#/gig')
  await p.waitForTimeout(500)
  const navGig = await p.locator('.nav-item', { hasText: 'Gig' }).count()
  await p.getByRole('button', { name: /Load the 2 Shades of Soul example/ }).click()
  await p.waitForTimeout(600)
  const setTitle = await p.locator('.h1-input').inputValue()
  const items = await p.locator('.setlist-item').count()
  const cut = await p.locator('.setlist-item.cut').count()
  await p.screenshot({ path: 'shots/gig-set.png', fullPage: true })
  // Open My Girl's chart
  await p.locator('.setlist-item', { hasText: 'My Girl' }).locator('a').click()
  await p.waitForTimeout(500)
  const barsNumbers = await p.locator('.chart-bars').first().innerText()
  await p.getByRole('button', { name: 'Names', exact: true }).click()
  const barsNames = await p.locator('.chart-bars').first().innerText()
  await p.getByLabel('Transpose the chart to').selectOption('Eb')
  await p.waitForTimeout(200)
  const barsEb = await p.locator('.chart-bars').first().innerText()
  const roadmap = await p.locator('.chart-roadmap').innerText()
  await p.screenshot({ path: 'shots/gig-chart.png', fullPage: true })
  // Lyrics: paste a sheet, show numbers above, place a chord
  await p.getByRole('tab', { name: 'Lyrics' }).click()
  await p.waitForTimeout(300)
  await p.locator('textarea').fill('My Girl\nKey: C\nV\nI got sunshine on a cloudy day\nWhen it is cold outside\nPre\nI guess you would say\nC\nMy girl my girl my girl')
  await p.getByRole('button', { name: 'Use these lyrics' }).click()
  await p.waitForTimeout(400)
  const sections = await p.locator('.sheet-section').count()
  await p.getByRole('button', { name: 'Numbers', exact: true }).click()
  await p.getByRole('button', { name: 'Place chords' }).click()
  await p.waitForTimeout(200)
  await p.locator('.sheet-palette .chip', { hasText: /^4$/ }).click()
  await p.locator('.sheet-line .word', { hasText: 'cloudy' }).click()
  await p.waitForTimeout(300)
  const chordAbove = await p.locator('.sheet .chord').allInnerTexts()
  await p.getByRole('button', { name: '2 cols' }).click()
  await p.screenshot({ path: 'shots/gig-lyrics.png', fullPage: true })
  const storeLyrics = await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('practice-coach')); const s = Object.values(d.gig.songs).find((x) => x.title === 'My Girl'); return s.sections.find((x) => x.label === 'V').lyrics })
  // Learn: draft chart for Fly Me to the Moon (wait for the app's pending writes to settle before touching storage)
  await p.goto('http://localhost:4173/#/gig')
  await p.reload()
  await p.waitForTimeout(600)
  await p.locator('.song-lib-row', { hasText: 'Fly Me to the Moon' }).click()
  await p.waitForTimeout(300)
  const noChart = await p.getByText('No chart yet').count()
  await p.getByRole('button', { name: 'Draft it with the coach' }).click()
  await p.waitForTimeout(800)
  const videoHits = await p.locator('.video-hit').count()
  console.log('URL', p.url(), 'learn text:', (await p.locator('.gig-song').innerText()).replace(/\n/g, ' | ').slice(0, 400))
  await p.screenshot({ path: 'shots/gig-debug.png', fullPage: true })
  await p.getByRole('button', { name: 'Draft the chart' }).click()
  await p.waitForTimeout(800)
  const draftShown = await p.locator('.draft .chart-bars').count()
  await p.getByRole('button', { name: 'Use this chart' }).click()
  await p.waitForTimeout(400)
  const flyBars = await p.locator('.chart-bars').first().innerText()
  await p.screenshot({ path: 'shots/gig-learn.png', fullPage: true })
  // Setlist import
  await p.goto('http://localhost:4173/#/gig')
  await p.waitForTimeout(300)
  await p.getByRole('button', { name: 'Paste a setlist to import' }).click()
  await p.locator('input[placeholder^="New setlist"]').fill('Friday at the Bluebird')
  await p.locator('textarea').fill('1. Fly Me to the Moon\n2. Superstition — Stevie Wonder (Key: Eb)\n~~3. Lenny~~')
  await p.getByRole('button', { name: 'Create' }).click()
  await p.waitForTimeout(500)
  const importCount = await p.locator('.setlist-item').count()
  const importCut = await p.locator('.setlist-item.cut').count()
  const superKey = await p.locator('.setlist-item', { hasText: 'Superstition' }).locator('.chart-key').innerText()
  console.log(JSON.stringify({ navGig, setTitle, items, cut, barsNumbers: barsNumbers.replace(/\n/g, ' '), barsNames: barsNames.replace(/\n/g, ' '), barsEb: barsEb.replace(/\n/g, ' '), roadmap: roadmap.replace(/\n/g, ' '), sections, chordAbove, storeLyrics, noChart, videoHits, draftShown, flyBars: flyBars.replace(/\n/g, ' '), importCount, importCut, superKey, errs }, null, 1))
  await browser.close()
})()
