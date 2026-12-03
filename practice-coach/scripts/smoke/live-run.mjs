// Drives the deployed AI coach with a Clay-like player and prints what it asks and concludes.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

const U = 'https://ai-guitar-coach-pi.vercel.app/api'
const PASS = process.env.PASS
const OUT = process.argv[2]

// Node's fetch ignores the sandbox proxy; curl honours it.
function post(path, body) {
  const raw = execFileSync(
    'curl',
    ['-sS', '-m', '180', '-w', '\n%{http_code}', '-X', 'POST', `${U}/${path}`, '-H', 'content-type: application/json', '-H', `x-passcode: ${PASS}`, '--data-binary', '@-'],
    { input: JSON.stringify(body), maxBuffer: 50e6 },
  ).toString()
  const i = raw.lastIndexOf('\n')
  const status = Number(raw.slice(i + 1))
  const text = raw.slice(0, i)
  let j = {}
  try {
    j = JSON.parse(text)
  } catch {
    j = { error: text.slice(0, 200) }
  }
  if (status >= 400) throw new Error(`${path} ${status}: ${j.error}`)
  return j
}

const has = (s, ...ws) => ws.some((w) => s.toLowerCase().includes(w))

// Clay-ish truth: strong blues/soul player, knows theory, doesn't use advanced stuff when improvising.
function answer(s) {
  const p = `${s.eyebrow ?? ''} ${s.prompt}`
  const opts = s.options ?? []
  switch (s.kind) {
    case 'yn': {
      const L = s.level ?? 2
      if (has(p, 'drop 3', 'chord-melody', 'chord melody', 'negative harmony', 'giant steps', 'coltrane', 'sweep', 'tapping')) return L <= 1 ? 'yes' : 'no'
      if (has(p, 'guide tone', 'outside', 'altered', 'diminished', 'harmonic minor', 'melodic minor', 'drop 2', 'bebop')) return L <= 2 ? 'yes' : 'no'
      if (has(p, '16th', 'sixteenth')) return has(p, '120', '130', '140', '150', '160') ? 'no' : 'yes'
      if (has(p, 'triad', 'pentatonic', 'bend', 'vibrato', 'shuffle', '12-bar', 'click', 'metronome', 'by ear', 'ii–v–i', 'ii-v-i', '7th', 'seventh', 'turnaround', 'comp', 'sing', 'melody')) return L <= 4 ? 'yes' : 'no'
      return L <= 3 ? 'yes' : 'no'
    }
    case 'quiz':
      return s.correct
    case 'one': {
      if (has(p, 'how long', 'years')) return opts.find((o) => has(o.label, '15', '10+', '20'))?.id ?? opts.at(-1).id
      if (has(p, 'highest level', 'played at')) return opts.find((o) => has(o.label, 'tour', 'national', 'pro'))?.id ?? opts.at(-1).id
      if (has(p, 'mostly', 'these days')) return opts.find((o) => has(o.label, 'blues'))?.id ?? opts[0].id
      if (has(p, 'minutes')) return opts.find((o) => o.label.trim().startsWith('45'))?.id ?? opts.find((o) => has(o.label, '60'))?.id ?? opts.at(-1).id
      if (has(p, 'days')) return opts.find((o) => o.label.trim().startsWith('5'))?.id ?? opts.at(-1).id
      if (has(p, 'learn next', 'rather')) return opts.find((o) => has(o.label, 'wes', 'benson', 'carlton', 'gales', 'sharkey', 'stevie'))?.id ?? opts[0].id
      return opts[0].id
    }
    case 'multi': {
      const pick = opts.filter((o) =>
        has(o.label, 'alternate', 'legato', 'hybrid', 'shuffle', '12/8', 'texas', 'chicago', 'bend', 'vibrato', 'call', 'fill', 'metronome', 'drummer', '2 and 4', 'pocket', 'gig', 'record', 'solo', 'changes', 'phras', 'fretboard', 'fast run', 'runs', 'outside', 'melody', 'chord', 'soloist', 'rhythm', 'electric'),
      )
      return (pick.length ? pick : opts.slice(0, 2)).slice(0, s.max ?? 5).map((o) => o.id)
    }
    case 'rank': {
      const order = ['blues', 'soul', 'jazz', 'funk', 'gospel']
      const ids = order.map((g) => opts.find((o) => has(o.label, g))?.id).filter(Boolean)
      return [...new Set(ids)].slice(0, s.max ?? 5)
    }
    case 'grid': {
      const out = {}
      const jazz = has(p, 'jazz')
      opts.forEach((o, i) => {
        if (jazz ? i % 3 === 0 : i % 5 !== 4) out[o.id] = !jazz && i % 2 === 0 ? 2 : 1
      })
      return out
    }
    case 'text':
      if (has(p, 'shaped', 'influence')) return ['B.B. King', 'Stevie Ray Vaughan', 'George Benson', 'Isaiah Sharkey', 'Wes Montgomery'].slice(0, s.max ?? 5)
      if (has(p, 'sound more like', 'sound like')) return ['Isaiah Sharkey', 'Eric Gales', 'Julian Lage'].slice(0, s.max ?? 3)
      return ['Kid Charlemagne solo — Larry Carlton', 'They Can’t Take That Away From Me — Ella & Louis', 'Amazing Grace — Isaiah Sharkey'].slice(0, s.max ?? 3)
    case 'longtext':
      if (has(p, 'inspiring', 'right now', 'work on first')) return 'Diminished and altered licks over dominant chords — I keep hearing them on Robben Ford and Eric Gales records and I want that tension in my blues.'
      return 'Phrase like Louis Armstrong’s trumpet and Stevie’s harmonica over the changes. Every solo should make people cry or give them stank face.'
  }
}

