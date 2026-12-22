'use client'

/**
 * Data Table component
 * @docs https://www.untitledui.com/components/table
 *
 * Row reorder (`enableRowReorder`) and row virtualization are mutually exclusive.
 * When `enableRowReorder` is true the virtualizer is skipped and all rows render
 * directly in the DOM. This is intentional — the feature targets datasets of at
 * most a few hundred rows.
 */

import {
  Fragment,
  useId,
  useRef,
  useEffect,
  useState,
  useCallback,
  useMemo,
  type FC,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
  type TouchEvent as ReactTouchEvent,
} from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
  type ColumnSizingState,
  type ColumnFiltersState,
  type ColumnOrderState,
  type VisibilityState,
  type Updater,
  type FilterFn,
  type Table as ReactTable,
  type Row,
  type Column,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  DragOverlay,
  useSensor,
  useSensors,
  type DragEndEvent,
  type Modifier,
  type SensorDescriptor,
  type SensorOptions,
} from '@dnd-kit/core'
import {
  SortableContext,
  horizontalListSortingStrategy,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
  arrayMove,
} from '@dnd-kit/sortable'
import { cx } from '@/utils/cx'
import { useTableHeaderSizing } from './table-header-sizing'
import { Checkbox } from '@/components/checkbox'
import { ButtonUtility } from '@/components/button-utility'
import { Dropdown } from '@/components/dropdown'
import { Icon } from '@/components/icon'
import { anchorDisclosure, DisclosureChevron, DisclosurePanel, disclosureSummary } from './row-disclosure'
import { Pagination, type PaginationProps } from '@/components/pagination'
import { TableActionsBar, type TableAction } from './table-actions-bar'
import { headerBand, TableScrollContainer } from './table-scroll-container'
import { createActionsColumn } from './column-helpers'
import { ColumnHeaderMenu } from './column-header-menu'
import { ColumnVisibilityDropdown, hasHideableColumns } from './column-visibility-dropdown'
import { DraggableHeaderCell } from './draggable-header-cell'
import { SortableTableRow } from './sortable-table-row'
import { DragOverlayRow } from './drag-overlay-row'
import { injectDragColumn, DRAG_COLUMN_ID } from './inject-drag-column'
import {
  clampColumnResizeWidth,
  getTableLayoutStyle,
  getColumnLayoutWidth,
  hasColumnLayoutWidth,
} from './column-sizing'
import type { DataTableColumnLabels } from './column-labels'
import { isUtilityColumn, isUtilityColumnId, resolveColumnLabel } from './column-utils'
import { useRowReorder, type RowReorderChange } from '@/hooks/use-row-reorder'

export type PaginationConfig = Omit<PaginationProps, 'className'>

export interface DataTableRowActionItem<TData> {
  /** Unique key for the action inside the row menu. */
  id: string | number
  /** Display label for the action. */
  label: ReactNode
  /** Optional leading icon. */
  icon?: FC<{ className?: string }>
  /** Click handler for this action. Receives the TanStack row. */
  onAction?: (row: Row<TData>) => void
  /** Whether the action is disabled. */
  isDisabled?: boolean
  /** Compatibility alias for `isDisabled`. */
  disabled?: boolean
  /** Optional className forwarded to the dropdown item. */
  className?: string
  /** Optional text value for non-string labels. */
  textValue?: string
  /** Optional aria label for the dropdown item. */
  'aria-label'?: string
  /** Optional data attributes forwarded to the dropdown item. */
  [dataAttribute: `data-${string}`]: string | number | boolean | undefined
}

export interface DataTableRowActionSeparator {
  type: 'separator'
  id?: string | number
}

export type DataTableRowAction<TData> =
  | DataTableRowActionItem<TData>
  | DataTableRowActionSeparator

export interface DataTableRowActionsConfig<TData> {
  /** Returns menu items or fully custom row-action content for a row. */
  actions: (row: Row<TData>) => DataTableRowAction<TData>[] | ReactNode
  /** Fixed width for the internally managed utility column. Defaults to 64px. */
  width?: number
  /** Accessible label for the row-action trigger. Defaults to "Row actions". */
  ariaLabel?: string | ((row: Row<TData>) => string)
  /** When true, rows with no actions render an empty cell instead of a disabled trigger. */
  hideWhenEmpty?: boolean
}

export type DataTableRowActions<TData> =
  | ((row: Row<TData>) => DataTableRowAction<TData>[] | ReactNode)
  | DataTableRowActionsConfig<TData>

interface DataTableBaseProps<TData> {
  columns: ColumnDef<TData, unknown>[]
  data: TData[]
  isLoading?: boolean
  columnLabels?: DataTableColumnLabels
  emptyState?: ReactNode
  /**
   * 'body' keeps headers mounted for zero matches. Index-based selection is cleared
   * when the body empties. For changing datasets, provide stable getRowId values
   * and change selectionKey when the selection scope changes. The caller owns
   * any external selection and must reconcile it before enabling bulk actions.
   */
  emptyStatePlacement?: 'replace' | 'body'
  /** Localized live status when loading an empty table in body mode. */
  loadingLabel?: string
  onRowSelectionChange?: (rows: TData[]) => void
  rowHeight?: number
  maxHeight?: number | string
  /** Enable column resizing via drag handles */
  enableColumnResizing?: boolean
  /** Controlled column sizing state (for persistence) */
  columnSizing?: ColumnSizingState
  /** Callback when column sizes change (receives updater or value from TanStack Table) */
  onColumnSizingChange?: (
    sizingOrUpdater: ColumnSizingState | ((prev: ColumnSizingState) => ColumnSizingState)
  ) => void
  /** When to update sizing state: 'onChange' (during drag) or 'onEnd' (after drag) */
  columnResizeMode?: 'onChange' | 'onEnd'
  /** Function that returns actions for selected rows. Receives selected rows and returns array of TableAction. */
  selectionActions?: (selectedRows: TData[]) => TableAction[]
  /**
   * Row-level actions. When provided, DataTable appends a fixed, non-hideable,
   * non-reorderable utility column at the right edge.
   */
  rowActions?: DataTableRowActions<TData>
  /** Controlled inline details for small, paginated datasets. Disables virtualization.
   * Do not combine with row reordering. The disclosure button supplies keyboard access.
   */
  rowExpansion?: {
    expandedRowId: string | null
    onExpandedRowChange: (id: string | null) => void
    getLabel: (row: Row<TData>) => string
    getTriggerId?: (row: Row<TData>) => string
    renderDetails: (row: Row<TData>) => ReactNode
  }
  /** Pagination configuration. When provided, renders pagination footer. */
  pagination?: PaginationConfig
  /** Initial sorting state (uncontrolled; useful for stories and default sort). */
  initialSorting?: SortingState
  /** Controlled column filters state (for persistence) */
  columnFilters?: ColumnFiltersState
  /** Callback when column filters change */
  onColumnFiltersChange?: (
    filtersOrUpdater: ColumnFiltersState | ((prev: ColumnFiltersState) => ColumnFiltersState)
  ) => void
  /**
   * When true, skips in-memory filtering and trusts `data` to already reflect
   * the active filter state. Pair with controlled `columnFilters` +
   * `onColumnFiltersChange` to drive a server-side filter pipeline — the filter
   * popover still reports state upward, and the consumer translates that state
   * into fetch params. Defaults to `false` (client-side filtering).
   */
  manualFiltering?: boolean
  /** Change this value to reset row selection (e.g. after bulk delete). */
  selectionKey?: string | number
  /** Enable drag-and-drop column reordering via header grip handles */
  enableColumnReorder?: boolean
  /** Controlled column order state (array of column IDs) */
  columnOrder?: ColumnOrderState
  /** Callback when column order changes */
  onColumnOrderChange?: (
    orderOrUpdater: ColumnOrderState | ((prev: ColumnOrderState) => ColumnOrderState)
  ) => void
  /** Enable the column visibility manager in the header band */
  enableColumnVisibility?: boolean
  /** Pin right-edge utility columns. The column manager stays pinned regardless. */
  pinUtilityColumns?: boolean
  /** Controlled column visibility state (for persistence) */
  columnVisibility?: VisibilityState
  /** Initial column visibility state (uncontrolled; useful for defaults) */
  defaultColumnVisibility?: VisibilityState
  /** Callback when column visibility changes */
  onColumnVisibilityChange?: (visibilityOrUpdater: Updater<VisibilityState>) => void
  /**
   * Fires synchronously on drop with the fully reordered data array and
   * change metadata `{ from, to, activeId, overId }`.
   */
  onRowReorder?: (reordered: TData[], change: RowReorderChange) => void
  /**
   * Per-row opt-out. When `canDragRow(row)` returns false, the grip is hidden
   * but the row still participates as a drop-around target.
   */
  canDragRow?: (row: TData) => boolean
}

