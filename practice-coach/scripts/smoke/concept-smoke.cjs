// Smoke (Dec 18, the MVP module): a concept page writes itself through a stubbed /api/concept on
// first open and shows six layers in order; a shape opens the Lab inline with the key row; a use
// case and a backing form loop through the vamp player; case studies open the tabs, the video or
// the ear page; Skip folds a layer and the fold survives a reload; Rewrite sends one layer with a
// note; with the AI off, the seed's presets stand in and nothing is written.
const { chromium } = require('playwright')
const out = {}
;(async () => {
  const browser = await chromium.launch()
  const run = async (configured) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    await ctx.addInitScript(() => {
      try {
        const raw = localStorage.getItem('practice-coach')
        const d = raw ? JSON.parse(raw) : {}
        d.ai = { ...(d.ai || {}), passcode: 'secret' }
        localStorage.setItem('practice-coach', JSON.stringify(d))
      } catch {}
    })
    const calls = []
    await ctx.route('**/api/health', (r) => r.fulfill({ json: { ok: true, ai: configured, passcode: configured } }))
    await ctx.route('**/api/concept', async (r) => {
      const body = JSON.parse(r.request().postData() || '{}')
      calls.push({ layers: body.layers, note: body.note, hasExisting: !!body.existing, genres: body.genres, slug: body.slug })
      await new Promise((res) => setTimeout(res, 300))
      const want = new Set(body.layers)
      r.fulfill({
        json: {
          title: 'Diminished',
          group: 'theory',
          head: want.has('head') ? { line: 'Four notes a minor third apart, so the chord repeats every three frets.', bullets: ['Built from stacked minor thirds: 1 ♭3 ♭5 ♭♭7.', 'Functions as a dominant with a ♭9: G♯°7 is E7♭9 without the root.', 'Most heard between IV and I in soul and gospel, and over the V in jazz.'] } : null,
          shapes: want.has('shapes') ? [{ label: 'G♯°7 arpeggio, 4th position', lab: 'mode=arpeggios&root=Ab&type=dim7&pos=4&pat=ud', note: 'Shift it three frets; nothing changes.' }, { label: 'G half-whole, 2nd position', lab: 'mode=scales&root=G&scale=hwdim&pos=2', note: null }] : null,
          uses: want.has('uses') ? [{ title: '♯iv° between IV and I', genre: 'soul', progression: 'F | F#dim7 | C/G | A7', bpm: 92, what: 'The ♯iv° connects IV to I: the Ray Charles move.', lab: 'mode=chords&root=F#&type=dim7&voicing=drop2&set=1' }, { title: '°7 as the V7♭9', genre: null, progression: 'Dm7 | G#dim7 | Cmaj7 | Cmaj7', bpm: 100, what: 'G♯°7 stands in for G7♭9.', lab: null }] : null,
          cases: want.has('cases')
            ? body.note
              ? [{ title: 'Stormy Monday', artist: 'T-Bone Walker', where: 'bar 8', what: 'the °7 walk-up into the V', how: 'ear', genre: 'blues' }]
              : [
                  { title: 'Satin Doll', artist: 'Joe Pass', where: 'bridge, bar 2', what: 'the °7 passing chord between the ii and the V', how: 'transcription', genre: 'jazz' },
                  { title: 'Minor Swing', artist: 'Django Reinhardt', where: 'every E7 bar of the solo', what: 'runs the °7 arpeggio up the neck into Am', how: 'transcription', genre: 'gypsy jazz' },
                  { title: 'Georgia on My Mind', artist: 'Ray Charles', where: 'bar 2 of the A section', what: 'IV to ♯iv° to I', how: 'ear', genre: 'soul' },
                ]
            : null,
          backing: want.has('backing') ? [{ form: '12-bar blues in G', progression: 'G7 | C7 | G7 | G7 | C7 | C7 | G7 | G7 | D7 | C7 | G7 | D7', bpm: 100, task: 'One °7 run in every V bar, landing on a chord tone.' }, { form: 'ii–V–I in C', progression: 'Dm7 | G7 | Cmaj7 | Cmaj7', bpm: 110, task: 'G♯°7 notes over the G7 bar only.' }] : null,
        },
      })
    })
    const p = await ctx.newPage()
    const errs = []
    p.on('pageerror', (e) => errs.push(String(e)))
    p.on('console', (m) => m.type() === 'error' && !/youtube|ytimg|net::ERR|favicon/i.test(m.text()) && errs.push(m.text()))
    return { ctx, p, calls, errs }
  }
  const B = 'http://localhost:4173/#'

  // ---- AI on: the page writes itself
  {
    const { ctx, p, calls, errs } = await run(true)
    await p.goto(`${B}/concept/diminished`)
    out.writingShown = await p.getByText('The coach is writing this page').isVisible().catch(() => false)
    await p.waitForSelector('.lede', { timeout: 8000 })
    out.h1 = await p.locator('h1').first().innerText()
    out.lede = await p.locator('.lede').innerText()
    out.layers = await p.locator('section.layer h2').allInnerTexts()
    out.navChips = await p.locator('.layer-nav .chip').count()
    out.bullets = await p.locator('.bullets li').count()
    out.firstCall = calls[0]
    // layer 1: a shape opens the Lab inline with the key row
    await p.locator('#layer-shapes .chip').first().click()
    await p.waitForSelector('#layer-shapes .inline-lab-frame', { timeout: 5000 })
    out.labKeys = await p.locator('#layer-shapes .lab-keys .chip').count()
    out.shapeNote = await p.locator('#layer-shapes .small.muted').first().innerText()
    // layer 2: the first use case is open with its loop
    out.useLabel = await p.locator('#layer-uses .vamp-bar, #layer-uses .vamp-bars').count()
    out.useText = await p.locator('#layer-uses .use.open strong').first().innerText()
    out.useLoop = (await p.locator('#layer-uses').innerText()).includes('F | F#dim7 | C/G | A7')
    // layer 4: case studies open the right place
    out.caseButtons = await p.locator('#layer-cases .case .btn').allInnerTexts()
    out.caseHrefs = await p.locator('#layer-cases .case a.btn').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
    // layer 5: two forms, the backing loop
    out.backingChips = await p.locator('#layer-backing .chip').allInnerTexts()
    await p.locator('#layer-backing .chip').nth(1).click()
    out.backingTask = await p.locator('#layer-backing p.small').innerText()
    // skip a layer, reload, still folded
    await p.locator('#layer-uses button[aria-label="Skip Comping use cases"]').click()
    out.foldedNow = await p.locator('#layer-uses.folded').count()
    await p.reload(); await p.waitForSelector('.lede', { timeout: 8000 })
    out.foldedAfterReload = await p.locator('#layer-uses.folded').count()
    out.callsAfterReload = calls.length
    // rewrite one layer with a note
    await p.locator('#layer-cases button[aria-label="Rewrite On the record"]').click()
    await p.locator('#layer-cases input').fill('more blues')
    await p.locator('#layer-cases form button[type=submit]').click()
    await p.waitForFunction(() => document.querySelector('#layer-cases')?.textContent?.includes('Stormy Monday'), null, { timeout: 8000 })
    out.rewriteCall = calls[calls.length - 1]
    out.casesAfter = await p.locator('#layer-cases .case strong').allInnerTexts()
    out.headKept = await p.locator('.bullets li').count()
    await p.screenshot({ path: 'shots/concept-desktop.png', fullPage: true })
    const phone = await ctx.newPage(); await phone.setViewportSize({ width: 390, height: 844 })
    await phone.goto(`${B}/concept/diminished`); await phone.waitForSelector('.lede', { timeout: 8000 })
    await phone.screenshot({ path: 'shots/concept-phone.png', fullPage: true })
    out.errsOn = errs
    await ctx.close()
  }
  // ---- AI off: the seed stands in, nothing is written
  {
    const { ctx, p, calls, errs } = await run(false)
    await p.goto(`${B}/concept/diminished`); await p.waitForTimeout(900)
    out.offCalls = calls.length
    out.offMessage = await p.getByText('writes this page the first time it opens').count()
    out.offShapes = await p.locator('#layer-shapes .chip').allInnerTexts()
    out.offSkipButtons = await p.locator('button[aria-label^="Skip"]').count()
    out.errsOff = errs
    await ctx.close()
  }
  await browser.close()
  console.log(JSON.stringify(out, null, 2))
})().catch((e) => { console.error(e); process.exit(1) })
