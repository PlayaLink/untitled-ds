import type { Meta, StoryObj } from '@storybook/react'
import { useMemo, useState } from 'react'
import type { ColumnFiltersState, ColumnOrderState, SortingState, VisibilityState } from '@tanstack/react-table'
import { DataTable, type DataTableProps } from './data-table'
import { createColumn, createSelectColumn } from './column-helpers'
import { EditableCell } from './editable-cell'
import { Button } from '../button'
import { createIcon } from '../icon'

const GitHubIcon = createIcon('github')
const FigmaIcon = createIcon('figma')
const CopyIcon = createIcon('copy')
const EditIcon = createIcon('edit')
const TrashIcon = createIcon('trash')

// =============================================================================
// Sample Data
// =============================================================================

interface Product {
  id: string
  name: string
  status: 'active' | 'pending' | 'inactive'
  category: 'electronics' | 'clothing' | 'food' | 'books'
  fulfillmentCenter: string
  price: number
}

interface VisibilityProduct extends Product {
  sku: string
}

interface HeaderMenuProduct extends VisibilityProduct {
  owner: string
  stock: number
}

const fulfillmentCenterOptions = [
  { value: 'atlanta', label: 'Atlanta' },
  { value: 'austin', label: 'Austin' },
  { value: 'baltimore', label: 'Baltimore' },
  { value: 'chicago', label: 'Chicago' },
  { value: 'denver', label: 'Denver' },
  { value: 'detroit', label: 'Detroit' },
  { value: 'houston', label: 'Houston' },
  { value: 'las-vegas', label: 'Las Vegas' },
  { value: 'los-angeles', label: 'Los Angeles' },
  { value: 'miami', label: 'Miami' },
  { value: 'nashville', label: 'Nashville' },
  { value: 'new-york', label: 'New York' },
  { value: 'phoenix', label: 'Phoenix' },
  { value: 'portland', label: 'Portland' },
  { value: 'seattle', label: 'Seattle' },
]

const sampleData: Product[] = [
  { id: '1', name: 'iPhone 15 Pro', status: 'active', category: 'electronics', fulfillmentCenter: 'atlanta', price: 999 },
  { id: '2', name: 'MacBook Pro 14"', status: 'active', category: 'electronics', fulfillmentCenter: 'austin', price: 1999 },
  { id: '3', name: 'Wool Sweater', status: 'pending', category: 'clothing', fulfillmentCenter: 'baltimore', price: 89 },
  { id: '4', name: 'Running Shoes', status: 'active', category: 'clothing', fulfillmentCenter: 'chicago', price: 129 },
  { id: '5', name: 'Organic Coffee Beans', status: 'active', category: 'food', fulfillmentCenter: 'denver', price: 24 },
  { id: '6', name: 'Chocolate Bar', status: 'inactive', category: 'food', fulfillmentCenter: 'detroit', price: 5 },
  { id: '7', name: 'Clean Code Book', status: 'active', category: 'books', fulfillmentCenter: 'houston', price: 45 },
  { id: '8', name: 'Design Patterns', status: 'pending', category: 'books', fulfillmentCenter: 'las-vegas', price: 55 },
  { id: '9', name: 'AirPods Pro', status: 'active', category: 'electronics', fulfillmentCenter: 'los-angeles', price: 249 },
  { id: '10', name: 'Winter Jacket', status: 'inactive', category: 'clothing', fulfillmentCenter: 'miami', price: 199 },
]

const columnVisibilityData: VisibilityProduct[] = sampleData.slice(0, 6).map((product, index) => ({
  ...product,
  sku: ['APL-15P', 'APL-M14', 'APP-WOL', 'APP-RUN', 'GRC-COF', 'GRC-CHO'][index],
}))

const headerMenuData: HeaderMenuProduct[] = sampleData.slice(0, 6).map((product, index) => ({
  ...product,
  sku: ['APL-15P', 'APL-M14', 'APP-WOL', 'APP-RUN', 'GRC-COF', 'GRC-CHO'][index],
  owner: ['Jane', 'Max', 'Priya', 'Sam', 'Lina', 'Owen'][index],
  stock: [32, 14, 7, 21, 48, 0][index],
}))

