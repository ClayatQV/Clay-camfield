// Drives the deployed AI coach with a named sample player and writes <out>/<persona>-{turns,result}.json.
// Usage: PASS=... node personas.mjs <persona> <outdir>
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

const U = 'https://ai-guitar-coach-pi.vercel.app/api'
const PASS = process.env.PASS
const [NAME, OUT] = process.argv.slice(2)

function post(path, body) {
  const raw = execFileSync(
    'curl',
    ['-sS', '-m', '240', '-w', '\n%{http_code}', '-X', 'POST', `${U}/${path}`, '-H', 'content-type: application/json', '-H', `x-passcode: ${PASS}`, '--data-binary', '@-'],
    { input: JSON.stringify(body), maxBuffer: 50e6 },
  ).toString()
  const i = raw.lastIndexOf('\n')
  const status = Number(raw.slice(i + 1))
  let j = {}
  try {
    j = JSON.parse(raw.slice(0, i))
  } catch {
    j = { error: raw.slice(0, 200) }
  }
  if (status >= 400) throw new Error(`${path} ${status}: ${j.error}`)
  return j
}

const has = (s, ...ws) => ws.some((w) => s.toLowerCase().includes(w.toLowerCase()))

/* Each persona is a "truth": what they can do, phrased as keyword lists matched against question text.
   strong: yes up to level 3 (fluid) · mid: yes at level 1 (know), 2 (apply) → no at 3 · weak: no (or "unsure" when jargon)
   defaultLevel: yes when the question's level <= this. quiz: probability of a right answer. */
