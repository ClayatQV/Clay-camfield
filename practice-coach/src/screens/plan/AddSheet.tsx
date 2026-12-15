import { useMemo, useState } from 'react'
import { Icon } from '../../components/Icon'
import { CONCEPT_GROUPS, CONCEPTS, conceptLabLinks, searchConcepts, type ConceptGroup } from '../../content/conceptMap'
import { LESSONS } from '../../content/lessons'
import { conceptRef, fundamentalsRoutine, labRef, makeItem, slugify, songRef, type Item, type ItemKind } from '../../plan/plans'
import type { AppData } from '../../store/store'

type Tab = 'library' | 'gig' | 'lab' | 'concepts' | 'listen' | 'note' | 'routine'
const TABS: { id: Tab; label: string }[] = [
  { id: 'library', label: 'Library' },
  { id: 'gig', label: 'Gig songs' },
  { id: 'lab', label: 'Lab' },
  { id: 'concepts', label: 'Concepts' },
  { id: 'listen', label: 'Listen' },
  { id: 'note', label: 'Note' },
  { id: 'routine', label: 'Routine' },
]

/**
 * The "+ Add" sheet (plan-editor sketch): everything the app can open, in
 * tabs, with one search box. `mode="ref"` picks only a page for an existing
 * row (the item or part keeps its title); `mode="item"` adds a whole item.
 */
