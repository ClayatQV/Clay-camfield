import { describe, expect, it } from 'vitest'
import { cleanLabQuery } from '../../api/_lib/lab-vocab'
import { CONCEPTS, conceptLabLinks, searchConcepts } from '../content/conceptMap'
import { LESSONS } from '../content/lessons'
import { STARTS } from '../content/starts'
import { labQuery } from '../lib/lab'
import { practiceKey } from '../lib/time'
import { defaultData, normalize, setData, getData } from '../store/store'
import { startPart } from '../store/actions'
import { itemFromDraft, planFromDraft } from './fromDraft'
import { migrateOldPlans } from './migrate'
import { conceptRef, deriveWeekConcept, findPart, itemHref, itemKeys, itemMinutes, labRef, makeItem, makePart, makePlan, makeWeek, parseRef, refHref, scaleRoutine, songRef, weekMinutes } from './plans'

const TODAY = '2026-12-15' as const
const sameQuery = (q: string | null) => (q === null ? null : [...new URLSearchParams(q)].map(([k, v]) => `${k}=${v}`).sort().join('&'))
const lessonIds = new Set(LESSONS.map((l) => l.id))

describe('the concept map and the suggested starts only use what the app can open', () => {
  it('every seed Lab preset survives the vocabulary check unchanged', () => {
    for (const c of CONCEPTS) {
      for (const l of conceptLabLinks(c)) expect(sameQuery(cleanLabQuery(l.query)), `${c.slug} · ${l.label}`).toBe(sameQuery(l.query))
      for (const id of c.lessons ?? []) expect(lessonIds.has(id), `${c.slug} → ${id}`).toBe(true)
    }
    expect(CONCEPTS.length).toBeGreaterThan(90)
    expect(new Set(CONCEPTS.map((c) => c.slug)).size).toBe(CONCEPTS.length)
    expect(searchConcepts('dimin')[0]?.slug).toBe('diminished')
  })
  it('every suggested start builds a plan whose refs all resolve', () => {
    for (const s of STARTS) {
      const plan = s.build(TODAY)
      expect(plan.weeks).toHaveLength(s.weeks)
      for (const w of plan.weeks) {
        // Dec 18: a module is its concept page; the concept left the items and sits on the module.
        expect(w.concept, `${s.id}: ${w.title}`).toBeTruthy()
        expect(w.items.some((i) => i.ref === conceptRef(w.concept!)), `${s.id}: ${w.title} repeats its concept as an item`).toBe(false)
        expect(w.items.length).toBeGreaterThanOrEqual(2)
        for (const it of w.items) {
          const refs = [it.ref, ...(it.parts ?? []).map((p) => p.ref)].filter((r): r is string => !!r)
          for (const r of refs) {
            const parsed = parseRef(r)
            expect(parsed, r).not.toBeNull()
            if (parsed?.kind === 'lab') expect(sameQuery(cleanLabQuery(parsed.id)), `${s.id}: ${r}`).toBe(sameQuery(parsed.id))
            if (parsed?.kind === 'lesson') expect(lessonIds.has(parsed.id), `${s.id}: ${r}`).toBe(true)
          }
          if (it.kind === 'routine') expect((it.parts ?? []).reduce((t, p) => t + p.minutes, 0)).toBeGreaterThan(20)
        }
      }
    }
  })
})

