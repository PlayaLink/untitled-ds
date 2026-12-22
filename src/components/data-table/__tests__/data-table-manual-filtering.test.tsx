import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useState } from 'react'
import type { ColumnDef, ColumnFiltersState } from '@tanstack/react-table'

// JSDOM gives refs a 0x0 bounding box, which makes TanStack Virtual render
// zero items. Mock the virtualizer to render every row so DOM assertions work.
vi.mock('@tanstack/react-virtual', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    useVirtualizer: ({ count }: { count: number }) => ({
      getVirtualItems: () =>
        Array.from({ length: count }, (_, i) => ({
          index: i,
          start: i * 72,
          size: 72,
          end: (i + 1) * 72,
          key: i,
          lane: 0,
        })),
      getTotalSize: () => count * 72,
      measureElement: () => {},
    }),
  }
})

// eslint-disable-next-line import/first
import { DataTable } from '../data-table'
// eslint-disable-next-line import/first
import { createColumn, createSelectColumn } from '../column-helpers'

interface Item { id: string; name: string; status: 'active' | 'inactive' }

const columns: ColumnDef<Item, unknown>[] = [
  createColumn<Item>({ id: 'name', header: 'Name', accessor: 'name' }),
  createColumn<Item>({
    id: 'status',
    header: 'Status',
    accessor: 'status',
    filterable: true,
    filterMode: 'select',
    filterOptions: [
      { value: 'active', label: 'Active' },
      { value: 'inactive', label: 'Inactive' },
    ],
  }),
]

const defaultMultiSelectColumns: ColumnDef<Item, unknown>[] = [
  createColumn<Item>({ id: 'name', header: 'Name', accessor: 'name' }),
  createColumn<Item>({
    id: 'status',
    header: 'Status',
    accessor: 'status',
    filterable: true,
    filterOptions: [
      { value: 'active', label: 'Active' },
      { value: 'inactive', label: 'Inactive' },
    ],
  }),
]

const data: Item[] = [
  { id: 'a', name: 'Alpha', status: 'active' },
  { id: 'b', name: 'Bravo', status: 'inactive' },
  { id: 'c', name: 'Charlie', status: 'active' },
]