/**
 * Discriminated union that enforces `getRowId` when `enableRowReorder` is true.
 * TypeScript consumers get a compile-time error if they omit `getRowId` with row reorder enabled.
 * JavaScript consumers get a dev-mode console warning at mount time.
 */
export type DataTableProps<TData> = DataTableBaseProps<TData> & (
  | {
      /** When false or omitted, row virtualization is active and `getRowId` is optional. */
      enableRowReorder?: false
      getRowId?: (row: TData) => string
    }
  | {
      /**
       * Enable drag-and-drop row reordering via grip handles.
       * Requires `getRowId` for stable row identity.
       * Disables row virtualization — suited for datasets up to a few hundred rows.
       */
      rowExpansion?: never
      enableRowReorder: true
      /** Required when `enableRowReorder` is true. Must return a unique, stable string per row. */
      getRowId: (row: TData) => string
    }
)

const ROW_ACTIONS_COLUMN_ID = 'rowActions'
// Bound the edit target to one cell and keep linked values above it.
const bodyCell = 'ds-body-cell relative isolate flex h-full min-w-0 items-center overflow-hidden [&:has([data-cell-editor])_a]:relative [&:has([data-cell-editor])_a]:z-10'

const DEFAULT_ROW_ACTIONS_WIDTH = 64

function isRowActionSeparator<TData>(
  action: DataTableRowAction<TData>
): action is DataTableRowActionSeparator {
  return 'type' in action && action.type === 'separator'
}

function isRowAction(value: unknown): value is DataTableRowAction<unknown> {
  if (typeof value !== 'object' || value === null) return false
  if ('type' in value && value.type === 'separator') return true

  return 'id' in value && 'label' in value
}

function isRowActionArray<TData>(value: unknown): value is DataTableRowAction<TData>[] {
  return Array.isArray(value) && value.every(isRowAction)
}

function resolveRowActionsConfig<TData>(
  rowActions: DataTableRowActions<TData> | undefined
): DataTableRowActionsConfig<TData> | undefined {
  if (!rowActions) return undefined

  return typeof rowActions === 'function' ? { actions: rowActions } : rowActions
}

function getRowActionTriggerLabel<TData>(
  config: DataTableRowActionsConfig<TData>,
  row: Row<TData>
) {
  if (typeof config.ariaLabel === 'function') return config.ariaLabel(row)
  return config.ariaLabel ?? 'Row actions'
}

function renderRowActions<TData>(
  row: Row<TData>,
  config: DataTableRowActionsConfig<TData>
) {
  const renderedActions = config.actions(row)
  if (!isRowActionArray<TData>(renderedActions)) return renderedActions

  const menuActions = renderedActions.filter(
    (action): action is DataTableRowActionItem<TData> => !isRowActionSeparator(action)
  )

  if (menuActions.length === 0) {
    if (config.hideWhenEmpty === false) {
      return (
        <ButtonUtility
          aria-label={getRowActionTriggerLabel(config, row)}
          color="tertiary"
          icon={<Icon name="dots-horizontal" size="sm" />}
          isDisabled
        />
      )
    }

    return null
  }

  return (
    <Dropdown.Root>
      <ButtonUtility
        aria-label={getRowActionTriggerLabel(config, row)}
        color="tertiary"
        icon={<Icon name="dots-horizontal" size="sm" />}
      />
      <Dropdown.Popover placement="bottom end">
        <Dropdown.Menu
          onAction={(key) => {
            const action = menuActions.find((item) => String(item.id) === String(key))
            action?.onAction?.(row)
          }}
        >
          {renderedActions.map((action, index) => {
            if (isRowActionSeparator(action)) {
              return <Dropdown.Separator key={action.id ?? `separator-${index}`} />
            }

            const {
              id,
              label,
              icon,
              onAction,
              isDisabled,
              disabled,
              ...itemProps
            } = action

            return (
              <Dropdown.Item
                key={id}
                id={id}
                icon={icon}
                isDisabled={isDisabled ?? disabled}
                label={typeof label === 'string' ? label : undefined}
                {...itemProps}
              >
                {label}
              </Dropdown.Item>
            )
          })}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown.Root>
  )
}

function getColumnDefId<TData>(column: ColumnDef<TData, unknown>) {
  return typeof column.id === 'string' ? column.id : undefined
}

function getLeafColumnDefs<TData>(columns: ColumnDef<TData, unknown>[]) {
  return columns.flatMap((column): ColumnDef<TData, unknown>[] => {
    const childColumns = (column as { columns?: ColumnDef<TData, unknown>[] }).columns
    return childColumns?.length ? getLeafColumnDefs(childColumns) : [column]
  })
}

function shouldForceColumnVisible<TData>(column: ColumnDef<TData, unknown>) {
  const id = getColumnDefId(column)
  return (
    column.enableHiding === false ||
    column.meta?.isPrimary === true ||
    column.meta?.isUtility === true ||
    (id !== undefined && isUtilityColumnId(id))
  )
}

