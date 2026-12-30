import { Color, DoubleSide, ShaderMaterial } from 'three'
import type { SharedUniforms } from './SharedUniforms'

export type DotUniforms = SharedUniforms & {
  u_color: { value: Color }
  u_highlight: { value: Color }
  u_twinkle: { value: number }
  u_opacity: { value: number }
}

export type DotMaterial = ShaderMaterial & { uniforms: DotUniforms }

// Each dot is one instance: the shared polygon (position.xy) laid flat on the
// sphere at a_center, in the same frame dotGeometry uses for lit spots.
// The twinkle runs here in highp: in a mediump fragment shader sin() of a
// growing clock turns steppy on phones after a few minutes.
const vertexShader = /* glsl */ `
  uniform float u_time;
  uniform float u_extrusion;
  uniform vec3 u_color;
  uniform vec3 u_highlight;
  uniform float u_twinkle;
  attribute vec3 a_center;
  attribute float a_phase;
  attribute float a_depth;
  varying vec3 v_color;
  void main() {
    vec3 normal = normalize(a_center);
    vec3 helper = abs(normal.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 u = normalize(cross(helper, normal));
    vec3 v = cross(normal, u);
    vec3 p = a_center + u * position.x + v * position.y;
    p += normalize(p) * (u_extrusion * a_depth);
    v_color = mix(u_color, u_highlight, abs(sin(u_time + a_phase)) * u_twinkle);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  precision mediump float;
  uniform float u_opacity;
  varying vec3 v_color;
  void main() {
    gl_FragColor = vec4(v_color, u_opacity);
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
  // Both faces, so the far side's dots show through a see-through ocean.
  return new ShaderMaterial({ side: DoubleSide, uniforms, vertexShader, fragmentShader }) as DotMaterial
}