// =============================================================================
// Meta
// =============================================================================

const meta: Meta<typeof DataTable> = {
  title: 'Components/DataTable',
  component: DataTable,
  parameters: {
    layout: 'padded',
  },
  argTypes: {
    // Appearance
    maxHeight: {
      control: 'number',
      description: 'Maximum height of the table',
      table: { category: 'Appearance' },
    },
    rowHeight: {
      control: 'number',
      description: 'Height of each row',
      table: { category: 'Appearance' },
    },
    // State
    isLoading: {
      control: 'boolean',
      description: 'Show loading state',
      table: { category: 'State' },
    },
    // Behavior
    enableColumnResizing: {
      control: 'boolean',
      description: 'Enable column resizing',
      table: { category: 'Behavior' },
    },
    columnResizeMode: {
      control: 'select',
      options: ['onChange', 'onEnd'],
      description: 'When to update column sizes',
      table: { category: 'Behavior' },
    },
    enableColumnReorder: {
      control: 'boolean',
      description: 'Enable drag-and-drop column reordering',
      table: { category: 'Behavior' },
    },
    enableColumnVisibility: {
      control: 'boolean',
      description: 'Enable the column visibility manager',
      table: { category: 'Behavior' },
    },
    pinUtilityColumns: {
      control: 'boolean',
      description: 'Pin row actions to the right edge. The column manager is always pinned.',
      table: { category: 'Behavior' },
    },
    enableRowReorder: {
      control: 'boolean',
      description: 'Enable drag-and-drop row reordering (disables virtualization)',
      table: { category: 'Behavior' },
    },
    // Advanced
    columns: {
      control: false,
      table: { category: 'Advanced' },
    },
    data: {
      control: false,
      table: { category: 'Advanced' },
    },
    columnFilters: {
      control: false,
      table: { category: 'Advanced' },
    },
    onColumnFiltersChange: {
      control: false,
      table: { category: 'Advanced' },
    },
    columnOrder: {
      control: false,
      table: { category: 'Advanced' },
    },
    onColumnOrderChange: {
      control: false,
      table: { category: 'Advanced' },
    },
    columnVisibility: {
      control: false,
      table: { category: 'Advanced' },
    },
    onColumnVisibilityChange: {
      control: false,
      table: { category: 'Advanced' },
    },
    defaultColumnVisibility: {
      control: false,
      table: { category: 'Advanced' },
    },
  },
  args: {
    maxHeight: 500,
    rowHeight: 72,
    isLoading: false,
    enableColumnResizing: true,
    enableColumnReorder: false,
    enableColumnVisibility: false,
    pinUtilityColumns: false,
  },
}

export default meta
type Story = StoryObj<typeof DataTable<Product>>

// =============================================================================
// Reusable Columns
// =============================================================================

const filterableColumns = [
  createSelectColumn<Product>(),
  createColumn<Product>({
    id: 'name',
    header: 'Product Name',
    accessor: 'name',
    isPrimary: true,
  }),
  createColumn<Product>({
    id: 'status',
    header: 'Status',
    accessor: 'status',
    width: 120,
    filterable: true,
    filterMode: 'multiSelect',
    filterOptions: [
      { value: 'active', label: 'Active' },
      { value: 'pending', label: 'Pending' },
      { value: 'inactive', label: 'Inactive' },
    ],
  }),
  createColumn<Product>({
    id: 'category',
    header: 'Category',
    accessor: 'category',
    width: 140,
    filterable: true,
    filterMode: 'multiSelect',
    filterOptions: [
      { value: 'electronics', label: 'Electronics' },
      { value: 'clothing', label: 'Clothing' },
      { value: 'food', label: 'Food' },
      { value: 'books', label: 'Books' },
    ],
  }),
  createColumn<Product>({
    id: 'price',
    header: 'Price',
    accessor: (row) => `$${row.price}`,
    sortValue: 'price',
    width: 100,
  }),
]

