// Smoke: the listener. Open a song, upload a recording, wait for the heard chart, use it.
// Needs `vite preview` on :4173 and a recording path: node scripts/smoke/listen-smoke.cjs /path/to/song.mp3
const { chromium } = require('playwright')
const file = process.argv[2]
const BASE = process.env.BASE || 'http://localhost:4173'
if (!file) throw new Error('pass an audio file')
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const p = await ctx.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && !/youtube|ytimg|net::ERR|favicon/i.test(m.text()) && errs.push(m.text()))
  await ctx.route('**/api/health', (r) => r.fulfill({ json: { ok: true, ai: false, passcode: false } }))
  await ctx.route('**/api/video-search', (r) => r.fulfill({ json: { results: [], source: 'page' } }))
  await p.goto(BASE + '/#/gig'); await p.waitForTimeout(400)
  await p.getByRole('button', { name: /Load the 2 Shades of Soul example/ }).click(); await p.waitForTimeout(600)
  await p.locator('.setlist-item', { hasText: 'Stand by Me' }).locator('a').click(); await p.waitForTimeout(800)
  const listenOnPlay = await p.locator('.listen').count()
  await p.getByRole('tab', { name: 'Edit' }).click(); await p.waitForTimeout(200)
  const t0 = Date.now()
  await p.locator('.listen input[type=file]').setInputFiles(file)
  const stages = new Set()
  const started = Date.now()
  const toasts = []
  while (Date.now() - started < 240000) {
    const txt = await p.locator('.listen strong').first().innerText().catch(() => '')
    if (/Heard ·/.test(txt)) break
    for (const t of await p.locator('.toast').allInnerTexts().catch(() => [])) if (!toasts.includes(t)) toasts.push(t)
    if (toasts.length) break
    if (txt) stages.add(txt.replace(/…$/, ''))
    await p.waitForTimeout(500)
  }
  const seconds = Math.round((Date.now() - t0) / 1000)
  if (toasts.length) {
    console.log(JSON.stringify({ failed: true, toasts, stages: [...stages], errs }, null, 1))
    await browser.close()
    return
  }
  const heading = await p.locator('.listen strong').first().innerText()
  const note = await p.locator('.listen p.small').first().innerText()
  const previewBars = await p.locator('.listen .bars-row').allInnerTexts()
  const previewLabels = await p.locator('.listen .sheet2-label').allInnerTexts()
  await p.screenshot({ path: 'shots/listen-heard.png', fullPage: true })
  await p.getByRole('button', { name: 'Use this chart' }).click(); await p.waitForTimeout(600)
  const sheetLabels = await p.locator('.song-main .sheet2-label').allInnerTexts()
  const meta = await p.locator('.song-main .sheet2-meta').innerText()
  const stored = await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('practice-coach')); const s = Object.values(d.gig.songs).find((s) => s.title === 'Stand by Me'); return { key: s.key, tempo: s.tempo, form: s.form, sections: s.sections.map((x) => x.label + ' ' + x.bars), heardBars: s.heard && s.heard.bars.length, firstBar: s.heard && s.heard.bars[0], beatConf: s.heard && s.heard.beatConfidence, meter: s.heard && s.heard.meter } })
  await p.screenshot({ path: 'shots/listen-applied.png', fullPage: true })
  console.log(JSON.stringify({ listenOnPlay, seconds, stages: [...stages], heading, note, previewLabels, previewBars, sheetLabels, meta, stored, errs }, null, 1))
  await browser.close()
})()
