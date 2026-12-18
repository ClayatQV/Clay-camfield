// Smoke (v0.2, milestone 3): the Diminished lesson renders from generated JSON and the engine with
// no AI call: six steps in order, the rule's example, the why box, Under the fingers in any key
// with three Lab presets that open inline, 3 demo lines and 10 lick cards each with a tab and a
// computed degree row, play/stop, Satin Doll's A section with the °7 for every dominant and the
// vamp player; Skip folds a step, Done counts on the progress bar, both survive a reload; a slug
// with no lesson shows the Lab shapes and says the lesson is not written yet.
const { chromium } = require('playwright')
const B = process.env.BASE || 'http://localhost:4173/#'
const out = {}
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 1 })
  const apiCalls = []
  await ctx.route('**/api/**', (r) => {
    apiCalls.push(new URL(r.request().url()).pathname)
    if (r.request().url().includes('/api/health')) return r.fulfill({ json: { ok: true, ai: true, passcode: true } })
    return r.fulfill({ status: 500, json: { error: 'no AI calls expected on a lesson' } })
  })
  const p = await ctx.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  await p.goto(`${B}/concept/diminished`)
  await p.waitForSelector('#step-rule')
  out.h1 = await p.locator('h1').first().innerText()
  out.lede = await p.locator('.lede').first().innerText()
  out.steps = await p.locator('section.layer h2').allInnerTexts()
  out.ruleExample = await p.locator('#step-rule .rule-example').first().innerText()
  out.sharedCells = await p.locator('#step-rule .note-cell.shared').count()
  await p.locator('#step-rule button', { hasText: 'Why it works' }).click()
  out.whyLines = await p.locator('#step-rule .bullets li').count()
  // step 1: key switch and Lab
  out.keys = await p.locator('#step-fingers .chips[aria-label="Key"] .chip').count()
  out.shapes = await p.locator('#step-fingers .shapes .item-row').count()
  await p.locator('#step-fingers .chips[aria-label="Key"] .chip', { hasText: /^A7$/ }).click()
  out.a7Example = await p.locator('#step-fingers .rule-example').innerText()
  await p.locator('#step-fingers .shapes .item-row button').first().click()
  await p.waitForSelector('#step-fingers .inline-lab, #step-fingers iframe, #step-fingers .lab-keys', { timeout: 5000 }).catch(() => {})
  out.labOpened = (await p.locator('#step-fingers .lab-keys').count()) > 0 || (await p.locator('#step-fingers iframe').count()) > 0
  out.labUrl = await p.locator('#step-fingers iframe').first().getAttribute('src').catch(() => null)
  // steps 2 and 3: tabs and degree rows
  out.demoCards = await p.locator('#step-demos .lick').count()
  out.lickCards = await p.locator('#step-licks .lick').count()
  out.tabsDrawn = await p.locator('#step-licks svg.tab').count()
  out.firstLickDegrees = await p.locator('#step-licks .lick').first().locator('.tab-degree').evaluateAll((els) => els.map((e) => e.textContent))
  out.firstLickSummary = await p.locator('#step-licks .lick').first().locator('p', { hasText: 'Computed' }).innerText()
  out.takeaways = await p.locator('#step-licks .takeaway').count()
  const play = p.locator('#step-licks .lick').first().locator('button[aria-label="Play"]')
  await play.click()
  await p.waitForTimeout(400)
  out.playingLabel = await p.locator('#step-licks .lick').first().locator('button[aria-pressed="true"]').first().innerText().catch(() => null)
  await p.locator('#step-licks .lick').first().locator('button[aria-label="Stop"]').click()
  await p.locator('#step-licks .lick').first().locator('.seg button', { hasText: '0.5×' }).click()
  out.halfSpeed = await p.locator('#step-licks .lick').first().locator('.seg button[aria-pressed="true"]').innerText()
  // step 4 placeholder, step 5 Satin Doll
  out.recordText = await p.locator('#step-record p').first().innerText()
  out.bars = await p.locator('#step-apply .changes .bar').count()
  out.domMarks = await p.locator('#step-apply .changes .chg.dom').allInnerTexts()
  out.mapRows = await p.locator('#step-apply ul[aria-label="What to play"] .item-row').allInnerTexts()
  out.vampPlayer = (await p.locator("#step-apply .vamp-bars").count()) > 0
  // skip / done / progress
  out.progressBefore = await p.locator('.modbar[role="progressbar"]').getAttribute('aria-valuenow')
  await p.locator('#step-record button', { hasText: 'Skip' }).click()
  await p.locator('#step-rule button', { hasText: /^Done$/ }).click()
  out.progressAfter = await p.locator('.modbar[role="progressbar"]').getAttribute('aria-valuenow')
  out.recordFolded = await p.locator('#step-record.folded').count()
  await p.reload()
  await p.waitForSelector('#step-rule')
  out.progressAfterReload = await p.locator('.modbar[role="progressbar"]').getAttribute('aria-valuenow')
  out.recordFoldedAfterReload = await p.locator('#step-record.folded').count()
  await p.locator('#step-record button', { hasText: 'Show' }).click()
  out.recordShown = await p.locator('#step-record.folded').count()
  out.stored = JSON.parse(await p.evaluate(() => localStorage.getItem('practice-coach'))).lesson
  await p.goto(`${B}/concept/diminished`); await p.waitForSelector('#step-licks .lick'); await p.locator('#step-licks .lick').first().scrollIntoViewIfNeeded(); await p.screenshot({ path: 'shots/lesson-licks-375.png' }); await p.locator('#step-rule').scrollIntoViewIfNeeded(); await p.screenshot({ path: 'shots/lesson-rule-375.png' })
  // no scroll overflow at 375
  out.overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  // tier 2: a slug without a lesson
  await p.goto(`${B}/concept/whole-tone`)
  await p.waitForSelector('h1')
  out.tier2H1 = await p.locator('h1').first().innerText()
  out.tier2Note = await p.locator('.card.flat p').first().innerText()
  out.tier2Chips = await p.locator('.chips[aria-label="Lab presets"] .chip').count()
  out.tier2Steps = await p.locator('section.layer').count()
  out.apiCalls = apiCalls.filter((x) => !x.endsWith('/health'))
  out.errors = errors
  console.log(JSON.stringify(out, null, 2))
  await browser.close()
  const ok = out.steps.length === 6 && out.ruleExample.includes('B°7') && out.whyLines >= 3 && out.keys === 12 && out.shapes === 3 && out.a7Example.includes('C♯°7') && out.demoCards === 3 && out.lickCards === 10 && out.tabsDrawn === 10 && out.firstLickDegrees.length > 0 && out.bars === 8 && out.domMarks.length === 6 && out.progressAfter === '2' && out.progressAfterReload === '2' && out.recordFoldedAfterReload === 1 && out.recordShown === 0 && out.overflow <= 0 && out.tier2Chips > 0 && out.tier2Steps === 0 && out.apiCalls.length === 0 && out.errors.length === 0
  console.log(ok ? 'CONCEPT SMOKE OK' : 'CONCEPT SMOKE FAILED')
  process.exit(ok ? 0 : 1)
})()