export function AddSheet({ data, mode = 'item', onPick, onClose, initialTab }: { data: Pick<AppData, 'gig' | 'lessonState' | 'ai' | 'settings'>; mode?: 'item' | 'ref'; onPick: (item: Item) => void; onClose: () => void; initialTab?: Tab }) {
  const refOnly = mode === 'ref'
  const tabs = refOnly ? TABS.filter((t) => ['library', 'gig', 'lab', 'concepts'].includes(t.id)) : TABS
  const [tab, setTab] = useState<Tab>(initialTab ?? 'library')
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<ConceptGroup | null>(null)
  const needle = q.trim().toLowerCase()
  const has = (...parts: (string | undefined)[]) => !needle || parts.some((p) => p?.toLowerCase().includes(needle))

  const lessons = useMemo(() => LESSONS.filter((l) => (data.lessonState[l.id]?.status ?? l.status) !== 'rejected').filter((l) => has(l.title, l.artist, l.concepts.join(' '))), [needle, data.lessonState]) // eslint-disable-line react-hooks/exhaustive-deps
  const gig = useMemo(() => Object.values(data.gig.songs).filter((g) => has(g.title, g.artist)), [needle, data.gig.songs]) // eslint-disable-line react-hooks/exhaustive-deps
  const labs = useMemo(() => {
    const seen = new Set<string>()
    const out: { label: string; query: string; from: string }[] = []
    for (const l of LESSONS) for (const d of l.drills ?? []) {
      const query = d.labUrl.replace(/^.*\?/, '')
      if (seen.has(query)) continue
      seen.add(query)
      out.push({ label: d.label, query, from: l.title })
    }
    for (const c of CONCEPTS) for (const l of conceptLabLinks(c)) {
      if (seen.has(l.query)) continue
      seen.add(l.query)
      out.push({ label: l.label, query: l.query, from: c.title })
    }
    return out.filter((x) => has(x.label, x.from))
  }, [needle]) // eslint-disable-line react-hooks/exhaustive-deps
  const concepts = useMemo(() => (needle ? searchConcepts(q, 12) : group ? CONCEPTS.filter((c) => c.group === group) : []), [needle, q, group])
  const listening = (data.ai.result?.taste.listening ?? []).filter((a) => has(a.artist, a.album, a.genre))

  const pick = (item: Item) => {
    onPick(item)
  }
  const songFromText = () => {
    const m = q.match(/^(.*?)\s+(?:by|-|–|—)\s+(.*)$/i)
    const title = (m ? m[1] : q).trim()
    const artist = (m ? m[2] : '').trim()
    return makeItem('song', title, songRef(title, artist), { sub: artist || 'Song page: finds a video with the tabs on screen', minutes: 20 })
  }

  return (
    <div className="sheet" role="dialog" aria-label={refOnly ? 'Choose what it opens' : 'Add to this module'}>
      <div className="row-between">
        <strong>{refOnly ? 'What should it open?' : 'Add to this module'}</strong>
        <button className="btn icon sm" aria-label="Close" onClick={onClose}>
          <Icon name="close" size={16} />
        </button>
      </div>
      <input className="input" placeholder="Search everything…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" autoFocus />
      <div className="chips wrap" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" className="chip" aria-selected={tab === t.id} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="stack-sm sheet-list">
        {tab === 'library' &&
          (lessons.length ? (
            lessons.map((l) => (
              <button key={l.id} className="link-row as-button" onClick={() => pick(makeItem('lesson', l.title, `lesson:${l.id}`, { sub: l.artist, minutes: 20 }))}>
                <span className="grow" style={{ minWidth: 0 }}>
                  <strong>{l.title}</strong>
                  <span className="small muted"> · {l.artist}</span>
                </span>
                <Icon name="plus" size={16} />
              </button>
            ))
          ) : (
            <p className="small muted">Nothing in the library matches.</p>
          ))}

        {tab === 'gig' && (
          <>
            {gig.map((g) => (
              <button key={g.id} className="link-row as-button" onClick={() => pick(makeItem('song', g.title, `gig:${g.id}`, { sub: g.artist, minutes: 20 }))}>
                <span className="grow" style={{ minWidth: 0 }}>
                  <strong>{g.title}</strong>
                  <span className="small muted"> · {g.artist}</span>
                </span>
                <Icon name="plus" size={16} />
              </button>
            ))}
            {q.trim() && (
              <button className="link-row as-button" onClick={() => pick(songFromText())}>
                <span className="grow">
                  <strong>Song page: “{q.trim()}”</strong>
                  <span className="small muted"> · type “title by artist” for the right version</span>
                </span>
                <Icon name="plus" size={16} />
              </button>
            )}
            {!gig.length && !q.trim() && <p className="small muted">No gig songs yet. Type a song name to add one by its page.</p>}
          </>
        )}

        {tab === 'lab' &&
          (labs.length ? (
            labs.slice(0, 40).map((l) => (
              <button key={l.query} className="link-row as-button" onClick={() => pick(makeItem('lab', l.label, labRef(l.query), { sub: l.from, minutes: 5 }))}>
                <span className="grow" style={{ minWidth: 0 }}>
                  <strong>{l.label}</strong>
                  <span className="small muted"> · {l.from}</span>
                </span>
                <Icon name="plus" size={16} />
              </button>
            ))
          ) : (
            <p className="small muted">No Lab preset matches. Open the Lab from the menu and set one up; what you open counts under “Also today”.</p>
          ))}

        {tab === 'concepts' && (
          <>
            {!needle && (
              <div className="chips wrap">
                {CONCEPT_GROUPS.map((g) => (
                  <button key={g.id} className="chip" aria-pressed={group === g.id} onClick={() => setGroup(group === g.id ? null : g.id)}>
                    {g.label}
                  </button>
                ))}
              </div>
            )}
            {concepts.map((c) => (
              <button key={c.slug} className="link-row as-button" onClick={() => pick(makeItem('concept', c.title, conceptRef(c.slug), { sub: c.sub, minutes: 15 }))}>
                <span className="grow" style={{ minWidth: 0 }}>
                  <strong>{c.title}</strong>
                  <span className="small muted"> · {c.sub}</span>
                </span>
                <Icon name="plus" size={16} />
              </button>
            ))}
            {q.trim() && (
              <button className="link-row as-button" onClick={() => pick(makeItem('concept', q.trim(), conceptRef(slugify(q.trim())), { minutes: 15 }))}>
                <span className="grow">
                  <strong>New concept: “{q.trim()}”</strong>
                  <span className="small muted"> · a page for anything on guitar</span>
                </span>
                <Icon name="plus" size={16} />
              </button>
            )}
            {!needle && !group && <p className="small muted">Pick a group, or type any concept, theory or technique.</p>}
          </>
        )}

        {tab === 'listen' && (
          <>
            {listening.map((a) => (
              <button key={`${a.artist}-${a.album}`} className="link-row as-button" onClick={() => pick(makeItem('listen', `${a.artist} — ${a.album}`, null, { sub: a.why }))}>
                <span className="grow" style={{ minWidth: 0 }}>
                  <strong>
                    {a.artist} — {a.album}
                  </strong>
                  <span className="small muted"> · {a.why}</span>
                </span>
                <Icon name="plus" size={16} />
              </button>
            ))}
            {q.trim() && (
              <button className="link-row as-button" onClick={() => pick(makeItem('listen', q.trim(), null))}>
                <span className="grow">
                  <strong>Listen: “{q.trim()}”</strong>
                </span>
                <Icon name="plus" size={16} />
              </button>
            )}
            {!listening.length && !q.trim() && <p className="small muted">Type an album or a player to listen to during this module.</p>}
          </>
        )}

        {tab === 'note' && <NoteForm onPick={pick} initial={q} />}

        {tab === 'routine' && (
          <>
            <button className="link-row as-button" onClick={() => pick(fundamentalsRoutine(data.settings.sessionMinutes ?? 45))}>
              <span className="grow">
                <strong>Fundamentals routine</strong>
                <span className="small muted"> · triads, arpeggios, the idea of the module, a song · every part editable</span>
              </span>
              <Icon name="plus" size={16} />
            </button>
            <button className="link-row as-button" onClick={() => pick(makeItem('routine', q.trim() || 'My routine', null, { parts: [] }))}>
              <span className="grow">
                <strong>Empty routine{q.trim() ? `: “${q.trim()}”` : ''}</strong>
                <span className="small muted"> · add your own parts</span>
              </span>
              <Icon name="plus" size={16} />
            </button>
          </>
        )}
      </div>
    </div>
  )
}

function NoteForm({ onPick, initial }: { onPick: (i: Item) => void; initial: string }) {
  const [kind, setKind] = useState<ItemKind>('note')
  const [text, setText] = useState(initial)
  const [sub, setSub] = useState('')
  return (
    <form
      className="stack-sm"
      onSubmit={(e) => {
        e.preventDefault()
        if (text.trim()) onPick(makeItem(kind, text.trim(), null, { sub: sub.trim() || undefined }))
      }}
    >
      <div className="seg" role="group" aria-label="Kind">
        <button type="button" aria-pressed={kind === 'note'} onClick={() => setKind('note')}>
          Note
        </button>
        <button type="button" aria-pressed={kind === 'lick'} onClick={() => setKind('lick')}>
          Lick
        </button>
      </div>
      <input className="input" placeholder={kind === 'lick' ? 'The lick, in your words (e.g. "Benson enclosure on the 3rd")' : 'Done when… / Remember to…'} value={text} onChange={(e) => setText(e.target.value)} aria-label="Text" />
      <input className="input" placeholder="One more line (optional)" value={sub} onChange={(e) => setSub(e.target.value)} aria-label="Detail" />
      <button className="btn primary" type="submit" disabled={!text.trim()}>
        Add
      </button>
    </form>
  )
}
