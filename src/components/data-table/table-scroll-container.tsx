'use client'

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { cx } from '@/utils/cx'

export const headerBand = 'h-[44px] border-b border-secondary bg-secondary'

interface TableScrollContainerProps {
  children: ReactNode
  scrollRef: RefObject<HTMLDivElement | null>
  fillHeight: boolean
  style: CSSProperties
}

/** Keeps overflow cues fixed to the viewport, not to the scrolling columns. */
export function TableScrollContainer({ children, scrollRef, fillHeight, style }: TableScrollContainerProps) {
  const [edges, setEdges] = useState({ left: false, right: false, height: 0, leftInset: 0, rightInset: 0 })

  const hoveredRow = useRef<HTMLElement | null>(null)
  const rowBackdrop = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const viewport = scrollRef.current
    if (!viewport) return

    // Only mirror the vertical bounds. The backdrop stays put horizontally
    // even when the browser moves the entire scroll layer during a bounce.
    const positionBackdrop = () => {
      const row = hoveredRow.current
      const backdrop = rowBackdrop.current!
      if (!row || !viewport.contains(row)) {
        hoveredRow.current = null
        backdrop.hidden = true
        return
      }
      const bounds = row.getBoundingClientRect()
      backdrop.style.top = `${bounds.top - viewport.getBoundingClientRect().top}px`
      backdrop.style.height = `${bounds.height}px`
      backdrop.hidden = false
    }

    const trackHover = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      const target = event.type === 'pointerout' ? event.relatedTarget : event.target
      const row = target instanceof Element ? target.closest<HTMLElement>('[data-expansion-row]') : null
      if (row === hoveredRow.current) return
      hoveredRow.current = row?.closest('[data-untitled-ds="TableScrollViewport"]') === viewport ? row : null
      positionBackdrop()
    }

    const measure = () => {
      if (hoveredRow.current) positionBackdrop()
      const maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth)
      // In RTL, scrollLeft starts at zero on the right and becomes negative.
      // Clamp elastic overscroll and tolerate subpixel rounding at either end.
      const position = getComputedStyle(viewport).direction === 'rtl'
        ? maxScroll + viewport.scrollLeft
        : viewport.scrollLeft
      const offset = Math.max(0, Math.min(maxScroll, position))
      const visible = viewport.clientWidth > 0 && viewport.clientHeight > 0
      const next = {
        left: visible && offset > 1,
        right: visible && maxScroll - offset > 1,
        height: viewport.clientHeight,
        leftInset: viewport.clientLeft,
        rightInset: Math.max(0, viewport.offsetWidth - viewport.clientWidth - viewport.clientLeft),
      }
      setEdges(previous => (
        previous.left === next.left && previous.right === next.right &&
        previous.height === next.height && previous.leftInset === next.leftInset &&
        previous.rightInset === next.rightInset
      ) ? previous : next)
    }

    measure()
    viewport.addEventListener('pointerover', trackHover)
    viewport.addEventListener('pointerout', trackHover)
    viewport.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
    observer?.observe(viewport)
    // The header's grid can resize without changing the viewport (e.g. fonts).
    const header = viewport.firstElementChild?.firstElementChild
    if (header) observer?.observe(header)

    return () => {
      viewport.removeEventListener('pointerover', trackHover)
      viewport.removeEventListener('pointerout', trackHover)
      viewport.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
      observer?.disconnect()
    }
    // Remeasure when columns, visibility, sizing, or contents change, even if
    // the viewport itself stays the same size.
  }, [children, scrollRef])

  return (
    <div className={cx('relative min-w-0', fillHeight && 'flex min-h-0 flex-1 flex-col')}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 overflow-hidden"
        style={{ left: edges.leftInset, right: edges.rightInset, height: edges.height }}
      >
        <div
          ref={rowBackdrop}
          hidden
          data-untitled-ds="TableRowBackdrop"
          className="absolute inset-x-0 border-b border-secondary bg-secondary"
        />
      </div>
      {/* Elastic scrolling can move the entire header beyond either edge.
          Keep its surface and divider behind the viewport, outside the scroll layer. */}
      <div
        aria-hidden="true"
        data-untitled-ds="TableHeaderBackdrop"
        className={cx('pointer-events-none absolute top-0', headerBand)}
        style={{ left: edges.leftInset, right: edges.rightInset }}
      />
      <div
        ref={scrollRef}
        data-untitled-ds="TableScrollViewport"
        className={cx('relative overflow-auto', fillHeight && 'min-h-0 flex-1')}
        style={style}
      >
        {children}
      </div>
      {(['left', 'right'] as const).map(side => edges[side] && (
        <div
          key={side}
          aria-hidden="true"
          data-scroll-shadow={side}
          className="pointer-events-none absolute top-0 z-20 w-8"
          style={{
            height: edges.height,
            [side]: side === 'left' ? edges.leftInset : edges.rightInset,
            // Shadow tokens are intentionally transparent in dark mode. Use
            // black here so the overflow affordance remains visible in both.
            // A wider, eased fade avoids a visible line where the shadow ends.
            background: `linear-gradient(to ${side === 'left' ? 'right' : 'left'},
              color-mix(in srgb, var(--color-base-black) 24%, transparent) 0%,
              color-mix(in srgb, var(--color-base-black) 13%, transparent) 24%,
              color-mix(in srgb, var(--color-base-black) 5.5%, transparent) 48%,
              color-mix(in srgb, var(--color-base-black) 1.5%, transparent) 72%,
              transparent 100%)`,
          }}
        />
      ))}
    </div>
  )
}