const PERSONAS = {
  'beginner-rock': {
    years: ['under 2', '1', '2'],
    done: ['home', 'friends'],
    learned: ['youtube', 'app'],
    strong: ['open chord', 'power chord', 'down-pick', 'downpick', 'strum', 'tune'],
    mid: ['barre', 'pentatonic', 'palm mut', 'chromatic', 'metronome', 'click'],
    weak: ['triad', 'inversion', 'arpeggio', 'mode', 'dorian', 'mixolydian', 'drop 2', 'ii–v', 'ii-v', '7th', 'seventh', 'altered', 'diminished', 'by ear', 'transcri', 'read', 'sweep', 'tap', 'legato', 'bend', 'vibrato', 'swing', 'shuffle', 'comp'],
    defaultLevel: 0,
    quiz: 0.3,
    tempo: ['under 80', '80'],
    genres: ['rock', 'metal', 'blues', 'pop', 'punk'],
    gridKnow: 0.5,
    gridPlay: 0.1,
    influences: ['Slash', 'Angus Young', 'Dave Grohl'],
    soundLike: ['Slash', 'Tom Morello'],
    pieces: ['Sweet Child O’ Mine intro — Guns N’ Roses', 'Back in Black — AC/DC', 'Wonderwall — Oasis'],
    vision: 'Play along with records without stopping and jam with my friends in the garage. I want to play the intro to Sweet Child clean and not mess up the chords in Wonderwall.',
    inspiring: 'The Sweet Child O’ Mine intro. I can play the first few notes slowly and I want the whole thing at speed.',
    where: ['home', 'friends', 'jam'],
    minutes: '30',
    days: '4',
    likes: ['slash', 'ac/dc', 'nirvana', 'foo', 'green day', 'oasis'],
  },
  worship: {
    years: ['5–10', '5-10', '8'],
    done: ['church', 'worship'],
    learned: ['youtube', 'chord chart', 'nashville', 'jamming', 'routine'],
    strong: ['open chord', 'barre', 'capo', 'strum', 'dynamic', 'follow', 'leader', 'nashville', 'number', 'click', 'metronome', 'swell', 'delay', 'pad', 'in-ear', 'chart'],
    mid: ['triad', 'inversion', 'pentatonic', 'major scale', 'suspended', 'sus', 'add9', 'fill', 'lead line', 'melody'],
    weak: ['arpeggio', 'mode', 'dorian', 'mixolydian', 'drop 2', 'ii–v', 'ii-v', 'altered', 'diminished', 'bebop', 'sweep', 'tap', 'transcri', 'solo over changes', 'improvis', 'by ear', 'bend'],
    defaultLevel: 1,
    quiz: 0.6,
    tempo: ['80–100', '80-100', '100'],
    genres: ['gospel', 'worship', 'pop', 'folk', 'country', 'rock'],
    gridKnow: 0.7,
    gridPlay: 0.4,
    influences: ['Lincoln Brewster', 'John Mayer', 'Nigel Hendroff', 'Chris Tomlin'],
    soundLike: ['Lincoln Brewster', 'John Mayer'],
    pieces: ['Goodness of God — Bethel (lead parts)', 'Gravity — John Mayer', 'Reckless Love — Cory Asbury'],
    vision: 'Play tasteful lead parts and fills on the worship team instead of just strumming. Ambient swells, melodic lines that fit the song, confident when the leader changes the set on the fly.',
    inspiring: 'Lead lines like Lincoln Brewster plays, and the Gravity solo. I want to add melody to songs without stepping on the vocal.',
    where: ['church', 'worship'],
    minutes: '30',
    days: '5',
    likes: ['brewster', 'mayer', 'hillsong', 'bethel', 'elevation', 'tomlin'],
  },
  country: {
    years: ['10–20', '10-20', '12'],
    done: ['paid', 'band', 'gig', 'bar'],
    learned: ['ear', 'transcri', 'jamming', 'youtube', 'routine'],
    strong: ['hybrid', 'chicken', 'bend', 'double stop', 'double-stop', 'capo', 'open chord', 'pentatonic', 'mixolydian', 'shuffle', 'train beat', 'click', 'metronome', 'by ear', 'pedal steel', 'bluegrass', 'crosspick', 'banjo roll', 'telecaster', 'b-bender', 'behind the nut', 'open string'],
    mid: ['triad', 'inversion', 'arpeggio', '7th', 'seventh', 'dominant', 'ii–v', 'ii-v', 'major scale', 'swing', 'western swing', 'jazz chord', 'drop 2', 'diminished'],
    weak: ['altered', 'melodic minor', 'harmonic minor', 'bebop', 'modes', 'lydian', 'locrian', 'sweep', 'tap', 'read', 'chord-melody', 'chord melody'],
    defaultLevel: 2,
    quiz: 0.8,
    tempo: ['120–140', '120-140', '140'],
    genres: ['country', 'bluegrass', 'rock', 'blues', 'americana'],
    gridKnow: 0.85,
    gridPlay: 0.6,
    influences: ['Brent Mason', 'Brad Paisley', 'Albert Lee', 'Johnny Hiland', 'Danny Gatton'],
    soundLike: ['Brent Mason', 'Daniel Donato'],
    pieces: ['Hot Wired — Brent Mason', 'Workin’ Man Blues — Merle Haggard (Roy Nichols solo)', 'Folsom Prison Blues — Johnny Cash (solo)'],
    vision: 'Burn on a Telecaster at a dance hall and still play tasteful behind the singer. Fast clean hybrid-picked runs that land on the chord, and know the classic solos note for note.',
    inspiring: 'Brent Mason’s Hot Wired. Those banjo-roll runs and the open-string licks. I want that fluency.',
    where: ['gig', 'band', 'bar', 'dance'],
    minutes: '45',
    days: '6',
    likes: ['mason', 'paisley', 'albert lee', 'gatton', 'hiland', 'donato', 'vince gill', 'buckaroos', 'nichols', 'owens'],
  },
  metal: {
    years: ['5–10', '5-10', '6'],
    done: ['band', 'friends', 'record', 'video', 'online'],
    learned: ['youtube', 'tab', 'routine', 'guitar pro'],
    strong: ['alternate', '16th', 'sixteenth', 'sweep', 'tap', 'legato', 'palm mut', 'down-pick', 'downpick', 'gallop', 'harmonic minor', 'minor scale', 'natural minor', 'pentatonic', 'tremolo', 'click', 'metronome', 'drop tun', 'string skip', 'economy', 'power chord'],
    mid: ['mode', 'phrygian', 'dorian', 'lydian', 'arpeggio', 'triad', 'inversion', 'major scale', 'diminished', 'tapping', 'read', 'tab', 'theory', 'interval', 'key'],
    weak: ['drop 2', 'ii–v', 'ii-v', '7th chord', 'seventh chord', 'comp', 'swing', 'shuffle', 'by ear', 'transcri', 'jazz', 'altered', 'bebop', 'walking', 'chord-melody', 'chord melody', 'bend in tune', 'blues'],
    defaultLevel: 2,
    quiz: 0.5,
    tempo: ['160', '140+', '140–160', '140-160'],
    genres: ['metal', 'rock', 'fusion', 'classical', 'prog'],
    gridKnow: 0.8,
    gridPlay: 0.5,
    influences: ['Jason Richardson', 'Tim Henson', 'John Petrucci', 'Yngwie Malmsteen', 'Plini'],
    soundLike: ['Plini', 'Tim Henson', 'Guthrie Govan'],
    pieces: ['The Glass Prison — Dream Theater (solo)', 'Playing God — Polyphia', 'Far Beyond the Sun — Yngwie Malmsteen'],
    vision: 'Write and record my own instrumental tracks with solos that are melodic, not just fast. Phrase like Plini and Guthrie, with the chord stuff Polyphia does, and have the speed when I want it.',
    inspiring: 'Melodic phrasing and the chordal, fingerstyle-ish stuff Tim Henson does. I have speed; I want it to sound like music.',
    where: ['record', 'video', 'online', 'home'],
    minutes: '60',
    days: '6',
    likes: ['plini', 'polyphia', 'henson', 'govan', 'petrucci', 'richardson', 'intervals', 'animals as leaders', 'tosin'],
  },
  'jazz-student': {
    years: ['2–5', '2-5', '4'],
    done: ['school', 'college', 'jam', 'student', 'combo', 'ensemble'],
    learned: ['formal', 'school', 'teacher', 'book', 'transcri', 'routine'],
    strong: ['mode', 'dorian', 'mixolydian', 'lydian', 'major scale', 'melodic minor', 'harmonic minor', 'arpeggio', 'triad', 'inversion', 'drop 2', 'drop 3', 'shell', 'ii–v', 'ii-v', '7th', 'seventh', 'read', 'notation', 'theory', 'interval', 'key', 'guide tone', 'chord tone', 'bebop scale', 'altered', 'diminished', 'tritone', 'name'],
    mid: ['click', 'metronome', 'swing', 'comp', 'walking', 'improvis', 'solo', 'by ear', 'sing', 'play back', 'standard', 'tune', 'head', 'chord-melody', 'chord melody', 'alternate', 'legato'],
    weak: ['repertoire', 'start to finish', 'from memory', 'no chart', 'bend', 'vibrato', 'shuffle', 'blues feel', 'hybrid', 'sweep', 'tap', 'gig', 'fluid', 'without thinking', 'any key at tempo', 'at tempo'],
    defaultLevel: 1,
    quiz: 0.95,
    tempo: ['100–120', '100-120', '120'],
    genres: ['jazz', 'fusion', 'brazilian', 'latin', 'r&b', 'soul', 'classical'],
    gridKnow: 0.9,
    gridPlay: 0.3,
    influences: ['Pat Metheny', 'Kurt Rosenwinkel', 'Julian Lage', 'Wes Montgomery', 'Jim Hall'],
    soundLike: ['Julian Lage', 'Peter Bernstein', 'Gilad Hekselman'],
    pieces: ['Bright Size Life — Pat Metheny', 'Stella by Starlight (chord melody)', 'Four on Six — Wes Montgomery'],
    vision: 'Sound like a real jazz player at a jam session, not a theory book. Swing hard, know 50 tunes from memory, and play lines that come from my ear instead of a scale chart.',
    inspiring: 'Getting standards under my fingers and actually swinging. I know the theory; I want to stop thinking and start playing.',
    where: ['jam', 'session', 'gig', 'school'],
    minutes: '90',
    days: '6',
    likes: ['metheny', 'rosenwinkel', 'lage', 'wes', 'jim hall', 'bernstein', 'hekselman', 'grant green', 'kenny burrell', 'joe pass'],
  },
}

