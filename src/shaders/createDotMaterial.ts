import { Color, DoubleSide, ShaderMaterial } from 'three'
import type { SharedUniforms } from './SharedUniforms'

export type DotUniforms = SharedUniforms & {
  u_color: { value: Color }
  u_highlight: { value: Color }
  u_twinkle: { value: number }
  u_opacity: { value: number }
}

export type DotMaterial = ShaderMaterial & { uniforms: DotUniforms }

const vertexShader = /* glsl */ `
  uniform float u_extrusion;
  attribute float a_phase;
  attribute float a_depth;
  varying float v_phase;
  void main() {
    v_phase = a_phase;
    vec3 p = position + normalize(position) * (u_extrusion * a_depth);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  precision mediump float;
  uniform float u_time;
  uniform vec3 u_color;
  uniform vec3 u_highlight;
  uniform float u_twinkle;
  uniform float u_opacity;
  varying float v_phase;
  void main() {
    float glow = abs(sin(u_time + v_phase)) * u_twinkle;
    gl_FragColor = vec4(mix(u_color, u_highlight, glow), u_opacity);
  }
`

/** The dot field: every dot in one material, twinkling on its own phase. */
export function createDotMaterial(shared: SharedUniforms): DotMaterial {
  const uniforms: DotUniforms = {
    ...shared,
    u_color: { value: new Color() },
    u_highlight: { value: new Color() },
    u_twinkle: { value: 1 },
    u_opacity: { value: 1 },
  }
  return new ShaderMaterial({ side: DoubleSide, uniforms, vertexShader, fragmentShader }) as DotMaterial
}
