import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { createGlobe } from '../createGlobe'
import type { GlobeConfig } from '../config/GlobeConfig'
import type { Globe, GlobeOptions, GlobeSpot, ScreenPoint } from '../types'

export interface OrbisGlobeProps<T> extends GlobeOptions<T> {
  /**
   * Draw a card for the hovered spot. It opens beside the spot, above every
   * other layer, and stays open while the pointer is on it.
   */
  renderCard?: (spot: GlobeSpot<T>) => ReactNode
  /** Card width in px, used to keep it on screen. Default 256. */
  cardWidth?: number
  className?: string
  /** The globe, once it exists, for `step()` and friends. */
  onReady?: (globe: Globe<T>) => void
}

/**
 * The globe as a React component. It fills its parent, so give the parent a
 * size. Change any prop and the globe updates in place; nothing remounts.
 */
export function OrbisGlobe<T>({ renderCard, cardWidth = 256, className, onReady, onSpotHover, onSpotClick, spots, ...settings }: OrbisGlobeProps<T>) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const globeRef = useRef<Globe<T> | null>(null)
  const handlers = useRef({ onSpotHover, onSpotClick, onReady })
  handlers.current = { onSpotHover, onSpotClick, onReady }
  const initial = useRef({ ...settings, spots })
  const [hovered, setHovered] = useState<{ spot: GlobeSpot<T>; at: ScreenPoint } | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const globe = createGlobe<T>(canvas, {
      ...initial.current,
      onSpotHover: (spot, at) => {
        setHovered(spot && at ? { spot, at } : null)
        handlers.current.onSpotHover?.(spot, at)
      },
      onSpotClick: (spot) => handlers.current.onSpotClick?.(spot),
    })
    globeRef.current = globe
    handlers.current.onReady?.(globe)
    return () => {
      globe.destroy()
      globeRef.current = null
    }
  }, [])

  // Settings: compared by value, so an inline object doesn't rebuild every render.
  const settingsKey = JSON.stringify(settings)
  useEffect(() => {
    globeRef.current?.set(JSON.parse(settingsKey) as Partial<GlobeConfig>)
  }, [settingsKey])

  // Spots: compared by identity; memoise the array to keep the lit spots steady.
  const firstSpots = useRef(true)
  useEffect(() => {
    if (firstSpots.current) {
      firstSpots.current = false
      return
    }
    globeRef.current?.set({ spots: spots ?? [] })
  }, [spots])

  return (
    <div className={className} style={{ position: 'relative', width: '100%', height: '100%' }}>
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
      {hovered && renderCard && (
        <SpotCard
          at={hovered.at}
          width={cardWidth}
          onEnter={() => globeRef.current?.holdHover(true)}
          onLeave={() => globeRef.current?.holdHover(false)}
        >
          {renderCard(hovered.spot)}
        </SpotCard>
      )}
    </div>
  )
}

const GAP = 14

/**
 * Portalled to <body> and fixed, so no parent clips it. Opens above the spot,
 * or below it when the spot is in the top half of the screen.
 */
function SpotCard({
  at,
  width,
  onEnter,
  onLeave,
  children,
}: {
  at: ScreenPoint
  width: number
  onEnter: () => void
  onLeave: () => void
  children: ReactNode
}) {
  const left = Math.min(Math.max(at.x - width / 2, 12), window.innerWidth - width - 12)
  const below = at.y < window.innerHeight / 2
  return createPortal(
    <div
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      style={{
        position: 'fixed',
        zIndex: 10001,
        left,
        width,
        // Padding, not margin: crossing the gap from spot to card never leaves the card.
        ...(below ? { top: at.y, paddingTop: GAP } : { bottom: window.innerHeight - at.y, paddingBottom: GAP }),
      }}
    >
      {children}
    </div>,
    document.body,
  )
}
