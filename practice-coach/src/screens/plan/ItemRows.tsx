import { Icon } from '../../components/Icon'
import type { DayKey } from '../../lib/dates'
import { href } from '../../lib/router'
import { toggleItemDone } from '../../plan/edit'
import { itemHref, itemMinutes, KIND_NAMES, routineMinutes, type Item, type Plan, type Week } from '../../plan/plans'
import { draftHasContent, elapsedOf } from '../../store/actions'
import type { AppData } from '../../store/store'

/**
 * A week's items as rows: tick, kind, title, sub, the minutes counted on it
 * over `days`. One component for Today and the Plan face, so the two never
 * drift.
 */
export function ItemRows({ plan, week, data, days, today }: { plan: Plan; week: Week; data: AppData; days: DayKey[]; today: DayKey }) {
  const draft = data.draft && data.draft.date === today && draftHasContent(data.draft) ? data.draft : null
  if (!week.items.length) return null
  return (
    <ul className="item-list" aria-label="Items">
      {week.items.map((it) => {
        const mins = itemMinutes(data.timeLog, it, days)
        const to = itemHref(it)
        const isRoutine = it.kind === 'routine'
        const mine = isRoutine && draft?.routineId === it.id ? draft : null
        const partsDone = mine ? (it.parts ?? []).filter((p) => mine.done[p.id]).length : 0
        const onClock = mine ? Math.round((it.parts ?? []).reduce((s, p) => s + elapsedOf(mine, p.id), 0) / 60) : 0
        const sub = isRoutine ? `${routineMinutes(it)} min · ${(it.parts ?? []).length} parts${partsDone ? ` · ${partsDone} done` : ''}${onClock ? ` · ${onClock} on the clock` : ''}` : it.sub
        return <ItemRow key={it.id} item={it} sub={sub} to={to} minutes={mins} onTick={() => toggleItemDone(plan.id, week.id, it.id)} />
      })}
    </ul>
  )
}

export function ItemRow({ item, sub, to, minutes, onTick }: { item: Item; sub?: string; to: string | null; minutes: number; onTick: () => void }) {
  const main = (
    <>
      <span className="tag">{KIND_NAMES[item.kind]}</span>
      <strong>{item.title}</strong>
      {sub && <span className="small muted">{sub}</span>}
    </>
  )
  return (
    <li className={`item-row${item.done ? ' done' : ''}`}>
      <button className={`tick${item.done ? ' on' : ''}`} onClick={onTick} aria-pressed={item.done} aria-label={item.done ? `Untick ${item.title}` : `Tick ${item.title}`}>
        <Icon name="check" size={16} />
      </button>
      {to ? (
        <a className="grow item-main" href={href(to)}>
          {main}
        </a>
      ) : (
        <span className="grow item-main">{main}</span>
      )}
      <span className="mono small muted item-min" aria-label={minutes ? `${minutes} minutes` : undefined}>
        {minutes ? `${minutes} min` : item.minutes && item.kind !== 'routine' ? `· ${item.minutes}` : ''}
      </span>
    </li>
  )
}