const overviewColumns = [
  ...filterableColumns,
  createColumn<Product>({
    id: 'fulfillmentCenter',
    header: 'Fulfillment Center',
    accessor: (row) => fulfillmentCenterOptions.find((option) => option.value === row.fulfillmentCenter)?.label ?? row.fulfillmentCenter,
    filterValue: 'fulfillmentCenter',
    width: 180,
    filterable: true,
    filterMode: 'multiSelect',
    filterOptions: fulfillmentCenterOptions,
  }),
]

const overviewRowActions: DataTableProps<Product>['rowActions'] = {
  ariaLabel: (row) => `Actions for ${row.original.name}`,
  actions: (row) => [
    {
      id: 'edit',
      label: 'Edit',
      icon: EditIcon,
      onAction: () => console.log('edit:', row.original.id),
    },
    {
      id: 'copy',
      label: 'Copy ID',
      icon: CopyIcon,
      onAction: () => console.log('copy:', row.original.id),
    },
    { type: 'separator' },
    {
      id: 'delete',
      label: 'Delete',
      icon: TrashIcon,
      onAction: () => console.log('delete:', row.original.id),
    },
  ],
}

const columnVisibilityColumns = [
  createSelectColumn<VisibilityProduct>(),
  createColumn<VisibilityProduct>({
    id: 'name',
    header: 'Product Name',
    accessor: 'name',
    isPrimary: true,
  }),
  createColumn<VisibilityProduct>({
    id: 'status',
    header: () => (
      <span className="flex items-center gap-2 text-xs font-semibold text-tertiary">
        Status
        <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-quaternary">
          Live
        </span>
      </span>
    ),
    label: 'Lifecycle status',
    accessor: 'status',
    width: 160,
  }),
  createColumn<VisibilityProduct>({
    id: 'category',
    header: 'Category',
    accessor: 'category',
    width: 140,
  }),
  createColumn<VisibilityProduct>({
    id: 'price',
    header: 'Price',
    accessor: (row) => `$${row.price}`,
    sortValue: 'price',
    width: 100,
  }),
  createColumn<VisibilityProduct>({
    id: 'sku',
    header: 'SKU',
    accessor: 'sku',
    width: 120,
  }),
]

// =============================================================================
// OVERVIEW
// =============================================================================

function InlineEditingExample() {
  const [rows, setRows] = useState([
    { sku: '9010050028', quantity: 5, color: 'Oak', description: 'Dining table base' },
    { sku: '8110309640', quantity: 12, color: 'Walnut', description: 'Dining chair' },
  ])
  type Item = (typeof rows)[number]
  return (
    <div className="flex flex-col gap-4" style={{ maxWidth: 720 }}>
      <div>
        <h3 className="text-lg font-semibold text-primary">Inline editing</h3>
        <p className="text-sm text-tertiary">
          Select a total or description to edit it, or choose a color. Press Enter or click away to save, or Escape to cancel.
        </p>
      </div>
      <DataTable
        data={rows}
        getRowId={row => row.sku}
        columns={[
          createColumn<Item>({ id: 'sku', header: 'SKU', accessor: 'sku', isPrimary: true, width: 160 }),
          createColumn<Item>({
            id: 'quantity', header: 'Total expected', width: 180, sortValue: 'quantity',
            accessor: row => (
              <EditableCell
                label={`total expected for ${row.sku}`}
                value={String(row.quantity)}
                inputMode="numeric"
                validate={value => /^\d+$/.test(value) && Number(value) > 0 && Number.isSafeInteger(Number(value))
                  ? undefined : 'Enter a positive whole number.'}
                onSave={async value => {
                  await new Promise(resolve => setTimeout(resolve, 500))
                  setRows(items => items.map(item => item.sku === row.sku ? { ...item, quantity: Number(value) } : item))
                }}
              />
            ),
          }),
          ...(['description', 'color'] as const).map(key => createColumn<Item>({
            id: key, header: key === 'color' ? 'Color' : 'Description', sortValue: key,
            accessor: row => (
              <EditableCell
                label={`${key} for ${row.sku}`}
                value={row[key]}
                options={key === 'color' ? ['Oak', 'Walnut', 'Black'].map(id => ({ id, label: id })) : undefined}
                onSave={value => setRows(items => items.map(item => item.sku === row.sku ? { ...item, [key]: value } : item))}
              />
            ),
          })),
        ]}
      />
    </div>
  )
}

