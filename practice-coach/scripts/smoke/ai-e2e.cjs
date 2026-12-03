// Drives the AI assessment UI against a stand-in server (Playwright route intercepts).
const { chromium } = require('playwright')
const fs = require('fs')
const SP = process.argv[2]
const W = +(process.argv[3] || 1280), H = +(process.argv[4] || 860), tag = process.argv[5] || 'desk'
const fixtureSrc = fs.readFileSync('/home/user/Clay-camfield/practice-coach/src/ai/fixture.ts', 'utf8')
// crude: extract FIXTURE_RESULT by evaluating the TS as JS after stripping types
const js = fixtureSrc.replace(/^import.*$/m, '').replace(/export const FIXTURE_MODULES: AiModule\[\] =/, 'const FIXTURE_MODULES =').replace(/export const FIXTURE_RESULT: AiResult =/, 'globalThis.__R =')
new Function(js)()
const RESULT = globalThis.__R
const kinds = (block, n) => {
  const S = {
    skills: [
      { id: 'x1', kind: 'one', eyebrow: 'Context', prompt: 'How long have you been playing?', options: [{ id: 'lt2', label: 'Under 2 years', sub: null }, { id: '2-5', label: '2–5 years', sub: null }, { id: '5-15', label: '5–15 years', sub: null }, { id: '15', label: '15+ years', sub: null }] },
      { id: 'c1', kind: 'yn', eyebrow: 'Chords', prompt: 'Can you play drop 2 voicings through a ii–V–I at tempo?', level: 3, tag: 'chords:drop2' },
      { id: 'q1', kind: 'quiz', eyebrow: 'Theory · quick check', prompt: 'The ii–V–I in B♭ is…', options: [{ id: 'a', label: 'Cm7 – F7 – B♭maj7', sub: null }, { id: 'b', label: 'Dm7 – G7 – Cmaj7', sub: null }, { id: 'c', label: 'Gm7 – C7 – Fmaj7', sub: null }], correct: 'a' },
      { id: 't1', kind: 'multi', eyebrow: 'Technique', prompt: 'Tap what you can play cleanly.', options: [{ id: 'alt', label: 'Alternate picking', sub: null }, { id: 'leg', label: 'Legato', sub: null }, { id: 'hyb', label: 'Hybrid picking', sub: null }, { id: 'swp', label: 'Sweep picking', sub: null }], noneLabel: 'None yet' },
    ],
    taste: [
      { id: 'g1', kind: 'rank', prompt: 'Pick up to 5 genres, in order.', options: ['Blues', 'Jazz', 'Soul / R&B', 'Funk', 'Rock', 'Country'].map((l) => ({ id: l.toLowerCase().replace(/\W+/g, ''), label: l, sub: null })), max: 5 },
      { id: 'a1', kind: 'grid', eyebrow: 'Blues', prompt: 'Which blues artists do you know?', help: 'Tap once if you know them, twice if you can play their songs.', playLabel: 'can play their songs', options: ['Robert Johnson', 'Muddy Waters', 'T-Bone Walker', 'B.B. King', 'Albert King', 'Freddie King', 'Buddy Guy', 'SRV', 'Robben Ford', 'Eric Gales'].map((l) => ({ id: l.toLowerCase().replace(/\W+/g, '-'), label: l, sub: null })) },
      { id: 'w1', kind: 'one', eyebrow: 'Taste', prompt: 'Which would you most want to learn next?', options: [{ id: 'a', label: 'Wes — “Four on Six” solo', sub: 'Smokin’ at the Half Note' }, { id: 'b', label: 'SRV — “Texas Flood”', sub: null }, { id: 'c', label: 'Cory Wong — “Cosmic Sans”', sub: null }] },
    ],
    vision: [
      { id: 'v1', kind: 'longtext', prompt: 'What would you love to be able to play comfortably and fluidly?', placeholder: 'In your own words', examples: ['Jam at a blues night without freezing up', 'Record a solo I’m proud of'] },
      { id: 'v3', kind: 'text', prompt: 'Name up to 3 songs or solos you’d love to play.', max: 3, placeholder: 'Song or solo — artist' },
      { id: 'v5', kind: 'one', prompt: 'How many minutes a day can you practice?', options: [{ id: '30', label: '30', sub: null }, { id: '45', label: '45', sub: null }, { id: '60', label: '60', sub: null }] },
    ],
  }
  return S[block][n] || null
}
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: W, height: H }, colorScheme: tag === 'mob' ? 'dark' : 'light', serviceWorkers: 'block' })
  const calls = { interview: 0, results: 0, module: 0 }
  await ctx.route('**/api/health', (r) => r.fulfill({ json: { ok: true, ai: true, passcode: true } }))
  await ctx.route('**/api/auth', (r) => (r.request().headers()['x-passcode'] === 'secret' ? r.fulfill({ json: { ok: true } }) : r.fulfill({ status: 401, json: { error: 'Wrong passcode.' } })))
  await ctx.route('**/api/interview', async (r) => {
    calls.interview++
    const body = r.request().postDataJSON()
    const s = kinds(body.block, body.blockAsked)
    const done = !s
    const summary = done ? { skills: 'You know drop 2 and the modes but they don’t show up when you solo yet. Clean 16ths sit near 100 bpm. Correct me if that’s off.', taste: 'Blues is home and deep; jazz is where you’re headed and still mostly unexplored.', vision: 'You want to phrase like a singer over changes, and you named three pieces to get there.' }[body.block] : null
    await new Promise((x) => setTimeout(x, 250))
    r.fulfill({ json: { screens: s ? [s] : [], blockDone: done, summary, notes: 'stub notes' } })
  })
  await ctx.route('**/api/results', async (r) => { calls.results++; await new Promise((x) => setTimeout(x, 400)); const { modules, ...core } = RESULT; r.fulfill({ json: core }) })
  await ctx.route('**/api/songs', async (r) => { calls.songs = (calls.songs || 0) + 1; const body = r.request().postDataJSON(); await new Promise((x) => setTimeout(x, 300)); r.fulfill({ json: { instruction: `Lift the idea in ${body.genre}.`, songs: Array.from({ length: body.count }, (_, i) => ({ title: `${body.genre} song ${calls.songs}-${i + 1}`, artist: 'Someone', note: 'stub', how: 'transcription' })) } }) })
  await ctx.route('**/api/video-search', async (r) => { calls.search = (calls.search || 0) + 1; const b = r.request().postDataJSON(); const ex = new Set(b.exclude || []); const all = [{ id: 'vid00000001', title: `${b.q.split(' guitar')[0]} - Solo with TAB`, channel: 'Tabs Channel', length: '1:02', score: 6, hint: 'Tabs in the title' }, { id: 'vid00000002', title: `${b.q.split(' guitar')[0]} lesson`, channel: 'Teacher', length: '20:00', score: -2, hint: 'A lesson, not a transcription' }]; r.fulfill({ json: { results: all.filter((x) => !ex.has(x.id)), source: 'page' } }) })
  await ctx.route('**/api/recheck', (r) => r.fulfill({ json: { screens: [
    { id: 'rc1', kind: 'quiz', prompt: 'Over G7 resolving to Cmaj7, which note is the guide tone that moves?', options: [{ id: 'f', label: 'F → E' }, { id: 'b', label: 'B → C' }, { id: 'g', label: 'G → A' }], correct: 'f', skill: 'Drop 2 voicings', level: null, tag: 'x', eyebrow: 'Re-check', help: null, max: null, playLabel: null, placeholder: null, examples: null },
    { id: 'rc2', kind: 'yn', prompt: 'Can you play drop 2 voicings through a ii–V–I in all 12 keys at tempo without stopping?', options: null, correct: null, skill: 'Drop 2 voicings', level: 3, tag: 'x', eyebrow: 'Re-check', help: null, max: null, playLabel: null, placeholder: null, examples: null },
  ] } }))
  await ctx.route('**/api/modules', async (r) => { calls.modules = (calls.modules || 0) + 1; await new Promise((x) => setTimeout(x, 400)); r.fulfill({ json: { modules: RESULT.modules } }) })
  await ctx.route('**/api/module', async (r) => { calls.module++; const req = r.request().postDataJSON(); r.fulfill({ json: { ...RESULT.modules[0], id: 'new-' + calls.module, title: 'Module for: ' + req.request.slice(0, 40), towards: null } }) })
  await ctx.route(/fonts|youtube|ytimg|spotify/, (r) => r.abort())
  const p = await ctx.newPage()
  const errs = []; p.on('pageerror', (e) => errs.push(e.message))
  const base = 'http://localhost:4173/#/'
  await p.goto(base + 'assessment'); await p.waitForTimeout(400)
  await p.screenshot({ path: `${SP}/${tag}-hub.png` })
  await p.locator('#pc').fill('wrong'); await p.getByRole('button', { name: 'Unlock' }).click(); await p.waitForTimeout(300)
  await p.locator('#pc').fill('secret'); await p.getByRole('button', { name: 'Unlock' }).click(); await p.waitForTimeout(300)
  await p.locator('.assess-card').getByRole('button', { name: 'Start' }).click(); await p.waitForTimeout(300)
  await p.screenshot({ path: `${SP}/${tag}-intro.png` })
  const shots = new Set()
  for (let i = 0; i < 60; i++) {
    await p.waitForTimeout(120)
    if (p.url().includes('/ai/results')) break
    if (await p.getByRole('button', { name: /^(Begin|Continue)$/ }).count()) { await p.getByRole('button', { name: /^(Begin|Continue)$/ }).click(); continue }
    if (await p.getByRole('button', { name: /Looks right/ }).count()) {
      if (!shots.has('summary')) { shots.add('summary'); await p.screenshot({ path: `${SP}/${tag}-summary.png` }); await p.getByRole('button', { name: 'Correct something' }).click(); await p.locator('textarea').fill('Clean 16ths are more like 110.'); await p.getByRole('button', { name: /Save correction/ }).click() }
      else await p.getByRole('button', { name: /Looks right/ }).click()
      continue
    }
    const q = await p.locator('.assess-q').textContent().catch(() => null)
    if (!q) continue
    if (await p.locator('.grid-tap').count()) { const t = p.locator('.grid-tap'); for (let k = 0; k < 6; k++) await t.nth(k).click(); await t.nth(0).click(); if (!shots.has('grid')) { shots.add('grid'); await p.screenshot({ path: `${SP}/${tag}-grid.png` }) } await p.locator('.assess-body .btn.primary').click(); continue }
    if (await p.locator('textarea').count()) { await p.locator('textarea').fill('Phrase like a singer over the changes.'); await p.getByRole('button', { name: 'Continue' }).click(); continue }
    if (await p.locator('input.input').count()) { await p.locator('input.input').nth(0).fill('Kid Charlemagne solo — Larry Carlton'); await p.getByRole('button', { name: 'Done' }).click(); continue }
    if (await p.locator('.tap').count()) { const t = p.locator('.tap'); await t.nth(0).click(); await t.nth(1).click(); await p.locator('.assess-body .btn.primary').click(); continue }
    if (await p.getByRole('button', { name: 'Yes', exact: true }).count()) { if (!shots.has('yn')) { shots.add('yn'); await p.screenshot({ path: `${SP}/${tag}-yn.png` }) } await p.getByRole('button', { name: 'Yes', exact: true }).click(); continue }
    if (await p.locator('.btn.choice').count()) { await p.locator('.btn.choice').nth(0).click(); continue }
  }
  await p.waitForTimeout(900)
  await p.screenshot({ path: `${SP}/${tag}-results.png`, fullPage: true })
  const type = await p.locator('h1').first().textContent()
  await p.getByRole('link', { name: /Build your practice routine/ }).first().click(); await p.waitForTimeout(900)
  await p.getByRole('button', { name: 'Swap' }).nth(1).click(); await p.waitForTimeout(300)
  await p.getByRole('button', { name: 'Add my own module' }).click()
  await p.getByPlaceholder(/Isn’t She Lovely/).fill('Get my sweep picking clean'); await p.getByRole('button', { name: 'Add module' }).click(); await p.waitForTimeout(300)
  await p.getByRole('button', { name: '3w' }).first().click()
  await p.getByRole('button', { name: '45', exact: true }).click()
  await p.locator('details').first().locator('summary').click(); await p.waitForTimeout(200)
  const firstSel = p.locator('select[id^=genre-]').first()
  await firstSel.selectOption('Gospel / worship'); await p.waitForTimeout(900)
  const genreSongs = await p.locator('.song-list').first().allInnerTexts()
  await p.locator('.song-row button').first().click(); await p.waitForTimeout(900)
  const afterReroll = await p.locator('.song-list').first().allInnerTexts()
  await p.screenshot({ path: 'shots/build-genre.png', fullPage: true })
  globalThis.extra = { genreSongs, afterReroll }
  await p.getByRole('button', { name: 'Move down' }).first().click()
  await p.screenshot({ path: `${SP}/${tag}-build.png`, fullPage: true })
  const titles = await p.locator('.module-card h3').allTextContents()
  await p.getByRole('button', { name: /Make this my plan/ }).click(); await p.waitForTimeout(400)
  const planH1 = await p.locator('h1').first().textContent()
  const blocks = await p.locator('.block-row strong').allTextContents()
  await p.screenshot({ path: `${SP}/${tag}-plan.png` })
  await p.goto(base + 'practice'); await p.waitForTimeout(300)
  const parts = await p.locator('section.part h3').allTextContents()
  const opts = await p.locator('.option-row strong').allTextContents()
  await p.goto(base + ''); await p.waitForTimeout(300)
  await p.screenshot({ path: `${SP}/${tag}-home.png` })
  const home = await p.locator('.milestone strong').allTextContents()
  const store = await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('practice-coach')); return { passcode: d.ai.passcode, corr: d.ai.interview?.corrections, done: d.ai.interview?.done, planBlocks: d.plan.blocks.length } })
  // Application exercise page: songs and the viewer stay in the app
  await p.goto('http://localhost:4173/#/practice/exercise/application'); await p.waitForTimeout(900)
  const chips = await p.locator('.exercise-tool .chip').allInnerTexts()
  const external = await p.locator('a[target=_blank]').evaluateAll((as) => as.map((a) => a.getAttribute('href')).filter((h) => h && /youtube\.com\/results/.test(h)))
  const appLinks = chips
  let songFlow = null
  if (chips.length > 1) { await p.locator('.exercise-tool .chip').nth(1).click(); await p.waitForTimeout(900) }
  const hitCount = await p.locator('.video-hit').count()
  if (hitCount) {
    await p.locator('.video-hit .btn').first().click(); await p.waitForTimeout(500)
    const playing = await p.locator('.video-mount').count()
    await p.getByRole('button', { name: /Video isn't good/ }).click(); await p.waitForTimeout(900)
    const afterReject = await p.locator('.video-hit').allInnerTexts()
    const rerollBtn = await p.getByRole('button', { name: /New song, same idea/ }).count()
    songFlow = { hitCount, playing, afterReject: afterReject.map((t) => t.split('\n')[0]), rerollBtn }
  }
  globalThis.extra = { ...(globalThis.extra || {}), appLinks, external, songFlow }
  // Vamp on a concept page (block 2's concept names Dm7 G7 Cmaj7) and the re-check on its plan page
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('practice-coach') || '{}'); d.settings.override = { block: 2, week: 1 }; localStorage.setItem('practice-coach', JSON.stringify(d)) })
  await p.goto('http://localhost:4173/#/practice/exercise/concept'); await p.reload(); await p.waitForTimeout(600)
  const vampBars = await p.locator('.vamp-bar').allInnerTexts()
  await p.screenshot({ path: 'shots/vamp.png', fullPage: true })
  await p.goto('http://localhost:4173/#/plan/block/2'); await p.waitForTimeout(500)
  const recheckCard = await p.locator('.recheck').count()
  await p.getByRole('button', { name: /Re-check now/ }).click(); await p.waitForTimeout(600)
  await p.getByRole('button', { name: 'F → E' }).click(); await p.waitForTimeout(300)
  await p.getByRole('button', { name: 'No', exact: true }).click(); await p.waitForTimeout(400)
  const st2 = await p.evaluate(() => JSON.parse(localStorage.getItem('practice-coach') || '{}'))
  const drop2 = st2.ai?.result?.skills?.find((x) => x.skill === 'Drop 2 voicings')
  const recheck = { vampBars, recheckCard, rechecks: st2.coach?.rechecks?.length, drop2Level: drop2?.level, drop2Evidence: drop2?.evidence?.slice(-60) }
  globalThis.extra = { ...(globalThis.extra || {}), recheck }
  console.log(JSON.stringify({ calls, type, titles, planH1, blocks, parts, opts, home, store, errs, ...(globalThis.extra || {}) }, null, 1))
  await b.close()
})()
