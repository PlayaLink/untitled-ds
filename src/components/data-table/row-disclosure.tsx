'use client'

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from '@/components/icon'

const openMs = 150
const closeMs = 120
const easing = 'cubic-bezier(0.2, 0, 0.38, 0.9)'

// Paint the divider inside the summary, behind the rail. Neither changes column widths.
export function disclosureSummary(expanded: boolean, layout?: 'native') {
  // Collapsed-border tables paint on cells rather than on the row box.
  if (layout === 'native') {
    return expanded
      ? 'bg-secondary [&>*]:shadow-[inset_0_-1px_var(--color-border-secondary)] [&>:first-child]:shadow-[inset_3px_0_var(--color-border-brand),inset_0_-1px_var(--color-border-secondary)]'
      : 'hover:bg-secondary [&>*]:shadow-[inset_0_-1px_var(--color-border-secondary)]'
  }
  return expanded
    ? 'bg-secondary shadow-[inset_3px_0_var(--color-border-brand),inset_0_-1px_var(--color-border-secondary)]'
    : 'hover:bg-secondary shadow-[inset_0_-1px_var(--color-border-secondary)]'
}

export function DisclosureChevron({ expanded }: { expanded: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`mx-auto inline-flex motion-safe:transition-transform motion-safe:ease-[cubic-bezier(0.2,0,0.38,0.9)] ${
        expanded
          ? 'rotate-90 text-fg-brand-primary motion-safe:duration-150'
          : 'text-secondary motion-safe:duration-[120ms]'
      }`}
    >
      <Icon name="chevron-right" size="md" />
    </span>
  )
}

let stopAnchoring: (() => void) | undefined

/** Run before the state change, including when a different row above will close. */
export function anchorDisclosure(summary: HTMLElement) {
  stopAnchoring?.()
  const top = summary.getBoundingClientRect().top
  let scroller = summary.parentElement
  while (
    scroller &&
    !(
      scroller.scrollHeight > scroller.clientHeight &&
      /auto|scroll/.test(getComputedStyle(scroller).overflowY)
    )
  ) {
    scroller = scroller.parentElement
  }
  const target = scroller ?? document.scrollingElement
  if (!target) return

  // Correct only displacement not already handled by native scroll anchoring.
  // A new click or deliberate scrolling takes priority over the animation.
  const controller = new AbortController()
  let frame: number
  const stop = () => {
    cancelAnimationFrame(frame)
    controller.abort()
    stopAnchoring = undefined
  }
  stopAnchoring = stop
  for (const event of ['wheel', 'touchmove', 'pointerdown', 'keydown']) {
    window.addEventListener(event, stop, { signal: controller.signal, passive: true })
  }
  const start = performance.now()
  function adjust(now: number) {
    if (!summary.isConnected) return stop()
    const delta = summary.getBoundingClientRect().top - top
    if (Math.abs(delta) > 0.5) target?.scrollBy({ top: delta, behavior: 'instant' })
    if (now - start < openMs + 32) frame = requestAnimationFrame(adjust)
    else stop()
  }
  frame = requestAnimationFrame(adjust)
}

type PanelProps = {
  expanded: boolean
  children: ReactNode
  id?: string
} & ({ layout: 'table' | 'native'; columnCount: number } | { layout: 'grid' })

/** Keep the outgoing panel inert until its exit finishes. Grid tracks allow natural
 * content height, including timelines and nested tables that load asynchronously. */
export function DisclosurePanel(props: PanelProps) {
  const { expanded, children, id } = props
  const panel = useRef<HTMLDivElement>(null)
  const lastContent = useRef<ReactNode>(null)
  const interrupted = useRef<number | null>(null)
  const [present, setPresent] = useState(expanded)

  useLayoutEffect(() => {
    if (expanded) lastContent.current = children
    else if (!present) lastContent.current = null
  }, [expanded, children, present])

  useLayoutEffect(() => {
    const node = panel.current
    if (!node) {
      lastContent.current = null
      return
    }
    if (expanded) setPresent(true)
    node.inert = !expanded
    if (!node.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      if (!expanded) setPresent(false)
      return
    }
    // Reverse from the visible fraction if the user clicks again mid-transition.
    const from = interrupted.current ?? (expanded ? 0 : 1)
    const to = expanded ? 1 : 0
    interrupted.current = null
    const animation = node.animate(
      { gridTemplateRows: [`${from}fr`, `${to}fr`] },
      { duration: Math.abs(to - from) * (expanded ? openMs : closeMs), easing },
    )
    animation.onfinish = () => {
      if (!expanded) setPresent(false)
    }
    return () => {
      const progress = animation.effect?.getComputedTiming().progress
      if (progress != null && animation.playState === 'running') {
        interrupted.current = from + (to - from) * progress
      }
      animation.onfinish = null
      animation.cancel()
    }
  }, [expanded])

  if (!expanded && !present) return null
  const body = (
    <div
      ref={panel}
      aria-hidden={!expanded}
      className={`grid min-w-0 bg-secondary ${expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
    >
      <div className="min-h-0 overflow-hidden">
        <div
          id={id}
          className="border-primary border-b-2 pl-4 shadow-[inset_3px_0_var(--color-border-brand)]"
        >
          {expanded ? children : lastContent.current}
        </div>
      </div>
    </div>
  )
  if (props.layout === 'native') {
    return (
      <tr aria-hidden={!expanded}>
        <td colSpan={props.columnCount} className="p-0">
          {body}
        </td>
      </tr>
    )
  }
  if (props.layout === 'table') {
    return (
      <div role="row" aria-hidden={!expanded}>
        <div role="cell" aria-colspan={props.columnCount}>
          {body}
        </div>
      </div>
    )
  }
  return <div className="col-span-full min-w-0">{body}</div>
}
