import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import type { DotPlacement } from '../config/GlobeConfig'
import { DOT_RADIUS, dotsInRing, latLonToVector, ringLatitudes } from '../geo/coordinates'
import { isLand } from '../geo/isLand'
import type { Random } from '../util/createRandom'

export interface DotShape {
  sides: number
  /** Degrees. */
  rotation: number
  size: number
}

const UP = new Vector3(0, 1, 0)
const RIGHT = new Vector3(1, 0, 0)

/**
 * Appends one flat polygon lying on the sphere at `center`, as a triangle fan.
 * Every dot is turned the same way, so a lit spot matches the dot it covers.
 */
function appendDot(center: Vector3, shape: DotShape, positions: number[], indices: number[]): void {
  const normal = center.clone().normalize()
  const u = new Vector3().crossVectors(Math.abs(normal.y) > 0.99 ? RIGHT : UP, normal).normalize()
  const v = new Vector3().crossVectors(normal, u)
  const turn = (shape.rotation * Math.PI) / 180
  const first = positions.length / 3
  positions.push(center.x, center.y, center.z)
  for (let side = 0; side < shape.sides; side++) {
    const angle = turn + (side / shape.sides) * Math.PI * 2
    const a = Math.cos(angle) * shape.size
    const b = Math.sin(angle) * shape.size
    positions.push(center.x + u.x * a + v.x * b, center.y + u.y * a + v.y * b, center.z + u.z * a + v.z * b)
    indices.push(first, first + 1 + side, first + 1 + ((side + 1) % shape.sides))
  }
}

/** One dot, as its own geometry. */
export function dotGeometry(center: Vector3, shape: DotShape): BufferGeometry {
  const positions: number[] = []
  const indices: number[] = []
  appendDot(center, shape, positions, indices)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  return geometry
}

const PLACES: Record<DotPlacement, (land: boolean) => boolean> = {
  land: (land) => land,
  ocean: (land) => !land,
  everywhere: () => true,
  none: () => false,
}

/**
 * Every dot in one geometry, so the whole field is a single draw call. Each
 * dot carries a random twinkle phase and press depth for the shader.
 */
export function dotFieldGeometry(placement: DotPlacement, shape: DotShape, density: number, random: Random): BufferGeometry {
  const keep = PLACES[placement]
  const positions: number[] = []
  const indices: number[] = []
  const phases: number[] = []
  const depths: number[] = []
  const center = new Vector3()

  if (placement !== 'none') {
    for (const lat of ringLatitudes(density)) {
      const count = dotsInRing(lat, density)
      for (let i = 0; i < count; i++) {
        const lon = -180 + (i * 360) / count
        if (!keep(isLand(lat, lon))) continue
        appendDot(latLonToVector(lat, lon, DOT_RADIUS, center), shape, positions, indices)
        const phase = random() * Math.PI * 2
        const depth = 0.7 + random() * 0.6
        for (let k = 0; k <= shape.sides; k++) {
          phases.push(phase)
          depths.push(depth)
        }
      }
    }
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('a_phase', new Float32BufferAttribute(phases, 1))
  geometry.setAttribute('a_depth', new Float32BufferAttribute(depths, 1))
  geometry.setIndex(indices)
  return geometry
}
