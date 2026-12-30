import { LAND_MASK_BASE64, LAND_MASK_HEIGHT, LAND_MASK_WIDTH } from './landMask'

// Decoded on first use, not on import, so importing orbis costs nothing and
// runs anywhere (servers included).
let mask: Uint8Array | null = null

/** Whether the 1 degree cell holding `lat`, `lon` (degrees) is land. Longitude wraps; latitude clamps to the poles. */
export function isLand(lat: number, lon: number): boolean {
  mask ??= Uint8Array.from(atob(LAND_MASK_BASE64), (char) => char.charCodeAt(0))
  const row = Math.min(LAND_MASK_HEIGHT - 1, Math.max(0, Math.floor(90 - lat)))
  const col = (((Math.floor(lon + 180) % LAND_MASK_WIDTH) + LAND_MASK_WIDTH) % LAND_MASK_WIDTH)
  const bit = row * LAND_MASK_WIDTH + col
  return (mask[bit >> 3] & (1 << (bit & 7))) !== 0
}
