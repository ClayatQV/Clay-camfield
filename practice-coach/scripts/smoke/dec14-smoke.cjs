// Smoke (Dec 14 pass): video transport + Big mode, Lab frame sized by the Lab, setlist timing + drag,
// print-the-set page, chords spread over lyric lines, and the cross-check review with flagged bars (stubbed API).
const { chromium } = require('playwright')
const LYRICS = { title: 'Stand by Me', artist: 'Ben E. King', album: null, seconds: 178, plain: 'When the night has come\nAnd the land is dark\n\nSo darlin darlin stand by me\nOh stand by me\n\nIf the sky that we look upon\nShould tumble and fall\n\nSo darlin darlin stand by me\nOh stand by me', synced: null, instrumental: false }
const CHECK = {
  key: 'Ab', tempo: 118, feel: '12/8 ballad',
  sections: [
    { label: 'I', bars: '| 1 | % | 6-7 | % | 4 511 | 1 |', note: 'bass riff', lyricsFrom: null, confidence: 'high' },
    { label: 'V', bars: '| 1 | % | 6-7 | % | 4 | 511 | 1 | % |', note: null, lyricsFrom: 'V', confidence: 'high' },
    { label: 'C', bars: '| 1 | % | 6-7 | % | 4 | 511 | 1 | % |', note: 'strings in', lyricsFrom: 'C', confidence: 'medium' },
  ],
  form: ['I', 'V', 'C', 'V', 'C'],
  tips: ['The bass riff is the song'],
  doubts: [{ section: 'C', bar: 5, heard: 'Db', published: 'Db/Eb', chosen: '4', why: 'One chart shows a slash bass; listen under the second chorus at 1:52.' }],
  sources: [{ title: 'Chordie: Stand by Me', url: 'https://www.chordie.com/x', used: 'chords agree' }, { title: 'Songsterr', url: 'https://www.songsterr.com/y', used: 'shows the 511' }],
  summary: 'The listener heard the same four chords both charts show. One bar in the chorus differs on the bass.',
  confidence: 'high',
  web: { searches: 3, fetches: 2, mode: 'web' },
}
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  await ctx.addInitScript(() => { try { const raw = localStorage.getItem('practice-coach'); const d = raw ? JSON.parse(raw) : {}; d.ai = { ...(d.ai || {}), passcode: 'secret' }; localStorage.setItem('practice-coach', JSON.stringify(d)) } catch {} })
  const p = await ctx.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && !/youtube|ytimg|net::ERR|favicon/i.test(m.text()) && errs.push(m.text()))
  await ctx.route('**/api/health', (r) => r.fulfill({ json: { ok: true, ai: true, passcode: true } }))
  await ctx.route('**/api/lyrics', (r) => r.fulfill({ json: LYRICS }))
  await ctx.route('**/api/video-search', (r) => r.fulfill({ json: { results: [{ id: 'vid00000001', title: 'Stand by Me (official)', channel: 'C', length: '3:00', score: 0, hint: null }], source: 'page' } }))
  await ctx.route('**/api/crosscheck', async (r) => { await new Promise((x) => setTimeout(x, 1200)); await r.fulfill({ json: CHECK }) })
  const out = { errs }

  // ---- Lab: the frame takes the Lab's own height (no inner scroll box)
  await p.goto('http://localhost:4173/#/lab'); await p.waitForTimeout(2500)
  out.labFrameHeight = await p.locator('iframe.lab-frame').evaluate((el) => el.style.height)
  out.labFrameScrolling = await p.locator('iframe.lab-frame').getAttribute('scrolling')
  out.labScreenOverflow = await p.locator('.lab-screen').evaluate((el) => getComputedStyle(el).overflowY)
  await p.screenshot({ path: 'shots/dec14-lab.png', fullPage: true })

  // ---- Gig: load the example set, give Stand by Me a chart + lyrics
  await p.goto('http://localhost:4173/#/gig'); await p.waitForTimeout(400)
  await p.getByRole('button', { name: /Load the 2 Shades of Soul example/ }).click(); await p.waitForTimeout(600)
  const setId = await p.evaluate(() => JSON.parse(localStorage.getItem('practice-coach')).gig.order[0])
  await p.locator('.setlist-item', { hasText: 'Stand by Me' }).locator('a').click(); await p.waitForTimeout(1500)
  await p.getByRole('tab', { name: 'Edit' }).click(); await p.waitForTimeout(200)
  await p.locator('textarea.sheet-editor').fill('Title: Stand by Me\nArtist: Ben E. King\nKey: Ab\nTempo: 118\nFeel: 12/8 ballad\nForm: I V C V C\n\n[I] | 1 | % | 6-7 | % | 4 511 | 1 |\n\n[V] | 1 | % | 6-7 | % | 4 | 511 | 1 | % |\nWhen the night has come\nAnd the land is dark\n\n[C] | 1 | % | 6-7 | % | 4 | 511 | 1 | % |\nSo darlin darlin stand by me\nOh stand by me\n')
  await p.waitForTimeout(900)
  // the editor grows with its text instead of scrolling inside
  out.editorOverflow = await p.locator('textarea.sheet-editor').evaluate((el) => [getComputedStyle(el).overflowY, el.scrollHeight <= el.clientHeight + 8])

  // ---- Chords spread over lyric lines (Numbers on, no placed chords)
  await p.getByRole('tab', { name: 'Play' }).click(); await p.waitForTimeout(400)
  await p.getByRole('button', { name: 'Chords + lyrics', exact: true }).click(); await p.waitForTimeout(300)
  out.autoLines = await p.locator('.auto-line').count()
  out.autoNote = await p.locator('.sheet2-autonote').count()
  out.firstLineBars = (await p.locator('.auto-line').first().locator('.bar2').count())

  // ---- Video transport + Big mode on the song's video
  await p.waitForTimeout(800)
  out.scrub = await p.locator('.video-work .scrub').count()
  out.transportPlay = await p.locator('.video-work .transport-play').count()
  out.ytControls = await p.locator('.video-work iframe').first().getAttribute('src').then((s) => (s && s.includes('controls=0')) || s)
  await p.locator('.video-work-head button', { hasText: 'Big' }).click(); await p.waitForTimeout(300)
  out.bigOn = await p.locator('.video-work.big').count()
  out.bodyNoScroll = await p.evaluate(() => document.body.classList.contains('no-scroll'))
  out.bigBox = await p.locator('.video-work.big').evaluate((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] })
  await p.screenshot({ path: 'shots/dec14-big.png' })
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  out.bigOff = await p.locator('.video-work.big').count()

  // ---- Cross-check review (stubbed): sources, doubts, flagged bars; apply; marks on the sheet; record kept
  await p.getByRole('tab', { name: 'Edit' }).click(); await p.waitForTimeout(200)
  const ccBtn = p.getByRole('button', { name: /Cross-check against published charts/ })
  out.ccButton = await ccBtn.count()
  await ccBtn.click(); await p.waitForTimeout(400)
  out.ccChecking = await p.getByRole('button', { name: /Checking…/ }).count()
  await p.waitForSelector('.cc-review', { timeout: 8000 })
  out.ccSources = await p.locator('.cc-review .cc-sources li').count()
  out.ccDoubts = await p.locator('.cc-review .cc-doubts li').count()
  out.ccPreviewDoubtBars = await p.locator('.cc-review .bar2.doubt').count()
  out.ccPreviewLabels = await p.locator('.cc-review .sheet2-label').allInnerTexts()
  await p.screenshot({ path: 'shots/dec14-crosscheck.png', fullPage: true })
  await p.getByRole('button', { name: 'Use this chart' }).click(); await p.waitForTimeout(500)
  out.ccRecord = await p.locator('.cc-record summary').innerText()
  await p.getByRole('tab', { name: 'Play' }).click(); await p.waitForTimeout(300)
  out.sheetDoubtBars = await p.locator('.sheet2 .bar2.doubt').count()
  out.sheetDoubtTitle = await p.locator('.sheet2 .bar2.doubt').first().getAttribute('title')
  out.sheetLabels = await p.locator('.sheet2-label').allInnerTexts()
  // survives a reload (normalize keeps crosscheck)
  await p.reload(); await p.waitForTimeout(800)
  out.afterReload = await p.evaluate(() => { const s = Object.values(JSON.parse(localStorage.getItem('practice-coach')).gig.songs).find((x) => x.title === 'Stand by Me'); return { doubts: s.crosscheck && s.crosscheck.doubts.length, sources: s.crosscheck && s.crosscheck.sources.length, form: s.form } })

  // ---- Setlist: timing in the header, per-song length, drag to reorder, print all charts
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('practice-coach')); for (const s of Object.values(d.gig.songs)) if (!s.seconds) s.seconds = 200; localStorage.setItem('practice-coach', JSON.stringify(d)) })
  await p.goto('http://localhost:4173/#/gig/set/' + setId); await p.reload(); await p.waitForTimeout(600)
  out.setStats = await p.locator('.set-stats').innerText()
  const before = await p.locator('.setlist-item .title, .setlist-item a').allInnerTexts()
  const h0 = p.locator('.setlist-item .drag-handle').first()
  const b0 = await h0.boundingBox()
  const b2 = await p.locator('.setlist-item').nth(2).boundingBox()
  await p.mouse.move(b0.x + b0.width / 2, b0.y + b0.height / 2)
  await p.mouse.down()
  await p.mouse.move(b0.x + b0.width / 2, b2.y + b2.height / 2 + 4, { steps: 8 })
  await p.mouse.up(); await p.waitForTimeout(400)
  const after = await p.locator('.setlist-item .title, .setlist-item a').allInnerTexts()
  out.dragMoved = before[0] !== after[0] && after.indexOf(before[0]) === 2
  out.dragBefore = before.slice(0, 3); out.dragAfter = after.slice(0, 3)
  await p.screenshot({ path: 'shots/dec14-setlist.png', fullPage: true })
  await p.locator('a', { hasText: 'Print all charts' }).click(); await p.waitForTimeout(600)
  out.printSongs = await p.locator('.print-set-song').count()
  out.printBar = await p.locator('.print-set-bar').count()
  out.printHead = await p.locator('.print-set-head').innerText().then((t) => t.replace(/\n/g, ' ').slice(0, 120))
  await p.screenshot({ path: 'shots/dec14-print.png', fullPage: true })

  console.log(JSON.stringify(out, null, 1))
  await browser.close()
})().catch((e) => { console.error(e); process.exit(1) })