function normalizeColumnVisibility<TData>(
  visibility: VisibilityState,
  columns: ColumnDef<TData, unknown>[]
) {
  let normalizedVisibility: VisibilityState | null = null

  for (const column of getLeafColumnDefs(columns)) {
    const id = getColumnDefId(column)
    if (!id || visibility[id] !== false || !shouldForceColumnVisible(column)) continue

    normalizedVisibility ??= { ...visibility }
    normalizedVisibility[id] = true
  }

  return normalizedVisibility ?? visibility
}

function areColumnOrdersEqual(left: ColumnOrderState, right: ColumnOrderState) {
  return left.length === right.length && left.every((id, index) => id === right[index])
}

function normalizeColumnOrder<TData>(
  order: ColumnOrderState,
  columns: ColumnDef<TData, unknown>[]
) {
  const leafColumns = getLeafColumnDefs(columns)
  const columnById = new Map(
    leafColumns
      .map((column) => [getColumnDefId(column), column] as const)
      .filter((entry): entry is readonly [string, ColumnDef<TData, unknown>] => entry[0] !== undefined)
  )
  const allColumnIds = Array.from(columnById.keys())
  if (allColumnIds.length === 0) return order

  const requestedIds = order.filter((id) => columnById.has(id))
  const requestedSet = new Set(requestedIds)
  const orderedIds = [
    ...requestedIds,
    ...allColumnIds.filter((id) => !requestedSet.has(id)),
  ]
  const leftUtilityIds = orderedIds.filter((id) => id === DRAG_COLUMN_ID)
  const rightUtilityIds = orderedIds.filter((id) => {
    const column = columnById.get(id)
    return (
      id !== DRAG_COLUMN_ID &&
      (isUtilityColumnId(id) || column?.meta?.isUtility === true)
    )
  })
  const utilityIds = new Set([...leftUtilityIds, ...rightUtilityIds])
  const regularIds = orderedIds.filter((id) => !utilityIds.has(id))
  const lockedPrimaryIds = regularIds.filter(id => {
    const meta = columnById.get(id)?.meta
    return meta?.isPrimary === true && meta.reorderable === false
  })
  const normalizedOrder = [...leftUtilityIds, ...lockedPrimaryIds,
    ...regularIds.filter(id => !lockedPrimaryIds.includes(id)), ...rightUtilityIds]

  return areColumnOrdersEqual(order, normalizedOrder) ? order : normalizedOrder
}

function getRightPinnedUtilityColumns<TData>(visibleColumns: Column<TData, unknown>[]) {
  const pinnedColumns: Column<TData, unknown>[] = []

  for (let index = visibleColumns.length - 1; index >= 0; index -= 1) {
    const column = visibleColumns[index]
    if (!isUtilityColumn(column)) break

    pinnedColumns.unshift(column)
  }

  return pinnedColumns
}

function getRightPinnedColumnOffset<TData>(
  column: Column<TData, unknown>,
  pinnedColumns: Column<TData, unknown>[],
  columnSizing: ColumnSizingState
) {
  const pinnedIndex = pinnedColumns.findIndex((pinnedColumn) => pinnedColumn.id === column.id)
  if (pinnedIndex === -1) return undefined

  return pinnedColumns
    .slice(pinnedIndex + 1)
    .reduce((offset, pinnedColumn) => offset + getColumnLayoutWidth(pinnedColumn, columnSizing), 0)
}

function isFirstRightPinnedColumn<TData>(
  column: Column<TData, unknown>,
  pinnedColumns: Column<TData, unknown>[]
) {
  return pinnedColumns[0]?.id === column.id
}

