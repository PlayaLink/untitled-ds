'use client'

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flexRender, type ColumnDef, type HeaderContext } from '@tanstack/react-table'

/** Use the same minimum for mouse, touch, keyboard and restored column sizes. */
export function useTableHeaderSizing<T>(columns: ColumnDef<T, unknown>[]) {
  const [headerWidths, setHeaderWidths] = useState<Record<string, number>>({})
  const recordWidth = useCallback((id: string, width: number) => {
    setHeaderWidths((previous) => (previous[id] === width ? previous : { ...previous, [id]: width }))
  }, [])

  // Keep header renderer identities stable when a measurement changes. Replacing
  // a renderer would remount its buttons and lose keyboard focus/open menus.
  const measuredColumns = useMemo(
    () =>
      mapColumns(columns, (column) => {
        const id = columnId(column)
        if (!id || isUtility(column) || !column.header) return column
        const originalHeader = column.header
        return {
          ...column,
          id,
          meta:
            typeof originalHeader === 'string'
              ? { ...column.meta, label: column.meta?.label ?? originalHeader }
              : column.meta,
          header: (context: HeaderContext<T, unknown>) => (
            <MeasuredHeader id={id} context={context} header={originalHeader} onMeasure={recordWidth} />
          ),
        }
      }),
    [columns, recordWidth],
  )

  return useMemo(
    () =>
      mapColumns(measuredColumns, (column) => {
        const id = columnId(column)
        if (!id || !headerWidths[id]) return column
        const minimum = Math.max(column.meta?.headerMinWidth ?? column.minSize ?? 0, headerWidths[id])
        return {
          ...column,
          minSize: minimum,
          maxSize: column.maxSize === undefined ? undefined : Math.max(column.maxSize, minimum),
        }
      }),
    [measuredColumns, headerWidths],
  )
}

function MeasuredHeader<T>({
  id,
  header,
  context,
  onMeasure,
}: {
  id: string
  header: NonNullable<ColumnDef<T, unknown>['header']>
  context: HeaderContext<T, unknown>
  onMeasure: (id: string, width: number) => void
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const probe = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const label = ref.current
    // Both sortable and plain headers have one DS label wrapper inside the cell.
    const cell = label?.closest<HTMLElement>('[class~="group/header"]')
    if (!label || !cell) return
    const measure = () => {
      // A separate min-content probe measures the widest unbreakable word.
      // Measuring the visible label here would lock the column at its current width.
      const labelWidth = (probe.current ?? label).getBoundingClientRect().width
      if (!labelWidth) return // Hidden tables and DOM-only test environments.
      const style = getComputedStyle(cell)
      const children = Array.from(cell.children).filter((child) => {
        const childStyle = getComputedStyle(child)
        return childStyle.position !== 'absolute' && childStyle.display !== 'none'
      })
      // The drag grip's auto margin consumes spare space, not intrinsic width.
      // Counting it would make each measurement grow the column again.
      const controlsWidth = children.reduce(
        (width, child) =>
          child.contains(label)
            ? width
            : width +
              child.getBoundingClientRect().width +
              (child.classList.contains('ml-auto')
                ? 0
                : parseFloat(getComputedStyle(child).marginLeft) || 0) +
              (parseFloat(getComputedStyle(child).marginRight) || 0),
        0,
      )
      const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0)
      const gaps = (parseFloat(style.columnGap) || 0) * Math.max(0, children.length - 1)
      // Measure rendered content, not character count: fonts, translations,
      // custom sort buttons, filter indicators and drag grips all affect fit.
      onMeasure(id, Math.ceil(labelWidth + controlsWidth + padding + gaps) + 2)
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
    observer?.observe(probe.current ?? label)
    observer?.observe(cell)
    let active = true
    void document.fonts?.ready.then(() => {
      if (active) measure()
    })
    return () => {
      active = false
      observer?.disconnect()
    }
  })

  if (typeof header === 'string') {
    return (
      <span
        ref={ref}
        title={header}
        data-table-header-label={id}
        className="block whitespace-normal text-xs font-semibold text-tertiary"
      >
        {/* Measure word width only. Inherited wrapping can otherwise make the
            invisible label taller than the rows and extend the scroll range. */}
        <span
          ref={probe}
          aria-hidden="true"
          data-text={header}
          className="invisible absolute left-0 top-0 h-0 w-min overflow-hidden [overflow-wrap:normal] pointer-events-none before:content-[attr(data-text)]"
        />
        <span className="line-clamp-2">{header}</span>
      </span>
    )
  }

  // Custom renderers can contain interactive controls. Never clone or clip them.
  return (
    <span
      ref={ref}
      data-table-header-label={id}
      style={{
        display: 'inline-flex',
        width: 'max-content',
        maxWidth: 'none',
        whiteSpace: 'nowrap',
        flexShrink: 0,
      }}
    >
      {flexRender(header, context)}
    </span>
  )
}

function columnId<T>(column: ColumnDef<T, unknown>): string | undefined {
  if (column.id) return column.id
  if ('accessorKey' in column) return String(column.accessorKey).replaceAll('.', '_')
  if (typeof column.header === 'string') return column.header
}

function isUtility<T>(column: ColumnDef<T, unknown>): boolean {
  return column.meta?.isUtility === true || ['select', 'actions', 'rowActions'].includes(column.id ?? '')
}

function mapColumns<T>(
  columns: ColumnDef<T, unknown>[],
  visit: (column: ColumnDef<T, unknown>) => ColumnDef<T, unknown>,
): ColumnDef<T, unknown>[] {
  return columns.map((column) =>
    'columns' in column && column.columns
      ? { ...column, columns: mapColumns(column.columns, visit) }
      : visit(column),
  )
}
