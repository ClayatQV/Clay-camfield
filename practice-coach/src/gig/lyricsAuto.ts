/**
 * Turn fetched plain lyrics into Clay's condensed sheet: stanzas become
 * sections, a stanza that repeats becomes one Chorus shown once and referred
 * to by name afterwards, and the form records the real order.
 */
import type { GigSection } from '../store/store'

const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim()

function similar(a: string[], b: string[]): boolean {
  if (!a.length || !b.length) return false
  const A = new Set(a.map(norm))
  const hits = b.filter((l) => A.has(norm(l))).length
  return hits / Math.max(a.length, b.length) >= 0.7
}

export type Structured = { sections: GigSection[]; form: string[] }

/** Plain lyrics (blank-line stanzas, maybe with [Chorus] style headings) → unique sections + form. */
export function structureLyrics(plain: string): Structured {
  const text = plain.replace(/\r/g, '')
  // Split on blank lines; a bracketed heading starts a stanza and names it.
  const stanzas: { label: string | null; lines: string[] }[] = []
  let cur: { label: string | null; lines: string[] } | null = null
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    const head = line.match(/^\[([^\]]+)\]$/) ?? line.match(/^(verse\s*\d*|chorus\s*\d*|pre-?chorus|bridge|intro|outro|hook|refrain|tag|interlude)\s*:?$/i)
    if (head) {
      cur = { label: head[1].trim(), lines: [] }
      stanzas.push(cur)
      continue
    }
    if (!line) {
      if (cur && cur.lines.length) cur = null
      continue
    }
    if (!cur) {
      cur = { label: null, lines: [] }
      stanzas.push(cur)
    }
    cur.lines.push(line)
  }
  const filled = stanzas.filter((s) => s.lines.length)
  // Group repeated stanzas.
  const groups: { label: string | null; lines: string[]; count: number; first: number }[] = []
  const order: number[] = []
  filled.forEach((s, i) => {
    const g = groups.findIndex((x) => similar(x.lines, s.lines))
    if (g >= 0) {
      groups[g].count++
      if (s.lines.length > groups[g].lines.length) groups[g].lines = s.lines
      order.push(g)
    } else {
      groups.push({ label: s.label, lines: s.lines, count: 1, first: i })
      order.push(groups.length - 1)
    }
  })
  // Name the groups: explicit headings win; the most-repeated stanza is the chorus; short repeats are tags;
  // a one-off stanza after the chorus with two or more verses before it is the bridge; the rest are verses.
  const repeated = groups.filter((g) => g.count > 1 && !g.label)
  const labeledChorus = groups.find((g) => g.label && /^c/i.test(normalizeLabel(g.label)))
  const chorus = labeledChorus ?? (repeated.length ? repeated.reduce((a, b) => (b.count > a.count ? b : a)) : null)
  const names: string[] = groups.map((g) => (g.label ? normalizeLabel(g.label) : ''))
  const firstChorusPos = chorus ? order.indexOf(groups.indexOf(chorus)) : -1
  groups.forEach((g, gi) => {
    if (names[gi]) return
    if (g === chorus) names[gi] = 'C'
    else if (g.count > 1 && g.lines.length <= 2) names[gi] = 'Tag'
    else if (g.count > 1) names[gi] = 'C' + (chorus && chorus !== g ? '2' : '')
  })
  const isVerse = (nm: string) => /^V\d*$/.test(nm)
  groups.forEach((g, gi) => {
    if (names[gi]) return
    const pos = order.indexOf(gi)
    const versesBefore = order.slice(0, pos).filter((x, k, arr) => arr.indexOf(x) === k && (isVerse(names[x]) || names[x] === '')).length
    names[gi] = firstChorusPos >= 0 && pos > firstChorusPos && versesBefore >= 2 && g.lines.length <= 6 && g.count === 1 ? 'B' : 'V?'
  })
  // Number the verses in order of appearance, continuing after any numbered headings.
  let n = Math.max(0, ...names.map((nm) => Number((nm.match(/^V(\d+)$/) ?? [])[1] ?? 0)))
  const unnumbered = names.filter((nm) => nm === 'V?').length
  names.forEach((nm, i) => {
    if (nm === 'V?') names[i] = unnumbered === 1 && n === 0 ? 'V' : `V${++n}`
  })
  const sections: GigSection[] = groups.map((g, i) => ({ id: uid('sec'), label: names[i], bars: '', repeat: null, lyrics: g.lines.join('\n'), note: '' }))
  const form = order.map((gi) => names[gi])
  return { sections, form }
}

function normalizeLabel(l: string): string {
  const m = l.toLowerCase().replace(/[:\s]+$/, '')
  if (/^intro/.test(m)) return 'I'
  if (/^verse/.test(m)) return 'V' + (m.match(/\d+/)?.[0] ?? '')
  if (/^chorus|^refrain|^hook/.test(m)) return 'C' + (m.match(/\d+/)?.[0] ?? '')
  if (/^pre/.test(m)) return 'Pre'
  if (/^bridge/.test(m)) return 'B'
  if (/^outro/.test(m)) return 'Out'
  if (/^tag/.test(m)) return 'Tag'
  if (/^interlude/.test(m)) return 'Int'
  return l
}

/** Merge fetched lyric sections into a song's existing sections (which may already hold bars). */
export function mergeLyrics(existing: GigSection[], fetched: Structured): { sections: GigSection[]; form: string[] } {
  const sections = existing.map((s) => ({ ...s }))
  const used = new Set<string>()
  const take = (labelCandidates: string[]) => sections.find((s) => !used.has(s.id) && !s.lyrics.trim() && labelCandidates.includes(s.label.toLowerCase()))
  for (const f of fetched.sections) {
    const base = f.label.toLowerCase()
    const cands = [base, base.replace(/\d+$/, ''), base === 'v1' ? 'v' : '', base === 'c1' ? 'c' : ''].filter(Boolean)
    const m = take(cands)
    if (m) {
      m.lyrics = f.lyrics
      used.add(m.id)
    } else sections.push(f)
  }
  const hadForm = existing.some((s) => s.bars.trim())
  return { sections, form: hadForm ? [] : fetched.form }
}
