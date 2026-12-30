import { Color, LinearSRGBColorSpace } from 'three'

/**
 * A CSS colour exactly as written. The dot shaders write their colour
 * straight to the screen with no colour-space conversion, so the value must
 * not be linearised on the way in either, or #ff533d would come out darker.
 */
export function exactColor(css: string, target = new Color()): Color {
  return target.setStyle(css, LinearSRGBColorSpace)
}