const P = PERSONAS[NAME]
if (!P || !OUT || !PASS) {
  console.error('usage: PASS=... node personas.mjs <' + Object.keys(PERSONAS).join('|') + '> <outdir>')
  process.exit(2)
}
// Deterministic pseudo-random per persona so runs are repeatable.
let seed = [...NAME].reduce((a, c) => a + c.charCodeAt(0), 7)
const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)

const pickBy = (opts, keys, fallback) => opts.find((o) => has(o.label, ...keys)) ?? fallback
const n = (x) => x.toLowerCase()

function answer(s) {
  const p = `${s.eyebrow ?? ''} ${s.prompt}`
  const opts = s.options ?? []
  switch (s.kind) {
    case 'yn': {
      const L = s.level ?? 2
      if (has(p, ...P.weak)) return P.defaultLevel === 0 && has(p, 'drop', 'ii', 'mode', 'altered', 'diminished', 'arpeggio') ? 'unsure' : 'no'
      if (has(p, ...P.strong)) return L <= 3 ? 'yes' : 'no'
      if (has(p, ...P.mid)) return L <= 2 ? 'yes' : 'no'
      return L <= P.defaultLevel ? 'yes' : 'no'
    }
    case 'quiz': {
      if (rnd() < P.quiz) return s.correct
      const wrong = opts.filter((o) => o.id !== s.correct)
      return wrong[Math.floor(rnd() * wrong.length)]?.id ?? s.correct
    }
    case 'one': {
      if (has(p, 'how long', 'years', 'playing guitar')) return pickBy(opts, P.years, opts[1] ?? opts[0]).id
      if (has(p, 'minutes')) return (opts.find((o) => o.label.trim().startsWith(P.minutes)) ?? opts.at(-1)).id
      if (has(p, 'days')) return (opts.find((o) => o.label.trim().startsWith(P.days)) ?? opts.at(-1)).id
      if (has(p, 'tempo', 'bpm', 'top speed', 'how fast')) return pickBy(opts, P.tempo, opts[Math.floor(opts.length / 2)]).id
      if (has(p, 'where', 'see yourself', 'play these')) return pickBy(opts, P.where, opts[0]).id
      if (has(p, 'learn next', 'rather', 'learn first', 'most want')) return pickBy(opts, P.likes, opts[1] ?? opts[0]).id
      if (has(p, 'how many songs', 'repertoire', 'start to finish')) return pickBy(opts, P.defaultLevel >= 2 ? ['25', '50'] : ['under 10', '10'], opts[0]).id
      const liked = pickBy(opts, [...P.strong, ...P.mid, ...P.likes], null)
      return (liked ?? opts[0]).id
    }
    case 'multi': {
      const pick = opts.filter((o) => has(o.label, ...P.strong, ...P.done, ...P.learned, ...P.likes, ...(P.defaultLevel >= 1 ? P.mid : [])))
      if (has(p, 'what about', 'want to be able to play', 'want to learn')) {
        // Vision/wants: pick 2–3 by taste, not by skill.
        const want = opts.filter((o) => !has(o.label, 'note for note', 'whole', 'entire')).slice(0, 3)
        return (want.length ? want : opts.slice(0, 2)).map((o) => o.id)
      }
      return pick.slice(0, s.max ?? 6).map((o) => o.id)
    }
    case 'rank': {
      const ids = P.genres.map((g) => opts.find((o) => has(o.label, g) && o.id !== 'other')?.id).filter(Boolean)
      const out = [...new Set(ids)]
      if (out.length < 3 && opts.some((o) => o.id === 'other')) out.push('other:' + P.genres.find((g) => !opts.some((o) => has(o.label, g))))
      return out.slice(0, s.max ?? 5)
    }
    case 'grid': {
      const out = {}
      opts.forEach((o) => {
        const r = rnd()
        if (r < P.gridPlay) out[o.id] = 2
        else if (r < P.gridKnow) out[o.id] = 1
      })
      return out
    }
    case 'text':
      if (has(p, 'shaped', 'influence')) return P.influences.slice(0, s.max ?? 5)
      if (has(p, 'sound more like', 'sound like')) return P.soundLike.slice(0, s.max ?? 3)
      return P.pieces.slice(0, s.max ?? 3)
    case 'longtext':
      if (has(p, 'inspiring', 'right now', 'work on first')) return P.inspiring
      return P.vision
  }
}

