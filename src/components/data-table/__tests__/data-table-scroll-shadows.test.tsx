import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createColumn } from '../column-helpers'
import { DataTable } from '../data-table'

vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: () => ({
    getVirtualItems: () => [],
    getTotalSize: () => 0,
    measureElement: () => {},
  }),
}))

const columns = [
  createColumn<{ name: string }>({ id: 'name', header: 'Name', accessor: 'name', width: 400 }),
  createColumn<{ name: string }>({ id: 'details', header: 'Details', accessor: 'name', width: 400 }),
]
const data = [{ name: 'Chair' }]
let width = 400
let contentWidth = 800
let height = 240
let left = 0
let resize: () => void
const disconnect = vi.fn()

beforeEach(() => {
  width = 400
  contentWidth = 800
  height = 240
  left = 0
  disconnect.mockClear()
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { resize = callback }
    observe() {}
    unobserve() {}
    disconnect = disconnect
  })
  for (const [property, value] of [
    ['clientWidth', (): number => width],
    ['scrollWidth', (): number => contentWidth],
    ['clientHeight', (): number => height],
    ['offsetWidth', (): number => width + 12],
    ['clientLeft', (): number => 0],
    ['scrollLeft', (): number => left],
  ] as const) {
    vi.spyOn(HTMLElement.prototype, property, 'get').mockImplementation(value)
  }
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function shadow(side: 'left' | 'right') {
  return document.querySelector<HTMLElement>(`[data-scroll-shadow="${side}"]`)
}

function viewport() {
  return document.querySelector<HTMLElement>('[data-untitled-ds="TableScrollViewport"]')!
}