export function DataTable<TData>({
  columns: inputColumns,
  data,
  isLoading = false,
  columnLabels,
  emptyState,
  emptyStatePlacement = 'replace',
  loadingLabel = 'Loading',
  onRowSelectionChange,
  rowHeight = 72,
  maxHeight = 600,
  getRowId,
  enableColumnResizing = true,
  columnSizing: controlledColumnSizing,
  onColumnSizingChange,
  columnResizeMode = 'onChange',
  selectionActions,
  rowActions,
  rowExpansion,
  selectionKey,
  pagination,
  columnFilters: controlledColumnFilters,
  onColumnFiltersChange,
  manualFiltering = false,
  enableColumnReorder = false,
  columnOrder: controlledColumnOrder,
  onColumnOrderChange,
  enableColumnVisibility = false,
  pinUtilityColumns = false,
  columnVisibility: controlledColumnVisibility,
  defaultColumnVisibility,
  onColumnVisibilityChange,
  enableRowReorder = false,
  onRowReorder,
  canDragRow,
  initialSorting,
}: DataTableProps<TData>) {
  const columns = useTableHeaderSizing(inputColumns)
  const detailsId = useId()
  const expansionRef = useRef(rowExpansion)
  expansionRef.current = rowExpansion
  const hasRowExpansion = Boolean(rowExpansion)
  const tableContainerRef = useRef<HTMLDivElement>(null)
  const rowActionsConfig = useMemo(() => resolveRowActionsConfig(rowActions), [rowActions])
  const effectiveColumns = useMemo(() => {
    const columnsWithRowActions = rowActionsConfig
      ? [
          ...columns,
          createActionsColumn<TData>(
            (row) => renderRowActions(row, rowActionsConfig),
            {
              id: ROW_ACTIONS_COLUMN_ID,
              width: rowActionsConfig.width ?? DEFAULT_ROW_ACTIONS_WIDTH,
            }
          ),
        ]
      : columns

    const expandedColumns = hasRowExpansion ? [...columnsWithRowActions,
      createActionsColumn<TData>(row => {
        const expansion = expansionRef.current!
        const expanded = expansion.expandedRowId === row.id
        return <button type="button" data-referenceid="table-row-disclosure" id={expansion.getTriggerId?.(row)}
          aria-label={expansion.getLabel(row)} aria-expanded={expanded}
          aria-controls={expanded ? `${detailsId}-${row.id}` : undefined}
          onClick={event => {
            anchorDisclosure(event.currentTarget.closest<HTMLElement>('[data-expansion-row]')!)
            expansion.onExpandedRowChange(expanded ? null : row.id)
          }}
          className="mx-auto flex size-10 cursor-pointer items-center justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-border-brand">
          <DisclosureChevron expanded={expanded} />
        </button>
      }, { id: 'rowDetails', width: 60 }),
    ] : columnsWithRowActions
    return injectDragColumn(expandedColumns, { enabled: enableRowReorder })
  }, [columns, enableRowReorder, rowActionsConfig, hasRowExpansion, detailsId])

  // Row selection state
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  // Page-size-aware tables clear bulk selection when their page or size changes.
  const paginationPage = pagination?.pageSize === undefined ? undefined : pagination.currentPage
  const paginationSize = pagination?.pageSize
  // Reset selection when selectionKey changes
  useEffect(() => {
    setRowSelection({})
  }, [selectionKey, paginationPage, paginationSize])
  // Sorting state
  const [sorting, setSorting] = useState<SortingState>(initialSorting ?? [])
  // Internal column sizing state (used when uncontrolled)
  const [internalColumnSizing, setInternalColumnSizing] = useState<ColumnSizingState>({})
  // Internal column filters state (used when uncontrolled)
  const [internalColumnFilters, setInternalColumnFilters] = useState<ColumnFiltersState>([])
  const shouldManageColumnOrder = enableColumnReorder || enableColumnVisibility
  // Internal column order state (used when uncontrolled) — eagerly initialize from column IDs
  const [internalColumnOrder, setInternalColumnOrder] = useState<ColumnOrderState>(() =>
    shouldManageColumnOrder ? normalizeColumnOrder([], effectiveColumns) : []
  )
  // Internal column visibility state (used when uncontrolled)
  const [internalColumnVisibility, setInternalColumnVisibility] = useState<VisibilityState>(
    () => normalizeColumnVisibility(defaultColumnVisibility ?? {}, effectiveColumns)
  )

  // Use controlled or uncontrolled column sizing
  const columnSizing = controlledColumnSizing ?? internalColumnSizing
  // Use controlled or uncontrolled column filters
  const columnFilters = controlledColumnFilters ?? internalColumnFilters
  // Use controlled or uncontrolled column order
  // Treat empty array as "no custom order" — fall through to internal state (eagerly initialized from column IDs)
  const rawColumnOrder = (controlledColumnOrder && controlledColumnOrder.length > 0)
    ? controlledColumnOrder
    : internalColumnOrder
  const columnOrder = useMemo(
    () => normalizeColumnOrder(rawColumnOrder, effectiveColumns),
    [effectiveColumns, rawColumnOrder]
  )
  // Use controlled or uncontrolled column visibility
  const rawColumnVisibility = controlledColumnVisibility ?? internalColumnVisibility
  const columnVisibility = useMemo(
    () => normalizeColumnVisibility(rawColumnVisibility, effectiveColumns),
    [effectiveColumns, rawColumnVisibility]
  )

  // Handler for column sizing changes - wraps external callback or uses internal state
  const handleColumnSizingChange = (updaterOrValue: Updater<ColumnSizingState>) => {
    if (onColumnSizingChange) {
      onColumnSizingChange(updaterOrValue)
    } else {
      setInternalColumnSizing(updaterOrValue)
    }
  }

  // Handler for column filters changes - wraps external callback or uses internal state
  const handleColumnFiltersChange = (updaterOrValue: Updater<ColumnFiltersState>) => {
    if (onColumnFiltersChange) {
      onColumnFiltersChange(updaterOrValue)
    } else {
      setInternalColumnFilters(updaterOrValue)
    }
  }

  // Ref to always hold the latest effective column visibility (avoids stale closures in callbacks)
  const columnVisibilityRef = useRef(columnVisibility)
  columnVisibilityRef.current = columnVisibility

  // Handler for column visibility changes - updates internal state when uncontrolled and reports next state
  const handleColumnVisibilityChange = useCallback(
    (updaterOrValue: Updater<VisibilityState>) => {
      const updatedValue = typeof updaterOrValue === 'function'
        ? updaterOrValue(columnVisibilityRef.current)
        : updaterOrValue
      const newValue = normalizeColumnVisibility(updatedValue, effectiveColumns)

      if (controlledColumnVisibility === undefined) {
        setInternalColumnVisibility(newValue)
      }

      if (onColumnVisibilityChange) {
        onColumnVisibilityChange(newValue)
      }
    },
    [controlledColumnVisibility, effectiveColumns, onColumnVisibilityChange]
  )

  // Ref to always hold the latest effective column order (avoids stale closures in callbacks)
  const columnOrderRef = useRef(columnOrder)
  columnOrderRef.current = columnOrder

  // Handler for column order changes - wraps external callback or uses internal state
  // Resolves updater functions against the effective column order to handle empty controlled state
  const handleColumnOrderChange = useCallback(
    (updaterOrValue: Updater<ColumnOrderState>) => {
      const updatedValue = typeof updaterOrValue === 'function'
        ? updaterOrValue(columnOrderRef.current)
        : updaterOrValue
      const newValue = normalizeColumnOrder(updatedValue, effectiveColumns)

      // Always update internal state so DnD context stays in sync
      setInternalColumnOrder(newValue)

      if (onColumnOrderChange) {
        onColumnOrderChange(newValue)
      }
    },
    [effectiveColumns, onColumnOrderChange]
  )

  // Column-reorder DnD sensors (8px activation + keyboard coordinates for parity with row reorder)
  const columnSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  // Restrict column drag to horizontal axis only (avoids adding @dnd-kit/modifiers dependency)
  const restrictToHorizontalAxis: Modifier = useCallback(({ transform }) => {
    return { ...transform, y: 0 }
  }, [])

  // Handle column drag end - reorder columns
  const handleColumnDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      if (over && active.id !== over.id) {
        handleColumnOrderChange((prev) => {
          const oldIndex = prev.indexOf(active.id as string)
          const newIndex = prev.indexOf(over.id as string)
          return arrayMove(prev, oldIndex, newIndex)
        })
      }
    },
    [handleColumnOrderChange]
  )

  // getRowId for TanStack Table (index-based fallback when not provided)
  const tableGetRowId = getRowId ?? ((row: TData, index: number) => String(index))

  // getRowId for useRowReorder — must produce the same IDs as TanStack Table
  const reorderGetRowId = useCallback(
    (row: TData): string => (getRowId ? getRowId(row) : String(data.indexOf(row))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getRowId, data]
  )

  // Row reorder hook
  const {
    sensors: rowSensors,
    activeRow,
    areGripsDisabled,
    handleDragStart: handleRowDragStart,
    handleDragEnd: handleRowDragEnd,
    handleDragCancel: handleRowDragCancel,
  } = useRowReorder({
    data,
    getRowId: reorderGetRowId,
    onRowReorder,
    sorting,
    columnFilters,
    canDragRow,
  })

  // Dev-mode warning: enableRowReorder without a stable getRowId (runtime safety net for JS consumers)
  useEffect(() => {
    if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV !== false && enableRowReorder && !getRowId) {
      console.warn(
        '[DataTable] enableRowReorder is true but no getRowId was provided. ' +
        'Row drag-and-drop requires stable IDs — supply a getRowId prop that returns a unique, stable string per row.'
      )
    }
  // intentionally runs once on mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Dev-mode warning: manualFiltering without onColumnFiltersChange (filter clicks would be silent no-ops)
  useEffect(() => {
    if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV !== false && manualFiltering && !onColumnFiltersChange) {
      console.warn(
        '[DataTable] manualFiltering is true but no onColumnFiltersChange was provided. ' +
        'Filter popover clicks will be silent no-ops — supply onColumnFiltersChange so you can translate filter state into fetch params.'
      )
    }
  // intentionally runs once on mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Custom filter function for multi-select
  const multiSelectFilterFn: FilterFn<TData> = (row, columnId, filterValue: string[] | string | null | undefined) => {
    const selectedValues = Array.isArray(filterValue)
      ? filterValue
      : filterValue === undefined || filterValue === null
        ? []
        : [String(filterValue)]

    if (!selectedValues.length) return true
    const cellValue = row.getValue(columnId)
    return selectedValues.includes(String(cellValue))
  }

  const table = useReactTable({
    data,
    columns: effectiveColumns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    ...(manualFiltering ? { manualFiltering: true } : { getFilteredRowModel: getFilteredRowModel() }),
    getRowId: tableGetRowId,
    state: {
      rowSelection,
      sorting,
      columnSizing,
      columnFilters,
      columnVisibility,
      ...(shouldManageColumnOrder ? { columnOrder } : {}),
    },
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    onColumnSizingChange: handleColumnSizingChange,
    onColumnFiltersChange: handleColumnFiltersChange,
    onColumnVisibilityChange: handleColumnVisibilityChange,
    ...(shouldManageColumnOrder ? { onColumnOrderChange: handleColumnOrderChange } : {}),
    enableRowSelection: true,
    enableSorting: true,
    enableColumnResizing,
    columnResizeMode,
    filterFns: {
      multiSelect: multiSelectFilterFn,
    },
  })

  // Notify parent of selection changes
  useEffect(() => {
    if (onRowSelectionChange) {
      const selectedRows = table.getSelectedRowModel().rows.map((row) => row.original)
      onRowSelectionChange(selectedRows)
    }
  }, [rowSelection, onRowSelectionChange, table])

  const { rows } = table.getRowModel()
  const selectedRows = table.getSelectedRowModel().rows
  // The row model also covers client-side filters that exclude every supplied row.
  const emptyBody = emptyStatePlacement === 'body' && rows.length === 0
  // An index from the previous result must never select its replacement.
  // Stable IDs can safely return after filtering; selectionKey still resets them.
  const clearIndexSelection = emptyBody && !getRowId && Object.keys(rowSelection).length > 0
  useEffect(() => {
    if (clearIndexSelection) setRowSelection({})
  }, [clearIndexSelection])

  const selectedCount = emptyBody ? 0 : selectedRows.length
  const rightPinnedColumns = pinUtilityColumns
    ? getRightPinnedUtilityColumns(table.getVisibleLeafColumns())
    : []

  // Virtualizer — skipped when row reorder is enabled (all rows render directly)
  const rowVirtualizer = useVirtualizer({
    count: enableRowReorder || rowExpansion ? 0 : rows.length,
    getScrollElement: () => tableContainerRef.current,
    estimateSize: () => rowHeight,
    overscan: 5,
  })

  const paginationFooter = pagination && (
    pagination.totalPages > 1 ||
    (pagination.pageSize !== undefined && pagination.pageSizeOptions?.length && pagination.onPageSizeChange)
  ) ? <Pagination {...pagination} /> : null

  // Initial loading state. During refreshes, keep the current table mounted so
  // open column menus and selection controls are not reset by a transient fetch.
  if (!emptyBody && isLoading && data.length === 0) {
    return (
      <div
        className="flex flex-col overflow-hidden rounded-xl border border-secondary bg-primary shadow-xs"
        style={{ height: maxHeight }}
        role={rowExpansion ? 'table' : undefined}
        data-untitled-ds='DataTable'>
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <Icon name="loader" size="2xl" className="animate-spin text-quaternary" />
        </div>
        {paginationFooter}
      </div>
    );
  }

  // Empty state
  if (!emptyBody && data.length === 0 && emptyState) {
    return (
      <div
        className="w-full overflow-hidden rounded-xl border border-secondary bg-primary shadow-xs"
        data-untitled-ds='DataTable'>
        {emptyState}
        {paginationFooter}
      </div>
    );
  }

  const virtualRows = rowVirtualizer.getVirtualItems()
  const totalSize = rowVirtualizer.getTotalSize()

  const layoutStyle = getTableLayoutStyle(
    table.getVisibleLeafColumns(), columnSizing,
    enableColumnVisibility && hasHideableColumns(table) &&
      !(table.getVisibleLeafColumns().at(-1) &&
        isUtilityColumn(table.getVisibleLeafColumns().at(-1)!))
  )
  const renderCells = (row: Row<TData>) => row.getVisibleCells().map((cell) => {
    const hasExplicitWidth = hasColumnLayoutWidth(cell.column, columnSizing)
    const isUtilityCol = isUtilityColumn(cell.column)
    const layoutWidth = getColumnLayoutWidth(cell.column, columnSizing)
    const rightPinnedOffset = getRightPinnedColumnOffset(
      cell.column,
      rightPinnedColumns,
      columnSizing
    )
    const isRightPinned = rightPinnedOffset !== undefined

    return (
      <div
        role={rowExpansion ? 'cell' : undefined}
        key={cell.id}
        className={cx(
          bodyCell, 'py-4',
          isUtilityCol ? 'px-2' : 'px-6',
          hasExplicitWidth ? 'shrink-0' : 'flex-1',
          isRightPinned && 'sticky z-10',
          isRightPinned && (row.getIsSelected() || rowExpansion?.expandedRowId === row.id ? 'bg-secondary' : 'bg-primary'),
          isRightPinned &&
            isFirstRightPinnedColumn(cell.column, rightPinnedColumns) &&
            'ml-auto'
        )}
        style={{
          width: hasExplicitWidth ? layoutWidth : undefined,
          flexShrink: hasExplicitWidth ? 0 : undefined,
          right: rightPinnedOffset,
        }}>
        <div className={cx('w-full min-w-0', isUtilityCol && 'flex items-center justify-center')}>
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </div>
      </div>
    );
  })
  const useFlexLayout = typeof maxHeight !== 'number'

  // Find the TanStack Table row matching the currently-dragged data item
  const activeTableRow: Row<TData> | null = activeRow
    ? (rows.find((r) => r.original === activeRow) ?? null)
    : null

  // Sorted item IDs for SortableContext (must match rows order)
  const sortableIds = rows.map((r) => r.id)

  return (
    <div
      className={cx(
        'relative overflow-hidden rounded-xl border border-secondary bg-primary shadow-xs',
        useFlexLayout && 'flex flex-col'
      )}
      style={{
        height: useFlexLayout ? maxHeight : undefined,
      }}
      role={rowExpansion ? 'table' : undefined}
      aria-busy={(isLoading && !emptyBody) || undefined}
      data-loading={isLoading ? 'true' : undefined}
      data-untitled-ds='DataTable'>
      {isLoading && !emptyBody && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-3 z-20 flex size-8 items-center justify-center rounded-full bg-primary/90 shadow-sm ring-1 ring-border-secondary">
          <Icon name="loader" size="md" className="animate-spin text-quaternary" />
        </div>
      )}
      {/* Selection actions bar */}
      {selectedCount > 0 && selectionActions && (
        <TableActionsBar
          selectedCount={selectedCount}
          actions={selectionActions(selectedRows.map((r) => r.original))}
        />
      )}
      {/* Scrollable container for both header and body */}
      <TableScrollContainer
        scrollRef={tableContainerRef}
        fillHeight={useFlexLayout}
        style={{
          maxHeight:
            typeof maxHeight === 'number'
              ? maxHeight - (selectedCount > 0 && selectionActions ? 52 : 0)
              : undefined,
        }}>
        {/* Sticky header - scrolls horizontally with body, stays pinned vertically */}
        <div className="sticky top-0 z-10" role={rowExpansion ? 'rowgroup' : undefined}>
          <HeaderRow
            table={table}
            semanticRows={Boolean(rowExpansion)}
            columnLabels={columnLabels}
            columnSizing={columnSizing}
            enableColumnResizing={enableColumnResizing}
            columnResizeMode={columnResizeMode}
            enableColumnReorder={enableColumnReorder}
            enableColumnVisibility={enableColumnVisibility}
            pinUtilityColumns={pinUtilityColumns}
            sensors={columnSensors}
            columnOrder={columnOrder}
            restrictToHorizontalAxis={restrictToHorizontalAxis}
            handleDragEnd={handleColumnDragEnd}
          />
        </div>

        {/* Anchor the message to the visible viewport even when the last column is in view. */}
        {emptyBody ? (
          <div className="sticky left-0 w-full" role={rowExpansion ? 'row' : undefined}>
            <div role={rowExpansion ? 'cell' : undefined}
              aria-colspan={rowExpansion ? table.getVisibleLeafColumns().length : undefined}>
              {/* Keep the live region outside any aria-busy subtree while loading. */}
              <div role="status" aria-label={isLoading ? loadingLabel : undefined}>
                {isLoading ? (
                  <div className="flex justify-center py-10">
                    <span className="sr-only">{loadingLabel}</span>
                    <Icon name="loader" size="2xl" className="animate-spin text-quaternary" />
                  </div>
                ) : emptyState}
              </div>
            </div>
          </div>
        ) : enableRowReorder ? (
          <DndContext
            sensors={rowSensors}
            collisionDetection={closestCenter}
            onDragStart={handleRowDragStart}
            onDragEnd={handleRowDragEnd}
            onDragCancel={handleRowDragCancel}
          >
            <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
              <div>
                {rows.map((row) => (
                  <SortableTableRow
                    key={row.id}
                    id={row.id}
                    isGripsDisabled={areGripsDisabled}
                    isRowDraggable={canDragRow ? canDragRow(row.original) : true}
                    className={cx(
                      'flex w-full min-w-max items-center border-b border-secondary',
                      row.getIsSelected() && 'bg-secondary'
                    )}
                    style={{ ...layoutStyle, height: rowHeight }}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const hasExplicitWidth = hasColumnLayoutWidth(cell.column, columnSizing)
                      const layoutWidth = getColumnLayoutWidth(cell.column, columnSizing)
                      const rightPinnedOffset = getRightPinnedColumnOffset(
                        cell.column,
                        rightPinnedColumns,
                        columnSizing
                      )
                      const isRightPinned = rightPinnedOffset !== undefined

                      // Drag column gets its own compact padding
                      const isDragCol = cell.column.id === DRAG_COLUMN_ID
                      const isUtilityCol = isUtilityColumn(cell.column)

                      return (
                        <div
                          key={cell.id}
                          className={cx(
                            bodyCell,
                            isDragCol ? 'justify-center px-2' : isUtilityCol ? 'px-2 py-4' : 'px-6 py-4',
                            hasExplicitWidth ? 'shrink-0' : 'flex-1',
                            isRightPinned && 'sticky z-10',
                            isRightPinned && (row.getIsSelected() ? 'bg-secondary' : 'bg-primary'),
                            isRightPinned &&
                              isFirstRightPinnedColumn(cell.column, rightPinnedColumns) &&
                              'ml-auto'
                          )}
                          style={{
                            width: hasExplicitWidth ? layoutWidth : undefined,
                            flexShrink: hasExplicitWidth ? 0 : undefined,
                            right: rightPinnedOffset,
                          }}>
                          <div className={cx('w-full min-w-0', isUtilityCol && 'flex items-center justify-center')}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </div>
                        </div>
                      )
                    })}
                  </SortableTableRow>
                ))}
              </div>
            </SortableContext>
            <DragOverlay>
              {activeTableRow && (
                <DragOverlayRow
                  row={activeTableRow}
                  columnSizing={columnSizing}
                  rowHeight={rowHeight}
                  layoutStyle={layoutStyle}
                />
              )}
            </DragOverlay>
          </DndContext>
        ) : rowExpansion ? (
          <div role="rowgroup" style={{ minWidth: layoutStyle.minWidth }}>
            {rows.map(row => {
              const expanded = rowExpansion.expandedRowId === row.id
              return <Fragment key={row.id}>
                <div role="row" data-referenceid="table-summary-row" data-expansion-row={row.id}
                  className={cx('w-full min-w-max cursor-pointer', disclosureSummary(expanded))}
                  style={{ ...layoutStyle, minHeight: rowHeight }}
                  onClick={event => {
                    if ((event.target as HTMLElement).closest('a, button, input, select, textarea, [role="button"]')) return
                    anchorDisclosure(event.currentTarget)
                    rowExpansion.onExpandedRowChange(expanded ? null : row.id)
                  }}>
                  {renderCells(row)}
                </div>
                <DisclosurePanel layout="table" expanded={expanded}
                  columnCount={table.getVisibleLeafColumns().length} id={`${detailsId}-${row.id}`}>
                  {expanded && rowExpansion.renderDetails(row)}
                </DisclosurePanel>
              </Fragment>
            })}
          </div>
        ) : (
          /* Virtualized path (default) */
          <div style={{ height: totalSize, position: 'relative' }}>
            {virtualRows.map((virtualRow) => {
              const row = rows[virtualRow.index]
              return (
                <div
                  key={row.id}
                  data-index={virtualRow.index}
                  ref={rowVirtualizer.measureElement}
                  className={cx(
                    'absolute left-0 top-0 flex w-full min-w-max items-center border-b border-secondary',
                    row.getIsSelected() && 'bg-secondary'
                  )}
                  style={{
                    ...layoutStyle,
                    height: rowHeight,
                    transform: `translateY(${virtualRow.start}px)`,
                  }}>
                  {renderCells(row)}
                </div>
              );
            })}
          </div>
        )}
      </TableScrollContainer>
      {/* Pagination footer */}
      {paginationFooter}
    </div>
  );
}