export const Overview: Story = {
  render: () => (
    <div className="flex flex-col gap-12 px-4 pb-12 pt-8">
      <InlineEditingExample />
      <div className="flex min-w-0 flex-col gap-4" style={{ maxWidth: 640 }}>
        <div>
          <h3 className="text-lg font-semibold text-primary">Horizontal Scroll Shadows</h3>
          <p className="text-sm text-tertiary">
            Scroll sideways to reveal more columns. A shadow marks each edge with hidden content.
            The column manager stays on the right while row actions scroll with the columns.
            Try both light and dark themes.
          </p>
        </div>
        <DataTable
          columns={overviewColumns.map(column => column.id === 'name'
            ? { ...column, size: 280, meta: { ...column.meta, width: 280 } }
            : column)}
          data={sampleData}
          getRowId={row => row.id}
          enableColumnVisibility
          pinUtilityColumns={false}
          rowActions={overviewRowActions}
          maxHeight={320}
        />
      </div>

      {/* Column Filtering */}
      <div className="flex flex-col gap-4">
        <div>
          <h3 className="text-lg font-semibold text-primary">Column Filtering</h3>
          <p className="text-sm text-tertiary">
            Open the column menu in Status, Category, or Fulfillment Center to combine multiple filter options.
          </p>
        </div>
        <DataTable
          columns={overviewColumns}
          data={sampleData}
          getRowId={(row) => row.id}
          enableColumnVisibility
          rowActions={overviewRowActions}
          maxHeight={400}
        />
      </div>

      {/* Filter Modes */}
      <div className="flex flex-col gap-4">
        <div>
          <h3 className="text-lg font-semibold text-primary">Filter Modes</h3>
          <p className="text-sm text-tertiary">
            Status and Category use multi-select filters by default; single-select remains available for exclusive workflows.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-6">
          <div className="rounded-lg border border-secondary p-4">
            <p className="mb-2 text-xs font-medium text-quaternary">DEFAULT</p>
            <p className="text-sm text-tertiary">
              Option-based grid filters use checkboxes so users can combine matching values.
            </p>
          </div>
          <div className="rounded-lg border border-secondary p-4">
            <p className="mb-2 text-xs font-medium text-quaternary">ESCAPE HATCH</p>
            <p className="text-sm text-tertiary">
              Use single-select only when a column should behave like one exclusive slice.
            </p>
          </div>
        </div>
      </div>

      {/* Combined with Sorting */}
      <div className="flex flex-col gap-4">
        <div>
          <h3 className="text-lg font-semibold text-primary">Filter + Sort</h3>
          <p className="text-sm text-tertiary">
            Use the column menu to combine explicit sorting with single-select and multi-select filters.
          </p>
        </div>
        <DataTable
          columns={filterableColumns}
          data={sampleData}
          getRowId={(row) => row.id}
          maxHeight={300}
        />
      </div>

      {/* Column Reordering */}
      <div className="flex flex-col gap-4">
        <div>
          <h3 className="text-lg font-semibold text-primary">Column Reordering</h3>
          <p className="text-sm text-tertiary">
            Drag the grip handle on the left side of column headers to reorder. Select and actions
            columns are not reorderable.
          </p>
        </div>
        <DataTable
          columns={filterableColumns}
          data={sampleData}
          getRowId={(row) => row.id}
          enableColumnReorder
          rowActions={overviewRowActions}
          maxHeight={400}
        />
      </div>

      <InlineDetailsExample />

      {/* Controlled Column Order */}
      <ControlledColumnOrderExample />

      {/* Controlled Column Visibility */}
      <ControlledColumnVisibilityExample />

      {/* Controlled Filter State */}
      <ControlledExample />

      {/* Server-Side Filtering */}
      <ServerSideFilteringExample />

      {/* Row Reordering */}
      <RowReorderExample />

      {/* Row Reordering — disabled grips under active sort */}
      <RowReorderSortDisabledExample />

      {/* Row Reordering — mixed pinned / draggable rows */}
      <RowReorderPinnedExample />
    </div>
  ),
}

