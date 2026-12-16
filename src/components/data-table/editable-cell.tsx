'use client'

import { useId, useLayoutEffect, useRef, useState, type HTMLAttributes } from 'react'
import { Icon } from '../icon'
import { cx } from '@/utils/cx'

export interface EditableCellProps {
  label: string
  value: string
  disabled?: boolean
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode']
  validate?: (draft: string) => string | undefined
  /** The parent owns the committed value, including edits that need confirmation. */
  onSave: (draft: string) => void | Promise<void>
}

export function EditableCell({ label, value, disabled, inputMode, validate, onSave }: EditableCellProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const errorId = useId()
  const input = useRef<HTMLInputElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)
  const editing = draft !== null

  useLayoutEffect(() => {
    if (editing) {
      input.current?.focus()
      input.current?.select()
    } else if (restoreFocus.current) {
      trigger.current?.focus({ preventScroll: true })
      restoreFocus.current = false
    }
  }, [editing])

  function close() {
    restoreFocus.current = document.activeElement === input.current
    setDraft(null)
    setError('')
  }

  async function save() {
    if (draft === null || disabled || saving) return
    if (draft === value) return close()
    const message = validate?.(draft)
    if (message) return setError(message)
    try {
      const result = onSave(draft)
      if (result) {
        setSaving(true)
        await result
      }
      close()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save changes.')
    } finally {
      setSaving(false)
    }
  }

  if (!editing) {
    return (
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-label={`Edit ${label}: ${value}`}
        className="group/cell inline-flex h-8 max-w-full enabled:cursor-pointer items-center gap-2 rounded-md px-2 text-sm font-medium text-secondary hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-brand disabled:opacity-50"
        onClick={event => {
          event.stopPropagation()
          setDraft(value)
        }}
      >
        <span className="truncate">{value}</span>
        <Icon name="edit" size="sm" className="shrink-0 text-tertiary opacity-0 transition-opacity group-hover/cell:opacity-100 group-focus-visible/cell:opacity-100 [@media(hover:none)]:opacity-100" />
      </button>
    )
  }

  return (
    <span className="relative inline-flex w-full min-w-0 flex-col gap-1" onClick={event => event.stopPropagation()}>
      <input
        ref={input}
        type="text"
        inputMode={inputMode}
        aria-label={label}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        aria-busy={saving}
        readOnly={saving || disabled}
        className={cx(
          'h-8 w-full min-w-0 rounded-md bg-primary px-2 text-sm text-primary outline-none ring-1 ring-inset focus:ring-2',
          error ? 'ring-border-error' : 'ring-border-primary focus:ring-border-brand',
          saving && 'pr-7',
        )}
        value={draft}
        onChange={event => {
          setDraft(event.target.value)
          setError('')
        }}
        onBlur={() => { if (!error) void save() }}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return
          if (event.key !== 'Enter' && event.key !== 'Escape') return
          event.preventDefault()
          event.stopPropagation()
          if (saving) return
          if (event.key === 'Escape') close()
          else void save()
        }}
      />
      {saving && <span role="status" className="absolute right-2 top-2"><Icon name="loader" size="sm" className="motion-safe:animate-spin" /><span className="sr-only">Saving</span></span>}
      {error && <span id={errorId} role="alert" className="whitespace-normal text-xs text-error-primary">{error}</span>}
    </span>
  )
}