const fmt = (v) => (Array.isArray(v) ? v.join(', ') : typeof v === 'object' && v ? `grid: ${Object.values(v).length} tapped` : String(v))
const t0 = Date.now()
const saved = process.env.RESULTS_ONLY ? JSON.parse(fs.readFileSync(OUT + '/live-turns.json', 'utf8')) : null
const turns = saved?.turns ?? []
const summaries = saved?.summaries ?? {}
let notes = saved?.notes ?? null
let total = turns.length
for (const block of saved ? [] : ['skills', 'taste', 'vision']) {
  let asked = 0
  let done = false
  let guard = 0
  console.log(`\n===== ${block.toUpperCase()} =====`)
  while (!done && guard++ < 30) {
    const t = Date.now()
    const res = post('interview', { block, turns, blockAsked: asked, notes, correction: null, summaries: Object.keys(summaries).length ? summaries : null })
    notes = res.notes
    for (const s of res.screens) {
      const a = answer(s)
      turns.push({ screen: s, answer: a })
      asked++
      total++
      const o = s.options ? ` [${s.options.slice(0, 6).map((x) => x.label).join(' | ')}${s.options.length > 6 ? ' …' : ''}]` : ''
      console.log(`${asked}. (${s.kind}${s.level != null ? ' L' + s.level : ''}) ${s.eyebrow ? s.eyebrow + ' · ' : ''}${s.prompt}${o}\n   → ${fmt(a)}   [${((Date.now() - t) / 1000).toFixed(1)}s, ${res.screens.length} screen(s)]`)
    }
    if (res.blockDone) {
      done = true
      summaries[block] = res.summary
      console.log(`SUMMARY: ${res.summary}`)
    }
  }
}
console.log(`\nTotal screens: ${total} in ${((Date.now() - t0) / 1000 / 60).toFixed(1)} min (incl. network)`)
console.log('NOTES:', notes)
fs.writeFileSync(OUT + '/live-turns.json', JSON.stringify({ turns, summaries, notes }, null, 1))
const tr = Date.now()
const core = post('results', { turns, notes, summaries, corrections: null })
console.log(`core done in ${((Date.now() - tr) / 1000).toFixed(0)}s`)
const tm = Date.now()
const result = { ...core, modules: post('modules', { turns, core }).modules }
console.log('LISTEN ALBUMS:', (core.taste.listening || []).map((l) => l.artist + ' — ' + l.album).join(' | '))
console.log(`modules done in ${((Date.now() - tm) / 1000).toFixed(0)}s`)
console.log(`\n===== RESULTS (${((Date.now() - tr) / 1000).toFixed(0)}s) =====`)
console.log('TYPE:', result.profile.type, '| trust', result.profile.trust)
for (const r of result.profile.read) console.log(' -', r)
console.log('SKILLS:', result.skills.map((s) => `${s.skill}=${s.level}`).join(' · '))
console.log('GAPS:', result.gaps.map((g) => `${g.skill} ${g.from}→${g.to}`).join(' · '))
console.log('PIECES:', result.vision.pieces.map((p) => `${p.title}: missing ${p.missing.join('/')}`).join(' | '))
console.log('TASTE:', result.taste.genres.map((g) => `${g.rank}.${g.name}(${g.depth})`).join(' '), '|', result.taste.dimensions.map((d) => d.lean).join('; '))
console.log('LISTEN:', result.taste.listening.map((l) => l.artist).join(', '))
console.log('MODULES:')
for (const m of result.modules) console.log(` - [${m.weeks}w] ${m.title}${m.towards ? ' → ' + m.towards : ''}\n     why: ${m.why}\n     warmups: ${m.warmups.map((w) => w.label + (w.lab ? ' (lab)' : '')).join(' / ')} · songs: ${m.application.songs.map((s) => s.title).join(', ')}`)
fs.writeFileSync(OUT + '/live-result.json', JSON.stringify({ turns, summaries, notes, result }, null, 1))
