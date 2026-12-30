import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type ForwardedRef,
  type ReactNode,
  type RefAttributes,
} from 'react'
import { createGlobe } from '../createGlobe'
import type { Globe, GlobeOptions, GlobeSettings, GlobeSpot, ScreenPoint } from '../types'
import { diffSettings } from './diffSettings'
import { SpotCard } from './SpotCard'

export interface OrbisGlobeProps<T> extends GlobeOptions<T> {
  /**
   * Draw a card for the hovered spot. It opens beside the spot, above every
   * other layer, and stays open while the pointer is on it. Escape closes it.
   */
  renderCard?: (spot: GlobeSpot<T>) => ReactNode
  /** Card width in px, used to keep it on screen. Default 256. */
  cardWidth?: number
  /** What screen readers call the globe. The default explains the arrow keys. */
  label?: string
  className?: string
  /** Merged over the default `width: 100%; height: 100%`. */
  style?: CSSProperties
}

/** The component's type: generic over the spots' `data`, with a `ref` to the `Globe`. */
export type OrbisGlobeComponent = <T = unknown>(props: OrbisGlobeProps<T> & RefAttributes<Globe<T>>) => ReactNode

interface Hover<T> {
  spot: GlobeSpot<T>
  at: ScreenPoint
}

const FILL: CSSProperties = { width: '100%', height: '100%' }
// Styled before the globe exists too, so server-rendered HTML does not shift.
const CANVAS_STYLE: CSSProperties = { display: 'block', width: '100%', height: '100%' }

function OrbisGlobeRender<T>(props: OrbisGlobeProps<T>, ref: ForwardedRef<Globe<T>>): ReactNode {
  const { renderCard, cardWidth = 256, label, className, style, onSpotHover, onSpotClick, ...settings } = props
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [globe, setGlobe] = useState<Globe<T> | null>(null)
  const [hover, setHover] = useState<Hover<T> | null>(null)
  // Read by effects and events, so a new inline callback never rebuilds the globe.
  const latest = useRef({ settings, onSpotHover, onSpotClick })
  // What the globe holds, so each render sends only what differs.
  const applied = useRef<GlobeSettings<T>>({})

  useEffect(() => {
    latest.current = { settings, onSpotHover, onSpotClick }
  })

  // The globe only joins the tab order when something listens, so it is rebuilt
  // if that changes. StrictMode mounts twice; the first globe is destroyed cleanly.
  const listensToHover = !!(onSpotHover || renderCard)
  const listensToClick = !!onSpotClick
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    applied.current = latest.current.settings
    const created = createGlobe<T>(canvas, {
      ...applied.current,
      onSpotHover: listensToHover
        ? (spot, at) => {
            setHover(spot && at ? { spot, at } : null)
            latest.current.onSpotHover?.(spot, at)
          }
        : undefined,
      onSpotClick: listensToClick ? (spot) => latest.current.onSpotClick?.(spot) : undefined,
    })
    setGlobe(created)
    return () => {
      created.destroy()
      setGlobe(null)
      setHover(null)
    }
  }, [listensToHover, listensToClick])

  // Every render: changed props reach the globe in place, nothing remounts.
  useEffect(() => {
    if (!globe) return
    const patch = diffSettings(applied.current, settings)
    applied.current = settings
    if (patch) globe.set(patch)
  })

  useImperativeHandle<Globe<T> | null, Globe<T> | null>(ref, () => globe, [globe])

  const holdCard = useCallback(() => globe?.holdHover(true), [globe])
  const releaseCard = useCallback(() => globe?.holdHover(false), [globe])
  const dismissCard = useCallback(() => {
    setHover(null)
    globe?.holdHover(false)
  }, [globe])

  return (
    <div className={className} style={style ? { ...FILL, ...style } : FILL}>
      <canvas ref={canvasRef} style={CANVAS_STYLE} aria-label={label} />
      {hover && renderCard && (
        <SpotCard at={hover.at} width={cardWidth} onEnter={holdCard} onLeave={releaseCard} onDismiss={dismissCard}>
          {renderCard(hover.spot)}
        </SpotCard>
      )}
    </div>
  )
}

/**
 * The globe as a React component. It fills its parent, so give the parent a
 * size. Change any prop and the globe updates in place; nothing remounts.
 * Pass a `ref` to get the `Globe` itself, for `step()` and friends.
 *
 * Spots are compared by identity: memoise the array so the lit spots stay put.
 */
export const OrbisGlobe: OrbisGlobeComponent = forwardRef(OrbisGlobeRender) as OrbisGlobeComponent