export const ColumnVisibility: StoryObj<typeof DataTable<VisibilityProduct>> = {
  name: 'Column Visibility',
  render: () => (
    <div className="flex max-w-5xl flex-col gap-4 px-4 py-8">
      <div>
        <h3 className="text-lg font-semibold text-primary">Column Visibility</h3>
        <p className="text-sm text-tertiary">
          Open the column menu to hide visible columns or restore the SKU column.
        </p>
      </div>
      <DataTable
        columns={columnVisibilityColumns}
        data={columnVisibilityData}
        getRowId={(row) => row.id}
        enableColumnVisibility
        defaultColumnVisibility={{ sku: false }}
        maxHeight={420}
      />
    </div>
  ),
}

export const UnifiedHeaderMenu: StoryObj<typeof DataTable<HeaderMenuProduct>> = {
  name: 'Unified Header Menu',
  render: () => {
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([
      { id: 'category', value: ['electronics'] },
    ])
    const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({
      sku: false,
    })
    const initialSorting: SortingState = [{ id: 'price', desc: true }]

    const headerMenuColumns = [
      createSelectColumn<HeaderMenuProduct>(),
      createColumn<HeaderMenuProduct>({
        id: 'name',
        header: 'Product Name',
        label: 'Product',
        accessor: 'name',
        isPrimary: true,
      }),
      createColumn<HeaderMenuProduct>({
        id: 'status',
        header: 'Status',
        accessor: 'status',
        sortable: false,
        filterable: true,
        filterMode: 'select',
        filterOptions: [
          { value: 'active', label: 'Active' },
          { value: 'pending', label: 'Pending' },
          { value: 'inactive', label: 'Inactive' },
        ],
        width: 132,
      }),
      createColumn<HeaderMenuProduct>({
        id: 'category',
        header: 'Category',
        accessor: 'category',
        sortable: false,
        filterable: true,
        filterMode: 'multiSelect',
        filterOptions: [
          { value: 'electronics', label: 'Electronics' },
          { value: 'clothing', label: 'Clothing' },
          { value: 'food', label: 'Food' },
          { value: 'books', label: 'Books' },
        ],
        width: 152,
      }),
      createColumn<HeaderMenuProduct>({
        id: 'sku',
        header: 'SKU',
        accessor: 'sku',
        sortable: false,
        width: 120,
      }),
      createColumn<HeaderMenuProduct>({
        id: 'owner',
        header: 'Owner',
        accessor: 'owner',
        width: 120,
      }),
      createColumn<HeaderMenuProduct>({
        id: 'stock',
        header: 'Stock',
        accessor: 'stock',
        sortable: false,
        canHide: false,
        width: 96,
      }),
      createColumn<HeaderMenuProduct>({
        id: 'price',
        header: 'Price',
        accessor: (row) => `$${row.price}`,
        sortValue: 'price',
        width: 108,
      }),
    ]

    return (
      <div className="flex max-w-6xl flex-col gap-4 px-4 py-8">
        <div>
          <h3 className="text-lg font-semibold text-primary">Unified Header Menu</h3>
          <p className="text-sm text-tertiary">
            Open each chevron to evaluate sortable-only, filterable, active-filter, hideable, and
            locked-column behavior through one header control. Select Pending with Electronics
            applied, then clear Status from the same header to bring the rows back.
          </p>
        </div>
        <div className="rounded-lg bg-secondary p-3 font-mono text-xs">
          columnFilters: {JSON.stringify(columnFilters)} | columnVisibility:{' '}
          {JSON.stringify(columnVisibility)}
        </div>
        <DataTable
          columns={headerMenuColumns}
          data={headerMenuData}
          emptyStatePlacement="body"
          emptyState={<p className="py-10 text-center text-tertiary">No products match these filters.</p>}
          getRowId={(row) => row.id}
          enableColumnVisibility
          columnFilters={columnFilters}
          onColumnFiltersChange={setColumnFilters}
          columnVisibility={columnVisibility}
          onColumnVisibilityChange={setColumnVisibility}
          initialSorting={initialSorting}
          maxHeight={420}
        />
      </div>
    )
  },
}