const fmt = (v) => (Array.isArray(v) ? v.join(', ') : typeof v === 'object' && v ? `grid: ${Object.values(v).length} selected` : String(v))
const t0 = Date.now()
const saved = process.env.RESULTS_ONLY ? JSON.parse(fs.readFileSync(`${OUT}/${NAME}-turns.json`, 'utf8')) : null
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
      turns.push({ block, screen: s, answer: a })
      asked++
      total++
      const o = s.options ? ` [${s.options.slice(0, 6).map((x) => x.label).join(' | ')}${s.options.length > 6 ? ' …' : ''}]` : ''
      console.log(`${asked}. (${s.kind}${s.level != null ? ' L' + s.level : ''}) ${s.eyebrow ? s.eyebrow + ' · ' : ''}${s.prompt}${o}\n   → ${fmt(a)}   [${((Date.now() - t) / 1000).toFixed(1)}s]`)
    }
    if (res.blockDone) {
      done = true
      summaries[block] = res.summary
      console.log(`SUMMARY: ${res.summary}`)
    }
  }
}
console.log(`\nTotal screens: ${total} in ${((Date.now() - t0) / 1000 / 60).toFixed(1)} min`)
console.log('NOTES:', notes)
fs.writeFileSync(`${OUT}/${NAME}-turns.json`, JSON.stringify({ turns, summaries, notes }, null, 1))
const tr = Date.now()
const core = post('results', { turns, notes, summaries, corrections: null })
console.log(`core done in ${((Date.now() - tr) / 1000).toFixed(0)}s`)
const tm = Date.now()
let mods
for (let attempt = 1; ; attempt++) {
  try {
    mods = post('modules', { turns, core }).modules
    break
  } catch (e) {
    console.log(`modules attempt ${attempt} failed: ${e.message}`)
    if (attempt >= 2) throw e
  }
}
const result = { ...core, modules: mods }
console.log(`modules done in ${((Date.now() - tm) / 1000).toFixed(0)}s`)
console.log(`\n===== RESULTS =====`)
console.log('TYPE:', result.profile.type, '| trust', result.profile.trust)
for (const r of result.profile.read) console.log(' -', r)
console.log('SKILLS:', result.skills.map((s) => `${s.skill}=${s.level}`).join(' · '))
console.log('GAPS:', result.gaps.map((g) => `${g.skill} ${g.from}→${g.to}`).join(' · '))
console.log('PIECES:', result.vision.pieces.map((p) => `${p.title}: missing ${p.missing.join('/')}`).join(' | '))
console.log('TASTE:', result.taste.genres.map((g) => `${g.rank}.${g.name}(${g.depth})`).join(' '), '|', result.taste.dimensions.map((d) => d.lean).join('; '))
console.log('LISTEN:', result.taste.listening.map((l) => `${l.artist} — ${l.album}`).join(' | '))
console.log('MODULES:')
for (const m of result.modules)
  console.log(
    ` - [${m.weeks}w] ${m.title}${m.towards ? ' → ' + m.towards : ''}\n     why: ${m.why}\n     warmups: ${m.warmups.map((w) => w.label + (w.lab ? ' (lab)' : '')).join(' / ')} · songs: ${m.application.songs.map((s) => `${s.title}${s.how === 'ear' ? ' [ear]' : ''}`).join(', ')}\n     done: ${m.doneWhen.join(' · ')}`,
  )
fs.writeFileSync(`${OUT}/${NAME}-result.json`, JSON.stringify({ turns, summaries, notes, result }, null, 1))
