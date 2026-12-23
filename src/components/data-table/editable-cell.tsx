'use client'

import { useId, useLayoutEffect, useRef, useState, type ReactNode, type HTMLAttributes } from 'react'
import { Icon } from '../icon'
import { cx } from '@/utils/cx'

export interface EditableCellProps {
  label: string
  value: string
  /** Optional non-interactive display (e.g. a badge) in place of the raw value. */
  displayValue?: ReactNode
  options?: readonly { id: string; label: string }[]
  disabled?: boolean
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode']
  validate?: (draft: string) => string | undefined
  /** The parent owns the committed value, including edits that need confirmation. */
  onSave: (draft: string) => void | Promise<void>
}

export function EditableCell({
  label,
  value,
  displayValue,
  options,
  disabled,
  inputMode,
  validate,
  onSave,
}: EditableCellProps) {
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

  async function save(next = draft) {
    if (next === null || disabled || saving) return
    if (next === value) return close()
    const message = validate?.(next)
    if (message) return setError(message)
    setError('')
    try {
      const result = onSave(next)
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
    const text = options?.find((option) => option.id === value)?.label ?? (value || '—')
    // The cell is the positioning ancestor for the native select or the
    // button's hit area. Standalone editors stay relative to their own label.
    const classes =
      'group/cell relative [.ds-body-cell_&]:static inline-flex h-8 max-w-full items-center gap-2 rounded-md px-2 align-middle text-sm font-medium text-secondary hover:bg-secondary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-border-brand focus-visible:ring-2 focus-visible:ring-border-brand'
    const content = (
      <>
        <span className="truncate">{displayValue ?? text}</span>
        {saving ? (
          <span role="status">
            <Icon name="loader" size="sm" className="motion-safe:animate-spin" />
            <span className="sr-only">Saving</span>
          </span>
        ) : (
          <Icon
            name="edit"
            size="sm"
            className="shrink-0 text-tertiary opacity-0 transition-opacity group-hover/cell:opacity-100 [.ds-body-cell:hover_&]:opacity-100 group-focus-within/cell:opacity-100 [@media(hover:none)]:opacity-100"
          />
        )}
      </>
    )
    if (options) {
      // Keep the native picker over the display so it opens on the first click,
      // even inside a scrolling or clipped table.
      return (
        <>
          <span data-cell-editor="" className={cx(classes, disabled && 'opacity-50')}>
            {content}
            <select
              aria-label={`Edit ${label}`}
              aria-invalid={!!error}
              aria-describedby={error ? errorId : undefined}
              aria-busy={saving}
              disabled={disabled}
              className="absolute inset-0 h-full w-full opacity-0 enabled:cursor-pointer"
              value={value}
              onClick={(event) => event.stopPropagation()}
              onChange={(event) => void save(event.target.value)}
            >
              {!options.some((option) => option.id === value) && (
                <option disabled value={value}>
                  {text}
                </option>
              )}
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </span>
          {error && (
            <span
              id={errorId}
              role="alert"
              className="block whitespace-normal text-xs text-error-primary"
            >
              {error}
            </span>
          )}
        </>
      )
    }
    return (
      <button
        ref={trigger}
        data-cell-editor=""
        type="button"
        disabled={disabled}
        aria-label={`Edit ${label}: ${text}`}
        className={cx(classes,
          'enabled:cursor-pointer focus-visible:outline-none disabled:opacity-50',
          '[.ds-body-cell_&]:enabled:after:absolute [.ds-body-cell_&]:enabled:after:inset-0'
        )}
        onClick={(event) => {
          event.stopPropagation()
          setDraft(value)
        }}
      >
        {content}
      </button>
    )
  }

  return (
    <span
      className="relative inline-flex w-full min-w-0 flex-col gap-1 align-middle"
      onClick={(event) => event.stopPropagation()}
    >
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
        onChange={(event) => {
          setDraft(event.target.value)
          setError('')
        }}
        onBlur={() => {
          if (!error) void save()
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return
          if (event.key !== 'Enter' && event.key !== 'Escape') return
          event.preventDefault()
          event.stopPropagation()
          if (saving) return
          if (event.key === 'Escape') close()
          else void save()
        }}
      />
      {saving && (
        <span role="status" className="absolute right-2 top-2">
          <Icon name="loader" size="sm" className="motion-safe:animate-spin" />
          <span className="sr-only">Saving</span>
        </span>
      )}
      {error && (
        <span id={errorId} role="alert" className="whitespace-normal text-xs text-error-primary">
          {error}
        </span>
      )}
    </span>
  )
}
