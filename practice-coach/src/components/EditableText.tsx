import { useEffect, useRef, useState } from 'react'

/**
 * Tap-to-edit text (Clay, Dec 15: every point of a plan is customizable, and
 * changing one costs one tap). Tap the text, type, leave: it is saved. Esc
 * puts it back. Renders as whatever element the page needs.
 */
export function EditableText({
  value,
  onSave,
  as = 'span',
  placeholder = 'Tap to write',
  multiline = false,
  className = '',
  label,
}: {
  value: string
  onSave: (v: string) => void
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'strong'
  placeholder?: string
  multiline?: boolean
  className?: string
  label?: string
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null)
  useEffect(() => {
    if (!editing) setDraft(value)
  }, [value, editing])
  useEffect(() => {
    if (editing) ref.current?.focus()
  }, [editing])
  const commit = () => {
    setEditing(false)
    if (draft.trim() !== value.trim()) onSave(draft.trim())
  }
  if (editing) {
    const common = {
      ref,
      className: `input editable-input ${className}`,
      value: draft,
      'aria-label': label ?? placeholder,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft(e.target.value),
      onBlur: commit,
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
          setDraft(value)
          setEditing(false)
        } else if (e.key === 'Enter' && (!multiline || e.metaKey || e.ctrlKey)) {
          e.preventDefault()
          commit()
        }
      },
    }
    return multiline ? <textarea {...common} rows={3} /> : <input {...common} />
  }
  const Tag = as
  return (
    <Tag className={`editable ${className}${value ? '' : ' editable-empty'}`} onClick={() => setEditing(true)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setEditing(true)} aria-label={`${label ?? placeholder}: tap to edit`}>
      {value || placeholder}
    </Tag>
  )
}