function ControlledColumnOrderExample() {
  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>([
    'select',
    'name',
    'status',
    'category',
    'price',
  ])

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-lg font-semibold text-primary">Controlled Column Order</h3>
        <p className="text-sm text-tertiary">
          Pass columnOrder and onColumnOrderChange for controlled mode (useful for persistence)
        </p>
      </div>
      <div className="rounded-lg bg-secondary p-3 font-mono text-xs">
        columnOrder: {JSON.stringify(columnOrder)}
      </div>
      <DataTable
        columns={filterableColumns}
        data={sampleData}
        getRowId={(row) => row.id}
        enableColumnReorder
        columnOrder={columnOrder}
        onColumnOrderChange={setColumnOrder}
        maxHeight={300}
      />
    </div>
  )
}

function ControlledColumnVisibilityExample() {
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({
    price: false,
  })

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-lg font-semibold text-primary">Controlled Column Visibility</h3>
        <p className="text-sm text-tertiary">
          Pass columnVisibility and onColumnVisibilityChange for controlled mode (useful for persistence)
        </p>
      </div>
      <div className="rounded-lg bg-secondary p-3 font-mono text-xs">
        columnVisibility: {JSON.stringify(columnVisibility)}
      </div>
      <DataTable
        columns={filterableColumns}
        data={sampleData}
        getRowId={(row) => row.id}
        enableColumnVisibility
        columnVisibility={columnVisibility}
        onColumnVisibilityChange={setColumnVisibility}
        maxHeight={300}
      />
    </div>
  )
}

function ControlledExample() {
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([
    { id: 'status', value: ['active'] },
  ])

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-lg font-semibold text-primary">Controlled Filter State</h3>
        <p className="text-sm text-tertiary">
          Pass columnFilters and onColumnFiltersChange for controlled mode (useful for persistence)
        </p>
      </div>
      <div className="rounded-lg bg-secondary p-3 font-mono text-xs">
        columnFilters: {JSON.stringify(columnFilters)}
      </div>
      <DataTable
        columns={filterableColumns}
        data={sampleData}
        getRowId={(row) => row.id}
        columnFilters={columnFilters}
        onColumnFiltersChange={setColumnFilters}
        maxHeight={300}
      />
    </div>
  )
}

function ServerSideFilteringExample() {
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])

  // Simulated server fetch: filters `sampleData` against the current `columnFilters`.
  // In a real app this would be a REST call; the callback would translate `columnFilters`
  // into query params and the response would already be filtered.
  const serverData = useMemo(() => {
    if (columnFilters.length === 0) return sampleData
    return sampleData.filter((row) =>
      columnFilters.every((f) => {
        const cellValue = String(row[f.id as keyof Product])
        if (Array.isArray(f.value)) return (f.value as string[]).includes(cellValue)
        return cellValue === f.value
      })
    )
  }, [columnFilters])

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-lg font-semibold text-primary">Server-Side Filtering</h3>
        <p className="text-sm text-tertiary">
          Pass <code className="rounded bg-tertiary px-1 font-mono text-xs">manualFiltering</code>{' '}
          with controlled <code className="rounded bg-tertiary px-1 font-mono text-xs">columnFilters</code>{' '}
          to drive a server-side filter pipeline. The popover reports state upward via{' '}
          <code className="rounded bg-tertiary px-1 font-mono text-xs">onColumnFiltersChange</code>;
          the consumer translates it into fetch params. The table renders whatever{' '}
          <code className="rounded bg-tertiary px-1 font-mono text-xs">data</code> the server
          returns, with no in-memory filter pass.
        </p>
      </div>
      <div className="rounded-lg bg-secondary p-3 font-mono text-xs">
        columnFilters: {JSON.stringify(columnFilters)} — rows returned: {serverData.length}
      </div>
      <DataTable
        columns={filterableColumns}
        data={serverData}
        getRowId={(row) => row.id}
        manualFiltering
        columnFilters={columnFilters}
        onColumnFiltersChange={setColumnFilters}
        maxHeight={300}
      />
    </div>
  )
}