describe('refs, pages and counted time', () => {
  it('turns refs into pages and back', () => {
    expect(refHref('lesson:joe-pass-satin-doll')).toBe('/lessons/joe-pass-satin-doll')
    expect(refHref('gig:s1')).toBe('/gig/song/s1')
    expect(refHref(conceptRef('diminished'))).toBe('/concept/diminished')
    expect(refHref(labRef('mode=scales&root=G&scale=hwdim&pos=3'), 'i9')).toBe('/lab?mode=scales&root=G&scale=hwdim&pos=3&pi=i9')
    expect(refHref(songRef('Cheek to Cheek', 'Ella & Louis'), 'i2')).toBe('/song?title=Cheek+to+Cheek&artist=Ella+%26+Louis&pi=i2')
    expect(parseRef('song:Cheek to Cheek|Ella')).toEqual({ kind: 'song', id: 'Cheek to Cheek|Ella' })
    expect(parseRef('bogus')).toBeNull()
  })
  it('a generic page opened from an item counts under the item; lessons keep their own key', () => {
    expect(practiceKey('/lab', new URLSearchParams('mode=scales&pi=i9'))).toBe('item:i9')
    expect(practiceKey('/song', new URLSearchParams('title=x&pi=i2'))).toBe('item:i2')
    expect(practiceKey('/lab')).toBe('lab')
    expect(practiceKey('/concept/diminished')).toBe('concept:diminished')
    const lab = makeItem('lab', 'G hwdim', labRef('mode=scales&root=G&scale=hwdim&pos=3'))
    const lesson = makeItem('lesson', 'Satin Doll', 'lesson:joe-pass-satin-doll')
    const routine = makeItem('routine', 'R', null, { parts: [makePart('A', 5, 'lesson:joe-pass-satin-doll'), makePart('B', 10, null)] })
    expect(itemKeys(lab)).toEqual([`item:${lab.id}`])
    expect(itemKeys(lesson)).toEqual([`item:${lesson.id}`, 'lesson:joe-pass-satin-doll'])
    expect(itemKeys(routine)).toContain(`exercise:${routine.parts![0].id}`)
    expect(itemKeys(routine)).toContain('lesson:joe-pass-satin-doll')
    const log = { [TODAY]: { auto: { 'lesson:joe-pass-satin-doll': 600, [`item:${lab.id}`]: 120 }, adjust: 0 }, '2026-12-14': { auto: { [`exercise:${routine.parts![0].id}`]: 300 }, adjust: 0 } }
    expect(itemMinutes(log, lesson, [TODAY])).toBe(10)
    expect(itemMinutes(log, lab, [TODAY])).toBe(2)
    expect(itemMinutes(log, routine, [TODAY, '2026-12-14'])).toBe(15)
    expect(itemHref(routine)).toBe(`/practice/routine/${routine.id}`)
  })
  it('scales a routine to any length, keeping the shares', () => {
    const parts = [makePart('a', 10, null), makePart('b', 10, null), makePart('c', 10, null), makePart('d', 15, null)]
    expect(scaleRoutine(parts, 10).reduce((s, p) => s + p.minutes, 0)).toBe(10)
    expect(scaleRoutine(parts, 720).reduce((s, p) => s + p.minutes, 0)).toBe(720)
    expect(scaleRoutine(parts, 90).map((p) => p.minutes)).toEqual([20, 20, 20, 30])
  })
})

describe('the old plan becomes weeks of items, paused, where it was', () => {
  it('migrates Clay’s original plan when the saved data has no plans', () => {
    const d = normalize({ settings: { planStart: '2026-12-01', sessionLength: 60 } })
    expect(d.activePlanId).toBeNull()
    expect(d.plans).toHaveLength(1)
    const p = d.plans[0]
    expect(p.source).toBe('migrated')
    expect(p.status).toBe('paused')
    expect(p.weeks.length).toBe(26)
    expect(p.current).toBe(2)
    const routine = p.weeks[0].items.find((i) => i.kind === 'routine')
    expect(routine?.parts?.length).toBe(4)
    expect(routine?.parts?.[0].ref?.startsWith('lab:')).toBe(true)
    expect(migrateOldPlans({ plan: null, previousPlan: null, settings: { sessionMinutes: 45, sessionLength: 60, planStart: TODAY, override: null } }, TODAY)[0].weeks[0].items.find((i) => i.kind === 'routine')?.parts?.reduce((s, x) => s + x.minutes, 0)).toBe(45)
  })
  it('round-trips a plan and keeps one plan active', () => {
    const a = makePlan({ title: 'A', source: 'typed', weeks: [makeWeek('w1', 'why', [makeItem('concept', 'Diminished', conceptRef('diminished'))])], status: 'active' }, TODAY)
    const b = makePlan({ title: 'B', source: 'starter', weeks: [makeWeek('w1', '')], status: 'active' }, TODAY)
    const d = normalize({ plans: [a, b], activePlanId: b.id })
    expect(d.plans.map((p) => p.status)).toEqual(['paused', 'active'])
    expect(d.plans[0].weeks[0].items[0]).toMatchObject({ kind: 'concept', title: 'Diminished', ref: 'concept:diminished', done: false })
    expect(normalize({ plans: [{ ...a, weeks: 'nope' }] }).plans).toHaveLength(0)
  })
})

