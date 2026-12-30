import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { ScreenPoint } from '../types'

/** Space between the spot and the card, in px. */
const GAP_PX = 14
/** Closest the card comes to the left or right edge of the viewport, in px. */
const EDGE_PX = 12
/** Above most page chrome, so no header or modal backdrop hides it. */
const Z_INDEX = 10001

export interface SpotCardProps {
  /** The spot's position in the viewport, in CSS px. */
  at: ScreenPoint
  /** Card width in px, needed to keep it on screen. */
  width: number
  /** The pointer or focus moved into the card. */
  onEnter: () => void
  /** The pointer or focus left the card. */
  onLeave: () => void
  /** Escape was pressed: the card should close. */
  onDismiss: () => void
  children: ReactNode
}

/**
 * The hover card. Portalled to `<body>` and fixed, so no parent clips it.
 * Opens above the spot, or below it when the spot is in the top half of the
 * viewport, and is clamped inside the viewport's width.
 *
 * It carries no ARIA role because its content is yours: give that content the
 * role it needs (a link, a list, a heading).
 */
export function SpotCard({ at, width, onEnter, onLeave, onDismiss, children }: SpotCardProps): ReactNode {
  // Hover content must be dismissible without moving the pointer (WCAG 1.4.13).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onDismiss])

  // clientWidth leaves out the scrollbar, which innerWidth counts.
  const viewportWidth = document.documentElement.clientWidth
  const viewportHeight = window.innerHeight
  const left = Math.max(EDGE_PX, Math.min(at.x - width / 2, viewportWidth - width - EDGE_PX))
  const below = at.y < viewportHeight / 2

  return createPortal(
    <div
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onFocus={onEnter}
      onBlur={onLeave}
      style={{
        position: 'fixed',
        zIndex: Z_INDEX,
        left,
        width,
        // Padding, not margin: crossing the gap from spot to card never leaves the card.
        ...(below ? { top: at.y, paddingTop: GAP_PX } : { bottom: viewportHeight - at.y, paddingBottom: GAP_PX }),
      }}
    >
      {children}
    </div>,
    document.body,
  )
}
