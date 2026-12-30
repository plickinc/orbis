import { LAND_MASK_BASE64, LAND_MASK_HEIGHT, LAND_MASK_WIDTH } from './landMask'

let mask: Uint8Array | null = null

function landMask(): Uint8Array {
  if (mask) return mask
  const binary = atob(LAND_MASK_BASE64)
  mask = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) mask[i] = binary.charCodeAt(i)
  return mask
}

/** Whether the 1 degree cell holding `lat`, `lon` is land. */
export function isLand(lat: number, lon: number): boolean {
  const row = Math.min(LAND_MASK_HEIGHT - 1, Math.max(0, Math.floor(90 - lat)))
  const col = (((Math.floor(lon + 180) % LAND_MASK_WIDTH) + LAND_MASK_WIDTH) % LAND_MASK_WIDTH)
  const bit = row * LAND_MASK_WIDTH + col
  return (landMask()[bit >> 3] & (1 << (bit & 7))) !== 0
}