describe('a right turn mid-session logs what was done', () => {
  it('starting another routine’s part logs the first routine as a session', () => {
    const r1 = makeItem('routine', 'Diminished routine', null, { parts: [makePart('E°7 arpeggio', 10, null)] })
    const r2 = makeItem('routine', 'Chord melody routine', null, { parts: [makePart('Drop 2', 10, null)] })
    const plan = makePlan({ title: 'P', source: 'typed', weeks: [makeWeek('w', '', [r1, r2])], status: 'active' }, TODAY)
    setData({ ...defaultData(), plans: [plan], activePlanId: plan.id })
    startPart(TODAY, r1.parts![0].id, r1.id)
    setData({ ...getData(), draft: { ...getData().draft!, elapsed: { [r1.parts![0].id]: 600 }, done: { [r1.parts![0].id]: true }, running: null, startedAt: null } })
    startPart(TODAY, r2.parts![0].id, r2.id)
    const d = getData()
    expect(d.sessions).toHaveLength(1)
    expect(d.sessions[0]).toMatchObject({ routine: 'Diminished routine', routineId: r1.id, minutes: 10, partLabels: ['E°7 arpeggio'] })
    expect(d.draft?.routineId).toBe(r2.id)
    expect(d.draft?.running).toBe(r2.parts![0].id)
    expect(findPart(d, r2.parts![0].id)?.item.title).toBe('Chord melody routine')
  })
})

describe('the coach’s draft becomes a plan of the player’s own', () => {
  it('converts kinds, points songs with transcriptions at the library, keeps routines', () => {
    const plan = planFromDraft(
      {
        title: 'Diminished',
        goal: 'Hear the ♭9.',
        group: 'theory',
        weeks: [
          {
            title: 'The sound',
            why: 'Because.',
            concept: 'Diminished scale',
            items: [
              { kind: 'concept', title: 'Diminished', sub: null, minutes: 10, concept: 'Diminished scale', lab: null, lesson: null, gig: null, song: null, vamp: null, vampBpm: null, parts: null },
              { kind: 'concept', title: 'Tritone sub', sub: null, minutes: 10, concept: 'Tritone substitution', lab: null, lesson: null, gig: null, song: null, vamp: null, vampBpm: null, parts: null },
              { kind: 'lab', title: 'E°7', sub: null, minutes: 5, concept: null, lab: 'mode=arpeggios&root=E&type=dim7&pos=7', lesson: null, gig: null, song: null, vamp: null, vampBpm: null, parts: null },
              { kind: 'song', title: 'Satin Doll', sub: 'bridge', minutes: 20, concept: null, lab: null, lesson: null, gig: null, song: { title: 'Satin Doll', artist: 'Joe Pass', how: 'transcription' }, vamp: null, vampBpm: null, parts: null },
              { kind: 'song', title: 'Obscure', sub: null, minutes: 20, concept: null, lab: null, lesson: null, gig: null, song: { title: 'Obscure Tune', artist: 'Nobody', how: 'ear' }, vamp: null, vampBpm: null, parts: null },
              { kind: 'routine', title: 'Routine', sub: null, minutes: null, concept: null, lab: null, lesson: null, gig: null, song: null, vamp: null, vampBpm: null, parts: [{ title: 'Arp', sub: 'two octaves', minutes: 5, lab: 'mode=arpeggios&root=E&type=dim7&pos=7', lesson: null, song: null, vamp: 'G7 | Cmaj7', vampBpm: 80 }, { title: 'Lines', sub: null, minutes: 10, lab: null, lesson: 'joe-pass-satin-doll', song: null, vamp: null, vampBpm: null }] },
              { kind: 'note', title: 'Done when: a ♭9 lick on any V7', sub: null, minutes: null, concept: null, lab: null, lesson: null, gig: null, song: null, vamp: null, vampBpm: null, parts: null },
            ],
          },
        ],
      },
      'typed',
      TODAY,
    )
    expect(plan.status).toBe('paused')
    const items = plan.weeks[0].items
    // The module IS the concept; the item for that same concept is dropped, another concept stays an item.
    expect(plan.weeks[0].concept).toBe('diminished-scale')
    expect(items.map((i) => i.kind)).toEqual(['concept', 'lab', 'song', 'song', 'routine', 'note'])
    expect(items[0].ref).toBe('concept:tritone-substitution')
    expect(items[1].ref).toBe('lab:mode=arpeggios&root=E&type=dim7&pos=7')
    expect(items[2].ref).toBe('lesson:joe-pass-satin-doll')
    expect(items[3].ref).toBe('ear:Obscure Tune|Nobody')
    expect(items[4].parts?.map((p) => p.ref)).toEqual(['lab:mode=arpeggios&root=E&type=dim7&pos=7', 'lesson:joe-pass-satin-doll'])
    expect(items[4].parts?.[0]).toMatchObject({ vamp: 'G7 | Cmaj7', vampBpm: 80, minutes: 5 })
    expect(itemFromDraft({ kind: 'lab', title: 'x', sub: null, minutes: null, concept: null, lab: null, lesson: null, gig: null, song: null, vamp: null, vampBpm: null, parts: null })).toBeNull()
  })
})