function RowReorderExample() {
  const [items, setItems] = useState(sampleData.slice(0, 6))

  const reorderColumns = [
    createSelectColumn<Product>(),
    createColumn<Product>({ id: 'name', header: 'Product Name', accessor: 'name', isPrimary: true }),
    createColumn<Product>({ id: 'status', header: 'Status', accessor: 'status', width: 120 }),
    createColumn<Product>({ id: 'price', header: 'Price', accessor: (row) => `$${row.price}`, sortValue: 'price', width: 100 }),
  ]

  const handleRowReorder: DataTableProps<Product>['onRowReorder'] = (reordered) => {
    setItems(reordered)
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-lg font-semibold text-primary">Row Reordering</h3>
        <p className="text-sm text-tertiary">
          Drag the grip handle on the left to reorder rows. Grips disable automatically when a sort
          or filter is active. Targets datasets of at most a few hundred rows (virtualization
          disabled).
        </p>
      </div>
      <DataTable
        columns={reorderColumns}
        data={items}
        getRowId={(row) => row.id}
        enableRowReorder
        onRowReorder={handleRowReorder}
        maxHeight={400}
      />
    </div>
  )
}

function RowReorderSortDisabledExample() {
  const [items, setItems] = useState(sampleData.slice(0, 6))

  const reorderColumns = [
    createColumn<Product>({ id: 'name', header: 'Product Name', accessor: 'name', isPrimary: true }),
    createColumn<Product>({ id: 'status', header: 'Status', accessor: 'status', width: 120 }),
    createColumn<Product>({ id: 'price', header: 'Price', accessor: (row) => `$${row.price}`, sortValue: 'price', width: 100 }),
  ]

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-lg font-semibold text-primary">Row Reordering — Grips Disabled Under Sort</h3>
        <p className="text-sm text-tertiary">
          When a column sort is active, all drag grips disable and show a "Clear sort to reorder"
          tooltip. Click a sortable header or use its menu to change sorting and watch grips change state.
        </p>
      </div>
      <DataTable
        columns={reorderColumns}
        data={items}
        getRowId={(row) => row.id}
        enableRowReorder
        onRowReorder={(reordered) => setItems(reordered)}
        initialSorting={[{ id: 'price', desc: false }]}
        maxHeight={400}
      />
    </div>
  )
}

interface PinnedProduct extends Product {
  pinned: boolean
}

const pinnedSampleData: PinnedProduct[] = sampleData.slice(0, 6).map((product, index) => ({
  ...product,
  pinned: index < 2,
}))

function RowReorderPinnedExample() {
  const [items, setItems] = useState(pinnedSampleData)

  const pinnedColumns = [
    createColumn<PinnedProduct>({ id: 'name', header: 'Product Name', accessor: 'name', isPrimary: true }),
    createColumn<PinnedProduct>({ id: 'status', header: 'Status', accessor: 'status', width: 120 }),
    createColumn<PinnedProduct>({
      id: 'pinned',
      header: 'Pinned',
      accessor: (row) => (row.pinned ? 'Pinned' : '—'),
      width: 100,
    }),
  ]

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-lg font-semibold text-primary">Row Reordering — Pinned Rows</h3>
        <p className="text-sm text-tertiary">
          Pinned rows (first two) have no grip and cannot be dragged. Draggable rows can still be
          dropped above or below them via the <code className="rounded bg-tertiary px-1 font-mono text-xs">canDragRow</code> predicate.
        </p>
      </div>
      <DataTable
        columns={pinnedColumns}
        data={items}
        getRowId={(row) => row.id}
        enableRowReorder
        canDragRow={(row) => !row.pinned}
        onRowReorder={(reordered) => setItems(reordered)}
        maxHeight={400}
      />
    </div>
  )
}

// =============================================================================
// PROPS
// =============================================================================

