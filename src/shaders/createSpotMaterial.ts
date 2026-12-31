import { Color, DoubleSide, ShaderMaterial } from 'three'
import type { SharedUniforms } from './SharedUniforms'

export type SpotUniforms = {
  u_lift: { value: number }
  u_visible: { value: number }
  u_extrusion: SharedUniforms['u_extrusion']
  u_dotTop: SharedUniforms['u_dotTop']
  u_color: { value: Color }
}

export type SpotMaterial = ShaderMaterial & { uniforms: SpotUniforms }

// A hidden spot collapses to a point outside the clip volume, so it costs no
// fragments and the fragment shader needs no discard (which can turn off
// early depth testing).
const vertexShader = /* glsl */ `
  uniform float u_lift;
  uniform float u_extrusion;
  uniform float u_dotTop;
  uniform float u_visible;
  void main() {
    vec3 p = position + normalize(position) * (u_dotTop + u_lift + u_extrusion * 1.3);
    gl_Position = u_visible < 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

// Opaque on purpose: a blended spot would pick up the dot beneath it.
const fragmentShader = /* glsl */ `
  precision mediump float;
  uniform vec3 u_color;
  void main() {
    gl_FragColor = vec4(u_color, 1.0);
  }
`

/** One lit spot. It shares the press uniform, so a press lifts spots with the dots. */
export function createSpotMaterial(shared: SharedUniforms, color: Color): SpotMaterial {
  const uniforms: SpotUniforms = {
    u_lift: { value: 0 },
    u_visible: { value: 0 },
    u_extrusion: shared.u_extrusion,
    u_dotTop: shared.u_dotTop,
    u_color: { value: color.clone() },
  }
  return new ShaderMaterial({ side: DoubleSide, uniforms, vertexShader, fragmentShader }) as SpotMaterial
}