describe('DataTable horizontal scroll shadows', () => {
  it.each(['virtualized', 'reorderable', 'expandable'])('applies shadows by default to %s tables', mode => {
    render(<DataTable columns={columns} data={data} getRowId={row => row.name}
      {...(mode === 'reorderable' ? { enableRowReorder: true as const }
        : mode === 'expandable' ? { rowExpansion: {
          expandedRowId: null, onExpandedRowChange: vi.fn(),
          getLabel: () => 'Show details', renderDetails: () => 'Details',
        } } : {})} />)
    expect(shadow('right')).not.toBeNull()
    expect(shadow('left')).toBeNull()
  })

  it.each([false, true])('keeps the header surface outside elastic scrolling (reorder: %s)', enableColumnReorder => {
    render(<DataTable columns={columns} data={data} enableColumnReorder={enableColumnReorder} />)
    const backdrop = document.querySelector<HTMLElement>('[data-untitled-ds="TableHeaderBackdrop"]')!
    expect(backdrop.nextElementSibling).toBe(viewport())
    expect(backdrop.getAttribute('aria-hidden')).toBe('true')
    expect(backdrop.classList.contains('pointer-events-none')).toBe(true)
    const header = viewport().firstElementChild!.firstElementChild!
    for (const token of ['bg-secondary', 'border-b', 'border-secondary', 'h-[44px]']) {
      expect(header.classList.contains(token)).toBe(true)
      expect(backdrop.classList.contains(token)).toBe(true)
    }
    for (left of [-24, 424]) {
      fireEvent.scroll(viewport())
      expect(backdrop.style.left).toBe('0px')
      expect(backdrop.style.right).toBe('12px')
    }
  })

  it('extends the hovered summary across both bounce edges and follows vertical scrolling', () => {
    render(<DataTable columns={columns} data={data} getRowId={row => row.name} rowExpansion={{
      expandedRowId: null, onExpandedRowChange: vi.fn(),
      getLabel: () => 'Show details', renderDetails: () => 'Details',
    }} />)
    const row = viewport().querySelector<HTMLElement>('[data-expansion-row]')!
    const backdrop = document.querySelector<HTMLElement>('[data-untitled-ds="TableRowBackdrop"]')!
    const band = backdrop.parentElement!
    expect(band.parentElement).toBe(viewport().parentElement)
    expect(backdrop.hidden).toBe(true)
    let top = 120
    vi.spyOn(viewport(), 'getBoundingClientRect').mockReturnValue({ top: 20 } as DOMRect)
    vi.spyOn(row, 'getBoundingClientRect').mockImplementation(() => ({ top, height: 64 } as DOMRect))
    fireEvent.pointerOver(row.firstElementChild!)
    expect(backdrop.hidden).toBe(false)
    expect(backdrop.style.height).toBe('64px')
    for (left of [-24, 424]) {
      top -= 10
      fireEvent.scroll(viewport())
      expect(backdrop.style.top).toBe(`${top - 20}px`)
      expect(band.style.left).toBe('0px')
      expect(band.style.right).toBe('12px')
    }
    fireEvent.pointerOut(row)
    expect(backdrop.hidden).toBe(true)
  })

  it('shows only edges with more content and leaves scrolling and controls interactive', () => {
    render(<DataTable columns={columns} data={data} enableColumnVisibility />)
    expect(shadow('left')).toBeNull()
    expect(shadow('right')).not.toBeNull()
    expect(shadow('right')?.getAttribute('aria-hidden')).toBe('true')
    expect(shadow('right')?.classList.contains('pointer-events-none')).toBe(true)
    // Keep the cue above the header and clear of native scrollbars.
    expect(shadow('right')?.style.height).toBe('240px')
    expect(shadow('right')?.style.right).toBe('12px')
    expect(shadow('right')?.classList.contains('z-20')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Manage columns' }))
    expect(screen.getByRole('dialog', { name: 'Column Visibility + Order' })).toBeTruthy()

    left = 200
    fireEvent.scroll(viewport())
    expect(shadow('left')).not.toBeNull()
    expect(shadow('right')).not.toBeNull()

    left = 400
    fireEvent.scroll(viewport())
    expect(shadow('left')).not.toBeNull()
    expect(shadow('right')).toBeNull()

    left = 0
    fireEvent.scroll(viewport())
    expect(shadow('left')).toBeNull()
    expect(shadow('right')).not.toBeNull()
  })

  it('does not show cues when all columns fit or the viewport is hidden', () => {
    contentWidth = width
    render(<DataTable columns={columns} data={data} />)
    expect(shadow('left')).toBeNull()
    expect(shadow('right')).toBeNull()
    width = 0
    act(() => resize())
    expect(shadow('left')).toBeNull()
    expect(shadow('right')).toBeNull()
  })

  it('remeasures after viewport resize and columns change without requiring a scroll', () => {
    const view = render(<DataTable columns={columns} data={data} />)
    width = 900
    act(() => resize())
    expect(shadow('right')).toBeNull()
    width = 400
    act(() => resize())
    expect(shadow('right')).not.toBeNull()

    contentWidth = 400
    view.rerender(<DataTable columns={columns} data={data} columnVisibility={{ details: false }} />)
    expect(shadow('right')).toBeNull()
    contentWidth = 800
    view.rerender(<DataTable columns={columns} data={data} columnSizing={{ name: 600 }} />)
    expect(shadow('right')).not.toBeNull()
  })

  it('handles fractional positions and elastic overscroll without false edge cues', () => {
    render(<DataTable columns={columns} data={data} />)
    left = -40
    fireEvent.scroll(viewport())
    expect(shadow('left')).toBeNull()
    expect(shadow('right')).not.toBeNull()
    left = 399.5
    fireEvent.scroll(viewport())
    expect(shadow('right')).toBeNull()
    left = 440
    fireEvent.scroll(viewport())
    expect(shadow('right')).toBeNull()
  })

  it('uses physical left and right edges in RTL tables', () => {
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({ direction: 'rtl' } as CSSStyleDeclaration)
    render(<DataTable columns={columns} data={data} />)
    expect(shadow('left')).not.toBeNull()
    expect(shadow('right')).toBeNull()
    left = -200
    fireEvent.scroll(viewport())
    expect(shadow('left')).not.toBeNull()
    expect(shadow('right')).not.toBeNull()
    left = -400
    fireEvent.scroll(viewport())
    expect(shadow('left')).toBeNull()
    expect(shadow('right')).not.toBeNull()
  })

  it('attaches after loading and disconnects observers when empty or unmounted', () => {
    const view = render(<DataTable columns={columns} data={[]} isLoading />)
    expect(viewport()).toBeNull()
    view.rerender(<DataTable columns={columns} data={data} />)
    expect(shadow('right')).not.toBeNull()
    view.rerender(<DataTable columns={columns} data={[]} emptyState="No products" />)
    expect(shadow('right')).toBeNull()
    expect(disconnect).toHaveBeenCalled()
    view.unmount()
  })

  it.each([360, '100%'])('preserves the viewport height contract for %s maxHeight', (maxHeight) => {
    render(<DataTable columns={columns} data={data} maxHeight={maxHeight} pagination={{ currentPage: 1, totalPages: 2, onPageChange: vi.fn() }} />)
    expect(viewport().style.maxHeight).toBe(typeof maxHeight === 'number' ? '360px' : '')
    expect(shadow('right')?.parentElement?.contains(screen.getByRole('button', { name: /next/i }))).toBe(false)
  })
})
