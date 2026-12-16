'use client'

import { flexRender, type Row, type ColumnSizingState } from '@tanstack/react-table'
import { cx } from '@/utils/cx'
import { getColumnLayoutWidth, hasColumnLayoutWidth } from './column-sizing'
import { isUtilityColumn } from './column-utils'

interface DragOverlayRowProps<TData> {
  row: Row<TData>
  columnSizing: ColumnSizingState
  layoutStyle?: React.CSSProperties
  rowHeight: number
}

export function DragOverlayRow<TData>({ row, columnSizing, rowHeight, layoutStyle }: DragOverlayRowProps<TData>) {
  return (
    <div
      className="flex w-full min-w-max items-center rounded-md border border-secondary bg-primary shadow-lg"
      style={{ ...layoutStyle, height: rowHeight }}
      data-untitled-ds="DragOverlayRow"
    >
      {row.getVisibleCells().map((cell) => {
        const hasExplicitWidth = hasColumnLayoutWidth(cell.column, columnSizing)
        const isUtilityCol = isUtilityColumn(cell.column)
        const layoutWidth = getColumnLayoutWidth(cell.column, columnSizing)

        return (
          <div
            key={cell.id}
            className={cx(
              'flex h-full min-w-0 items-center overflow-hidden py-4',
              isUtilityCol ? 'px-2' : 'px-6',
              hasExplicitWidth ? 'shrink-0' : 'flex-1'
            )}
            style={{
              width: hasExplicitWidth ? layoutWidth : undefined,
              flexShrink: hasExplicitWidth ? 0 : undefined,
            }}
          >
            <div className={cx('w-full min-w-0', isUtilityCol && 'flex items-center justify-center')}>
              {flexRender(cell.column.columnDef.cell, cell.getContext())}
            </div>
          </div>
        )
      })}
    </div>
  )
}