// =============================================================================
// HeaderRow — extracted to avoid conditional hook calls in DataTable
// =============================================================================

interface HeaderRowProps<TData> {
  columnLabels?: DataTableColumnLabels
  semanticRows?: boolean
  table: ReactTable<TData>
  columnSizing: ColumnSizingState
  enableColumnResizing: boolean
  columnResizeMode: 'onChange' | 'onEnd'
  enableColumnReorder: boolean
  enableColumnVisibility: boolean
  pinUtilityColumns: boolean
  sensors: SensorDescriptor<SensorOptions>[]
  columnOrder: ColumnOrderState
  restrictToHorizontalAxis: Modifier
  handleDragEnd: (event: DragEndEvent) => void
}

type HeaderResizeStartEvent =
  | ReactMouseEvent<HTMLDivElement>
  | ReactTouchEvent<HTMLDivElement>

const COLUMN_VISIBILITY_TRIGGER_CELL_WIDTH = 56

function getResizeClientX(event: HeaderResizeStartEvent) {
  if ('touches' in event) {
    return event.touches[0]?.clientX ?? null
  }

  return event.clientX
}

function HeaderRow<TData>({
  columnLabels,
  semanticRows,
  table,
  columnSizing,
  enableColumnResizing,
  columnResizeMode,
  enableColumnReorder,
  enableColumnVisibility,
  pinUtilityColumns,
  sensors,
  columnOrder,
  restrictToHorizontalAxis,
  handleDragEnd,
}: HeaderRowProps<TData>) {
  const shouldShowColumnVisibility = enableColumnVisibility && hasHideableColumns(table)
  const rightmostVisibleColumn = table.getVisibleLeafColumns().at(-1)
  const shouldPlaceColumnVisibilityInUtilityHeader =
    shouldShowColumnVisibility &&
    rightmostVisibleColumn !== undefined &&
    isUtilityColumn(rightmostVisibleColumn)
  const layoutStyle = getTableLayoutStyle(table.getVisibleLeafColumns(), columnSizing,
    shouldShowColumnVisibility && !shouldPlaceColumnVisibilityInUtilityHeader)
  const rightPinnedColumns = pinUtilityColumns
    ? getRightPinnedUtilityColumns(table.getVisibleLeafColumns())
    : shouldPlaceColumnVisibilityInUtilityHeader ? [rightmostVisibleColumn] : []
  const [activeResizeColumnId, setActiveResizeColumnId] = useState<string | null>(null)
  const headerCellRefs = useRef<Record<string, RefObject<Element | null>>>({})
  const headerCellRefCallbacks = useRef<Record<string, (node: HTMLDivElement | null) => void>>({})

  const getHeaderCellRef = useCallback((headerId: string) => {
    headerCellRefs.current[headerId] ??= { current: null }
    return headerCellRefs.current[headerId]
  }, [])

  const getHeaderCellRefCallback = useCallback((headerId: string) => {
    headerCellRefCallbacks.current[headerId] ??= (node: HTMLDivElement | null) => {
      getHeaderCellRef(headerId).current = node
    }
    return headerCellRefCallbacks.current[headerId]
  }, [getHeaderCellRef])

  const handleColumnResizeStart = useCallback(
    (column: Column<TData, unknown>, event: HeaderResizeStartEvent) => {
      if ('button' in event && event.button !== 0) return

      const startOffset = getResizeClientX(event)
      if (startOffset === null) return

      event.preventDefault()
      event.stopPropagation()

      const resizeHandle = event.currentTarget
      const headerCell = resizeHandle.parentElement
      const renderedWidth = headerCell?.getBoundingClientRect().width
      const fallbackWidth = getColumnLayoutWidth(column, columnSizing)
      const startWidth = renderedWidth && renderedWidth > 0 ? renderedWidth : fallbackWidth
      let latestWidth = clampColumnResizeWidth(column, startWidth, startWidth)

      const setColumnWidth = (width: number) => {
        table.setColumnSizing((old) => ({
          ...old,
          [column.id]: width,
        }))
      }

      setActiveResizeColumnId(column.id)
      setColumnWidth(latestWidth)

      const updateWidth = (clientX: number, shouldCommit: boolean) => {
        latestWidth = clampColumnResizeWidth(
          column,
          startWidth + clientX - startOffset,
          startWidth
        )

        if (shouldCommit) {
          setColumnWidth(latestWidth)
        }
      }

      const ownerDocument = resizeHandle.ownerDocument

      const cleanup = () => {
        ownerDocument.removeEventListener('mousemove', handleMouseMove)
        ownerDocument.removeEventListener('mouseup', handleMouseUp)
        ownerDocument.removeEventListener('touchmove', handleTouchMove)
        ownerDocument.removeEventListener('touchend', handleTouchEnd)
        setActiveResizeColumnId(null)
      }

      const finishResize = (clientX?: number) => {
        if (typeof clientX === 'number') {
          updateWidth(clientX, columnResizeMode === 'onChange')
        }

        if (columnResizeMode === 'onEnd') {
          setColumnWidth(latestWidth)
        }

        cleanup()
      }

      function handleMouseMove(moveEvent: MouseEvent) {
        updateWidth(moveEvent.clientX, columnResizeMode === 'onChange')
      }

      function handleMouseUp(upEvent: MouseEvent) {
        finishResize(upEvent.clientX)
      }

      function handleTouchMove(moveEvent: TouchEvent) {
        if (moveEvent.cancelable) {
          moveEvent.preventDefault()
          moveEvent.stopPropagation()
        }

        const clientX = moveEvent.touches[0]?.clientX
        if (typeof clientX === 'number') {
          updateWidth(clientX, columnResizeMode === 'onChange')
        }
      }

      function handleTouchEnd(endEvent: TouchEvent) {
        if (endEvent.cancelable) {
          endEvent.preventDefault()
          endEvent.stopPropagation()
        }

        finishResize(endEvent.changedTouches[0]?.clientX)
      }

      ownerDocument.addEventListener('mousemove', handleMouseMove)
      ownerDocument.addEventListener('mouseup', handleMouseUp)
      ownerDocument.addEventListener('touchmove', handleTouchMove, { passive: false })
      ownerDocument.addEventListener('touchend', handleTouchEnd, { passive: false })
    },
    [columnResizeMode, columnSizing, table]
  )

  const headerCells = table.getHeaderGroups().flatMap((headerGroup) =>
    headerGroup.headers.map((header) => {
      const canSort = header.column.getCanSort()
      const canResize = enableColumnResizing && header.column.getCanResize()
      const isResizing = activeResizeColumnId === header.column.id
      const filterMeta = header.column.columnDef.meta
      const canFilter = Boolean(
        filterMeta?.filterable && filterMeta?.filterOptions?.length && header.column.getCanFilter()
      )
      const isUtilityCol = isUtilityColumn(header.column)
      const hasHeaderMenu = !isUtilityCol && !header.isPlaceholder && (
        canSort || canFilter
      )
      const isReorderable =
        enableColumnReorder && !isUtilityCol && header.column.columnDef.meta?.reorderable !== false
      const shouldRenderColumnVisibilityInCell =
        shouldPlaceColumnVisibilityInUtilityHeader &&
        header.column.id === rightmostVisibleColumn?.id &&
        !header.isPlaceholder

      // Get width: prefer dynamic size from columnSizing, fall back to meta width
      const hasExplicitWidth = hasColumnLayoutWidth(header.column, columnSizing)
      const layoutWidth = getColumnLayoutWidth(header.column, columnSizing)
      const rightPinnedOffset = getRightPinnedColumnOffset(
        header.column,
        rightPinnedColumns,
        columnSizing
      )
      const isRightPinned = rightPinnedOffset !== undefined

      const isDragCol = header.column.id === DRAG_COLUMN_ID

      const compactCellClassName = 'justify-center px-2'
      // The row owns the height; vertical padding can enlarge its grid track
      // and paint the hover background over the bottom border.
      const cellClassName = cx(
        'group/header relative flex h-full min-h-0 min-w-0 items-center gap-1',
        isDragCol || isUtilityCol ? compactCellClassName : 'py-0 pl-6 pr-3',
        hasExplicitWidth ? 'shrink-0' : 'flex-1',
        hasHeaderMenu && 'select-none hover:bg-secondary-hover',
        isRightPinned && 'sticky z-20 bg-secondary',
        isRightPinned &&
          isFirstRightPinnedColumn(header.column, rightPinnedColumns) &&
          'ml-auto'
      )
      const cellStyle = {
        width: hasExplicitWidth ? layoutWidth : undefined,
        flexShrink: hasExplicitWidth ? 0 : undefined,
        right: rightPinnedOffset,
      }
      const headerCellRef = getHeaderCellRef(header.id)
      const setHeaderCellRef = getHeaderCellRefCallback(header.id)
      const handleHeaderLabelSort = (
        event: ReactMouseEvent<HTMLElement> | ReactKeyboardEvent<HTMLElement>
      ) => {
        event.stopPropagation()
        header.column.getToggleSortingHandler()?.(event)
      }
      const handleHeaderLabelKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
        if (event.key !== 'Enter' && event.key !== ' ') return

        event.preventDefault()
        handleHeaderLabelSort(event)
      }
      const renderedHeader = header.isPlaceholder
        ? null
        : flexRender(header.column.columnDef.header, header.getContext())
      const cellContent = (
        <>
          {canSort && !header.isPlaceholder ? (
            <span
              role="button"
              tabIndex={0}
              className="min-w-0 truncate cursor-pointer outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-border-brand"
              onClick={handleHeaderLabelSort}
              onKeyDown={handleHeaderLabelKeyDown}
            >
              {renderedHeader}
            </span>
          ) : isUtilityCol ? renderedHeader : (
            <span className="min-w-0 truncate">{renderedHeader}</span>
          )}
          {hasHeaderMenu && (
            <ColumnHeaderMenu
              column={header.column}
              labels={columnLabels}
              triggerRef={headerCellRef}
            />
          )}
          {shouldRenderColumnVisibilityInCell && (
            <ColumnVisibilityDropdown table={table} labels={columnLabels} />
          )}
          {/* Resize handle */}
          {canResize && (
            <div
              role="separator"
              data-referenceid="table-column-resize"
              tabIndex={0}
              aria-orientation="vertical"
              aria-label={columnLabels?.resizeColumn?.(resolveColumnLabel(header.column)) ?? `Resize ${resolveColumnLabel(header.column)} column`}
              aria-valuenow={layoutWidth}
              aria-valuemin={header.column.columnDef.minSize ?? 48}
              aria-valuemax={Math.min(header.column.columnDef.maxSize ?? 800, 800)}
              onKeyDown={event => {
                const min = header.column.columnDef.minSize ?? 48
                const max = Math.min(header.column.columnDef.maxSize ?? 800, 800)
                const increment = event.shiftKey ? 50 : 10
                const next = event.key === 'Home' ? min : event.key === 'End' ? max
                  : event.key === 'ArrowLeft' ? layoutWidth - increment
                  : event.key === 'ArrowRight' ? layoutWidth + increment : null
                if (next === null) return
                event.preventDefault()
                event.stopPropagation()
                table.setColumnSizing(previous => ({ ...previous, [header.column.id]: Math.max(min, Math.min(max, next)) }))
              }}
              onMouseDown={(event) => handleColumnResizeStart(header.column, event)}
              onTouchStart={(event) => handleColumnResizeStart(header.column, event)}
              onClick={(e) => e.stopPropagation()}
              className={cx(
                'absolute right-0 top-0 h-full w-1 cursor-col-resize select-none touch-none',
                'hover:bg-brand-500 active:bg-brand-600',
                'dark:hover:bg-brand-400 dark:active:bg-brand-500',
                isResizing && 'bg-brand-500 dark:bg-brand-400'
              )} />
          )}
        </>
      )

      if (enableColumnReorder) {
        return (
          <DraggableHeaderCell
            key={header.id}
            id={header.id}
            role={semanticRows ? 'columnheader' : undefined}
            ariaLabel={semanticRows ? resolveColumnLabel(header.column) : undefined}
            dragLabel={columnLabels?.dragColumn}
            isDraggable={isReorderable}
            className={cellClassName}
            style={cellStyle}
            setCellRef={setHeaderCellRef}
            forceDragHandleVisible={isResizing}
          >
            {cellContent}
          </DraggableHeaderCell>
        )
      }

      return (
        <div
          role={semanticRows ? 'columnheader' : undefined}
          aria-label={semanticRows ? resolveColumnLabel(header.column) : undefined}
          key={header.id}
          className={cellClassName}
          ref={setHeaderCellRef}
          style={cellStyle}>
          {cellContent}
        </div>
      );
    })
  )

  const standaloneManager = shouldShowColumnVisibility && !shouldPlaceColumnVisibilityInUtilityHeader && (
    <div
      className="sticky right-0 z-20 ml-auto flex h-full shrink-0 items-center justify-center bg-secondary"
      style={{ width: COLUMN_VISIBILITY_TRIGGER_CELL_WIDTH }}>
      <ColumnVisibilityDropdown table={table} labels={columnLabels} />
    </div>
  )

  if (enableColumnReorder) {
    return (
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToHorizontalAxis]}
        onDragEnd={handleDragEnd}
        data-untitled-ds='HeaderRow'>
        <SortableContext items={columnOrder} strategy={horizontalListSortingStrategy}>
          <div
            role={semanticRows ? 'row' : undefined}
            style={layoutStyle}
            className={cx('flex w-full min-w-max items-center', headerBand)}>
            {headerCells}
            {standaloneManager}
          </div>
        </SortableContext>
      </DndContext>
    );
  }

  return (
    <div
      role={semanticRows ? 'row' : undefined}
      style={layoutStyle}
      className={cx('flex w-full min-w-max items-center', headerBand)}
      data-untitled-ds='HeaderRow'>
      {headerCells}
      {standaloneManager}
    </div>
  );
}

// Re-export Checkbox for use in selection columns
export { Checkbox }
