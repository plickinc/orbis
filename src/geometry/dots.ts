import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Sphere, Vector3 } from 'three'
import type { DotPlacement } from '../config/GlobeConfig'
import { DOT_RADIUS, dotsInRing, latLonToVector, ringLatitudes } from '../geo/coordinates'
import { isLand } from '../geo/isLand'
import type { Random } from '../util/createRandom'

/** The polygon every dot is drawn as. */
export interface DotShape {
  readonly sides: number
  /** Degrees. */
  readonly rotation: number
  /** Radius, in globe units. */
  readonly size: number
}

/** A slider can hand over 5.5 or 2; typed arrays need a whole count, and a polygon needs 3. */
function sideCount(shape: DotShape): number {
  return Math.max(3, Math.round(shape.sides))
}

const UP = new Vector3(0, 1, 0)
const RIGHT = new Vector3(1, 0, 0)

/**
 * The polygon's corners in its own plane, as x, y, 0 triples. The vertex
 * shader and `dotGeometry` both lay them on the sphere with the same frame,
 * so a lit spot matches the dot it covers.
 */
function corners(shape: DotShape): Float32Array {
  const sides = sideCount(shape)
  const turn = (shape.rotation * Math.PI) / 180
  const out = new Float32Array(sides * 3)
  for (let side = 0; side < sides; side++) {
    const angle = turn + (side / sides) * Math.PI * 2
    out[side * 3] = Math.cos(angle) * shape.size
    out[side * 3 + 1] = Math.sin(angle) * shape.size
  }
  return out
}

/** A fan from the first corner: no centre vertex, so two fewer triangles per dot and the same pixels. */
function fan(shape: DotShape): Uint16Array {
  const sides = sideCount(shape)
  const out = new Uint16Array((sides - 2) * 3)
  for (let i = 1; i < sides - 1; i++) {
    out[(i - 1) * 3 + 1] = i
    out[(i - 1) * 3 + 2] = i + 1
  }
  return out
}

/** One dot, as its own geometry, laid on the sphere at `center`. */
export function dotGeometry(center: Vector3, shape: DotShape): BufferGeometry {
  const normal = center.clone().normalize()
  const u = new Vector3().crossVectors(Math.abs(normal.y) > 0.99 ? RIGHT : UP, normal).normalize()
  const v = new Vector3().crossVectors(normal, u)
  const positions = corners(shape)
  for (let i = 0; i < positions.length; i += 3) {
    const a = positions[i]
    const b = positions[i + 1]
    positions[i] = center.x + u.x * a + v.x * b
    positions[i + 1] = center.y + u.y * a + v.y * b
    positions[i + 2] = center.z + u.z * a + v.z * b
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setIndex(new BufferAttribute(fan(shape), 1))
  return geometry
}

/** Per-dot attributes, read by the dot vertex shader. */
const INSTANCE_ATTRIBUTES = ['a_center', 'a_phase', 'a_depth'] as const

const PLACES: Record<DotPlacement, (land: boolean) => boolean> = {
  land: (land) => land,
  ocean: (land) => !land,
  everywhere: () => true,
  none: () => false,
}

/**
 * Every dot in one instanced geometry, so the whole field is a single draw
 * call. The polygon is stored once; each dot adds only its centre, a random
 * twinkle phase and a press depth (20 bytes), and the vertex shader places it.
 */
export function dotFieldGeometry(placement: DotPlacement, shape: DotShape, density: number, random: Random): InstancedBufferGeometry {
  const keep = PLACES[placement]
  const rings = placement === 'none' ? [] : ringLatitudes(density)
  let capacity = 0
  for (const lat of rings) capacity += dotsInRing(lat, density)

  const centers = new Float32Array(capacity * 3)
  const phases = new Float32Array(capacity)
  const depths = new Float32Array(capacity)
  const center = new Vector3()
  let count = 0
  for (const lat of rings) {
    const ring = dotsInRing(lat, density)
    for (let i = 0; i < ring; i++) {
      const lon = -180 + (i * 360) / ring
      if (!keep(isLand(lat, lon))) continue
      latLonToVector(lat, lon, DOT_RADIUS, center).toArray(centers, count * 3)
      // Phase, then depth: the spots draw from the same seeded source next, so this order and count fix where they land.
      phases[count] = random() * Math.PI * 2
      depths[count] = 0.7 + random() * 0.6
      count++
    }
  }

  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('a_center', new InstancedBufferAttribute(centers.slice(0, count * 3), 3))
  geometry.setAttribute('a_phase', new InstancedBufferAttribute(phases.slice(0, count), 1))
  geometry.setAttribute('a_depth', new InstancedBufferAttribute(depths.slice(0, count), 1))
  geometry.instanceCount = count
  return setShape(geometry, shape)
}

/**
 * The same dots in a new shape, without placing them again: the twinkle
 * phases stay put and no random numbers are drawn. Dispose the old geometry
 * as usual; the new one keeps its dot data.
 */
export function reshapeDotField(field: InstancedBufferGeometry, shape: DotShape): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry()
  for (const name of INSTANCE_ATTRIBUTES) {
    if (field.hasAttribute(name)) geometry.setAttribute(name, field.getAttribute(name))
  }
  geometry.instanceCount = field.hasAttribute('a_center') ? field.instanceCount : 0
  return setShape(geometry, shape)
}

function setShape(geometry: InstancedBufferGeometry, shape: DotShape): InstancedBufferGeometry {
  geometry.setAttribute('position', new BufferAttribute(corners(shape), 3))
  geometry.setIndex(new BufferAttribute(fan(shape), 1))
  // three.js would size this from the one polygon at the origin and cull the field when the centre is off screen.
  geometry.boundingSphere = new Sphere(new Vector3(), DOT_RADIUS + shape.size)
  return geometry
}