export const Props: Story = {
  tags: ['show-panel'],
  args: {
    maxHeight: 500,
    rowHeight: 72,
    isLoading: false,
    enableColumnResizing: true,
    enableColumnReorder: false,
    enableColumnVisibility: false,
  },
  render: (args) => (
    <DataTable
      {...args}
      columns={filterableColumns}
      data={sampleData}
      getRowId={(row) => row.id}
    />
  ),
}

// =============================================================================
// SOURCE CODE + DESIGN
// =============================================================================

export const SourceCodeAndDesign: Story = {
  name: 'Source Code + Design',
  render: () => (
    <div className="flex min-w-[480px] flex-col items-center gap-8 py-12">
      <div className="flex flex-col items-center gap-4 text-center">
        <h2 className="text-display-xs font-semibold text-primary">Source Code + Figma Design</h2>
        <p className="text-md text-tertiary">DataTable with column filtering support</p>
      </div>
      <div className="flex gap-4">
        <Button
          href="https://github.com/PlayaLink/untitled-ds/tree/main/src/components/data-table"
          target="_blank"
          iconLeading={GitHubIcon}
          color="secondary"
        >
          View on GitHub
        </Button>
        <Button
          href="https://www.figma.com/design/BKdSTgTBkVSNMbQ9LipOBb/%E2%9D%96-APPLICATION-COMPONENTS?node-id=18491-84535&t=B1pAU58KB0v1X7ge-1"
          target="_blank"
          iconLeading={FigmaIcon}
          color="primary"
        >
          View in Figma
        </Button>
      </div>
      <div className="mt-4 w-full max-w-3xl">
        <DataTable
          columns={filterableColumns}
          data={sampleData.slice(0, 5)}
          getRowId={(row) => row.id}
          maxHeight={350}
        />
      </div>
    </div>
  ),
}

/** Controlled pagination: the app supplies the page slice and page-size policy. */
export const PageSizeOptions: Story = {
  render: () => {
    const [page, setPage] = useState(1)
    const [pageSize, setPageSize] = useState(5)
    const columns = useMemo(() => [
      createSelectColumn<Product>(),
      createColumn<Product>({ id: 'name', header: 'Name', accessor: 'name' }),
    ], [])
    return <DataTable columns={columns} data={sampleData.slice((page - 1) * pageSize, page * pageSize)}
      getRowId={(row) => row.id} pagination={{ currentPage: page,
        totalPages: Math.ceil(sampleData.length / pageSize), total: sampleData.length,
        onPageChange: setPage, pageSize, pageSizeOptions: [5, 10, 25],
        onPageSizeChange: (size) => { setPageSize(size); setPage(1) },
      }} />
  },
}

function InlineDetailsExample() {
  const [expandedRowId, onExpandedRowChange] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-lg font-semibold text-primary">
        Inline details (paginated data)
      </h3>
      <p className="text-sm text-tertiary">
        Open a row with Enter, Space, or a click. The summary and details
        share a continuous rail. Switch rows to check scroll position, or
        enable reduced motion to skip the transition.
      </p>
      <DataTable
        columns={overviewColumns}
        data={sampleData.slice(0, 3)}
        getRowId={(row) => row.id}
        enableColumnReorder
        enableColumnVisibility
        maxHeight="auto"
        rowExpansion={{
          expandedRowId,
          onExpandedRowChange,
          getLabel: (row) => `Details for ${row.original.name}`,
          renderDetails: (row) => (
            <div className="p-6 text-sm text-secondary">
              {row.index === 0 ? (
                <ul className="divide-y divide-secondary">
                  <li className="py-2">Received · 12 units</li>
                  <li className="py-2">Inspected · 8 units</li>
                </ul>
              ) : row.index === 1 ? (
                'No stock movements recorded.'
              ) : (
                <table className="w-full text-left">
                  <caption className="text-left font-medium">Stock by location</caption>
                  <thead><tr><th>Location</th><th>Units</th></tr></thead>
                  <tbody><tr><td>Warehouse</td><td>12</td></tr></tbody>
                </table>
              )}
            </div>
          ),
        }}
      />
    </div>
  );
}