describe('a module is one concept page (Dec 18)', () => {
  it('derives a legacy module’s concept from its first concept item and drops that item', () => {
    const week = makeWeek('Dim', 'why', [makeItem('lab', 'E°7', labRef('mode=arpeggios&root=E&type=dim7&pos=7')), makeItem('concept', 'Diminished', conceptRef('diminished')), makeItem('concept', 'Tritone', conceptRef('tritone-substitution'))])
    const d = deriveWeekConcept(week)
    expect(d.concept).toBe('diminished')
    expect(d.items.map((i) => i.ref)).toEqual(['lab:mode=arpeggios&root=E&type=dim7&pos=7', 'concept:tritone-substitution'])
    // already has one: untouched
    expect(deriveWeekConcept({ ...week, concept: 'intervals' })).toEqual({ ...week, concept: 'intervals' })
    // nothing to take: untouched
    const bare = makeWeek('Bare', '', [makeItem('note', 'Done when')])
    expect(deriveWeekConcept(bare)).toBe(bare)
  })
  it('counts time on the module’s page with its items', () => {
    const week = makeWeek('Dim', '', [makeItem('lab', 'E°7', labRef('mode=arpeggios&root=E&type=dim7&pos=7'))], 'diminished')
    const log = { [TODAY]: { auto: { 'concept:diminished': 600, [`item:${week.items[0].id}`]: 300 }, adjust: 0 } } as never
    expect(weekMinutes(log, week, [TODAY])).toBe(weekMinutes(log, { ...week, concept: null }, [TODAY]) + 10)
  })
  it('normalize derives the concept of a saved module that has none', () => {
    const saved = JSON.parse(JSON.stringify(defaultData()))
    const week = makeWeek('Dim', '', [makeItem('concept', 'Diminished', conceptRef('diminished')), makeItem('note', 'Done when')])
    delete (week as Partial<typeof week>).concept
    saved.plans = [makePlan({ title: 'P', source: 'typed', weeks: [week] }, TODAY)]
    const n = normalize(saved)
    expect(n.plans[0].weeks[0].concept).toBe('diminished')
    expect(n.plans[0].weeks[0].items.map((i) => i.kind)).toEqual(['note'])
    // a module saved with concept: null stays without one (the player cleared it)
    saved.plans[0].weeks[0] = { ...week, concept: null }
    expect(normalize(saved).plans[0].weeks[0].concept).toBeNull()
  })
})