describe('DataTable manualFiltering', () => {
  let warnSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warnSpy.mockRestore()
  })

  it('keeps the same header through a pending request and a zero-result response', () => {
    const props = {
      columns, manualFiltering: true, emptyState: 'No matches',
      emptyStatePlacement: 'body' as const,
      columnFilters: [{ id: 'status', value: 'inactive' }],
      onColumnFiltersChange: vi.fn(),
    }
    const { rerender } = render(<DataTable {...props} data={data} />)
    const menu = () => screen.getByRole('button', { name: /column menu for status, 1 filter active/i })
    const header = menu()
    rerender(<DataTable {...props} data={[]} isLoading />)
    expect(screen.queryByText('No matches')).toBeNull()
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy()
    expect(menu()).toBe(header)
    rerender(<DataTable {...props} data={[]} />)
    expect(screen.getByRole('status').textContent).toBe('No matches')
    expect(menu()).toBe(header)
    fireEvent.click(header)
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(props.onColumnFiltersChange).toHaveBeenCalled()
  })

  it('announces pending results in the caller language without announcing a miss', () => {
    const props = { columns, data: [], emptyState: 'Sin resultados',
      emptyStatePlacement: 'body' as const, loadingLabel: 'Cargando resultados' }
    const { rerender } = render(<DataTable {...props} isLoading />)
    const status = screen.getByRole('status', { name: 'Cargando resultados' })
    expect(status.textContent).toBe('Cargando resultados')
    expect(status.closest('[aria-busy="true"]')).toBeNull()
    expect(screen.queryByText('Sin resultados')).toBeNull()
    rerender(<DataTable {...props} />)
    expect(screen.getByRole('status').textContent).toBe('Sin resultados')
    expect(screen.queryByText('Cargando resultados')).toBeNull()
  })

  it('does not transfer an index selection to the next manual result at the same position', () => {
    const onRowSelectionChange = vi.fn()
    const selectionActions = vi.fn(() => [])
    const props = {
      columns: [createSelectColumn<Item>(), ...columns], manualFiltering: true,
      onColumnFiltersChange: vi.fn(), onRowSelectionChange, selectionActions,
      emptyStatePlacement: 'body' as const, emptyState: 'No matches',
    }
    const { rerender } = render(<DataTable {...props} data={[data[0]]} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select row' }))
    expect(onRowSelectionChange).toHaveBeenLastCalledWith([data[0]])
    selectionActions.mockClear()
    rerender(<DataTable {...props} data={[]} isLoading />)
    rerender(<DataTable {...props} data={[]} />)
    expect(onRowSelectionChange).toHaveBeenLastCalledWith([])
    rerender(<DataTable {...props} data={[data[1]]} />)
    expect(screen.getByRole('checkbox', { name: 'Select row', checked: false })).toBeTruthy()
    expect(selectionActions).not.toHaveBeenCalled()
  })

  it('retains stable selection only for the same ID and honors caller resets', () => {
    const props = {
      columns: [createSelectColumn<Item>(), ...columns], getRowId: (row: Item) => row.id,
      emptyStatePlacement: 'body' as const, emptyState: 'No matches',
    }
    const { rerender } = render(<DataTable {...props} data={[data[0]]} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select row' }))
    rerender(<DataTable {...props} data={[]} />)
    rerender(<DataTable {...props} data={[data[1]]} />)
    expect(screen.getByRole('checkbox', { name: 'Select row', checked: false })).toBeTruthy()
    rerender(<DataTable {...props} data={[data[0]]} />)
    expect(screen.getByRole('checkbox', { name: 'Select row', checked: true })).toBeTruthy()
    rerender(<DataTable {...props} data={[]} selectionKey="another-scope" />)
    rerender(<DataTable {...props} data={[data[0]]} selectionKey="another-scope" />)
    expect(screen.getByRole('checkbox', { name: 'Select row', checked: false })).toBeTruthy()
  })

  it('uses filtered rows, not just the supplied array, for a body empty state', () => {
    render(<DataTable columns={columns} data={[data[0]]}
      emptyStatePlacement="body" emptyState="No matches" />)
    const menu = () => screen.getByRole('button', { name: /column menu for status/i })
    fireEvent.click(menu())
    fireEvent.click(screen.getByRole('button', { name: 'Inactive' }))
    expect(screen.getByText('No matches')).toBeTruthy()
    expect(screen.queryByText('Alpha')).toBeNull()
    fireEvent.click(menu())
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.getByText('Alpha')).toBeTruthy()
    expect(screen.queryByText('No matches')).toBeNull()
  })

  it('still replaces the entire table by default', () => {
    render(<DataTable columns={columns} data={[]} emptyState="First use" />)
    expect(screen.getByText('First use')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /column menu for status/i })).toBeNull()
  })

  it('uses the provided filter labels when recovering through a column menu', () => {
    render(
      <DataTable
        columns={columns}
        data={[]}
        emptyStatePlacement="body"
        emptyState="Sin resultados"
        columnFilters={[{ id: 'status', value: 'inactive' }]}
        columnLabels={{
          columnMenu: label => `Menú de ${label}`,
          activeFilters: count => `${count} filtro activo`,
          filter: 'Filtros',
          clearFilter: 'Limpiar',
        }}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Menú de Status, 1 filtro activo' }))
    expect(screen.getByText('Filtros')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Limpiar' })).toBeTruthy()
  })

  it('renders all data rows unchanged when manualFiltering is true, even with an active filter value', () => {
    // Active filter on "status = inactive" would normally hide 2 of 3 rows client-side.
    // Manual mode must skip the in-memory pass and render whatever `data` contains.
    render(
      <DataTable
        columns={columns}
        data={data}
        getRowId={(row) => row.id}
        manualFiltering
        columnFilters={[{ id: 'status', value: 'inactive' }]}
        onColumnFiltersChange={() => {}}
      />
    )

    expect(screen.getByText('Alpha')).toBeTruthy()
    expect(screen.getByText('Bravo')).toBeTruthy()
    expect(screen.getByText('Charlie')).toBeTruthy()
  })

  it('uses a subtle active-state trigger for filtered columns', () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        getRowId={(row) => row.id}
        manualFiltering
        columnFilters={[{ id: 'status', value: 'active' }]}
        onColumnFiltersChange={() => {}}
      />
    )

    expect(screen.getByRole('button', { name: /column menu for status/i }).getAttribute('data-state')).toBe('active')
  })

  it('fires onColumnFiltersChange when a popover option is toggled in manual mode', () => {
    const onColumnFiltersChange = vi.fn()

    render(
      <DataTable
        columns={columns}
        data={data}
        getRowId={(row) => row.id}
        manualFiltering
        columnFilters={[]}
        onColumnFiltersChange={onColumnFiltersChange}
      />
    )

    // Open the status column menu and click "Active" via its filter menu item.
    fireEvent.click(screen.getByRole('button', { name: /column menu for status/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Active' }))

    expect(onColumnFiltersChange).toHaveBeenCalled()
  })

  it('applies client-side filtering when manualFiltering is false (default)', () => {
    // Regression guard: default behavior must still filter in-memory.
    render(
      <DataTable
        columns={columns}
        data={data}
        getRowId={(row) => row.id}
        columnFilters={[{ id: 'status', value: 'inactive' }]}
        onColumnFiltersChange={() => {}}
      />
    )

    expect(screen.queryByText('Alpha')).toBeNull()
    expect(screen.getByText('Bravo')).toBeTruthy()
    expect(screen.queryByText('Charlie')).toBeNull()
  })

  it('normalizes legacy string values for default multi-select filters', () => {
    render(
      <DataTable
        columns={defaultMultiSelectColumns}
        data={data}
        getRowId={(row) => row.id}
        columnFilters={[{ id: 'status', value: 'inactive' }]}
        onColumnFiltersChange={() => {}}
      />
    )

    expect(screen.queryByText('Alpha')).toBeNull()
    expect(screen.getByText('Bravo')).toBeTruthy()
    expect(screen.queryByText('Charlie')).toBeNull()
  })

  it('reflects controlled columnFilters in the popover selected state on mount and across re-renders', () => {
    function Harness({ filters }: { filters: ColumnFiltersState }) {
      const [current, setCurrent] = useState(filters)
      // Sync prop changes into state so rerender swaps the controlled value
      if (filters !== current) setCurrent(filters)
      return (
        <DataTable
          columns={columns}
          data={data}
          getRowId={(row) => row.id}
          manualFiltering
          columnFilters={current}
          onColumnFiltersChange={() => {}}
        />
      )
    }

    const { rerender } = render(<Harness filters={[{ id: 'status', value: 'active' }]} />)

    // Open popover by clicking the column menu trigger
    fireEvent.click(screen.getByRole('button', { name: /column menu for status/i }))

    expect(screen.getByRole('button', { name: 'Active' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Inactive' }).getAttribute('aria-pressed')).toBe('false')

    // Re-render with a different controlled value
    rerender(<Harness filters={[{ id: 'status', value: 'inactive' }]} />)

    expect(screen.getByRole('button', { name: 'Active' }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByRole('button', { name: 'Inactive' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('warns once on mount when manualFiltering is true and onColumnFiltersChange is missing', () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        getRowId={(row) => row.id}
        manualFiltering
      />
    )

    expect(warnSpy).toHaveBeenCalledTimes(1)
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('manualFiltering'))
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('onColumnFiltersChange'))
  })

  it('does not warn when manualFiltering is true and onColumnFiltersChange is provided', () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        getRowId={(row) => row.id}
        manualFiltering
        columnFilters={[]}
        onColumnFiltersChange={() => {}}
      />
    )
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('does not warn when manualFiltering is false (default)', () => {
    render(<DataTable columns={columns} data={data} getRowId={(row) => row.id} />)
    expect(warnSpy).not.toHaveBeenCalled()
  })
})
