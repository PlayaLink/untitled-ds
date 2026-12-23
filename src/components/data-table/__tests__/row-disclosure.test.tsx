import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { anchorDisclosure, DisclosurePanel } from '../row-disclosure'

const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'animate')

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  if (original) Object.defineProperty(HTMLElement.prototype, 'animate', original)
  else Reflect.deleteProperty(HTMLElement.prototype, 'animate')
})

function mockMotion(reduced = false) {
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
  const animate = vi.fn(() => ({
    playState: 'running',
    effect: { getComputedTiming: () => ({ progress: 0.5 }) },
    cancel: vi.fn(),
    onfinish: null as (() => void) | null,
  }))
  Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate })
  return animate
}

function details(expanded: boolean) {
  return (
    <DisclosurePanel expanded={expanded} layout="grid">
      {expanded && <button>Remove</button>}
    </DisclosurePanel>
  )
}

it('reverses an interrupted expansion without leaving exiting controls accessible', () => {
  const animate = mockMotion()
  const { rerender } = render(details(false))
  rerender(details(true))
  expect(animate).toHaveBeenCalledWith(
    { gridTemplateRows: ['0fr', '1fr'] },
    expect.objectContaining({ duration: 150 }),
  )
  const button = screen.getByRole('button')
  rerender(details(false))
  expect(animate).toHaveBeenLastCalledWith(
    { gridTemplateRows: ['0.5fr', '0fr'] },
    expect.objectContaining({ duration: 60 }),
  )
  expect(button.isConnected).toBe(true)
  expect(screen.queryByRole('button')).toBeNull()
  expect(button.closest<HTMLElement>('[aria-hidden=true]')?.inert).toBe(true)
  act(() => animate.mock.results[1].value.onfinish())
  expect(button.isConnected).toBe(false)
})

it('skips both transitions for reduced motion', () => {
  const animate = mockMotion(true)
  const { rerender } = render(details(true))
  const button = screen.getByRole('button')
  rerender(details(false))
  expect(animate).not.toHaveBeenCalled()
  expect(button.isConnected).toBe(false)
})

it('compensates for a closing row above within the scrolling table and yields to user scrolling', () => {
  const { container } = render(
    <div style={{ overflowY: 'auto' }}>
      <button>Summary</button>
    </div>,
  )
  const scroller = container.firstElementChild!
  Object.defineProperty(scroller, 'scrollHeight', { value: 500 })
  scroller.scrollBy = vi.fn()
  const summary = screen.getByRole('button')
  let top = 250
  vi.spyOn(summary, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, top, 200, 60))
  const frames = vi.fn((_callback: FrameRequestCallback) => 42)
  vi.stubGlobal('requestAnimationFrame', frames)
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  anchorDisclosure(summary)
  top = 210
  frames.mock.calls[0][0](performance.now())
  expect(scroller.scrollBy).toHaveBeenCalledWith({ top: -40, behavior: 'instant' })
  fireEvent.wheel(scroller)
  expect(cancelAnimationFrame).toHaveBeenCalledWith(42)
})
