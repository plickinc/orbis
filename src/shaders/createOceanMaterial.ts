import { Color, ShaderMaterial } from 'three'

export type OceanUniforms = {
  u_color: { value: Color }
  u_opacity: { value: number }
  u_shading: { value: number }
}

export type OceanMaterial = ShaderMaterial & { uniforms: OceanUniforms }

const vertexShader = /* glsl */ `
  varying float v_facing;
  void main() {
    // How squarely this point faces the camera: 1 at the centre of the disc, 0 at the rim.
    v_facing = max(normalize(normalMatrix * normal).z, 0.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

// The centre of the disc is exactly u_color; shading only darkens toward the rim.
const fragmentShader = /* glsl */ `
  precision mediump float;
  uniform vec3 u_color;
  uniform float u_opacity;
  uniform float u_shading;
  varying float v_facing;
  void main() {
    float shade = mix(1.0 - u_shading, 1.0, sqrt(v_facing));
    gl_FragColor = vec4(u_color * shade, u_opacity);
  }
`

/** The ocean: the picked colour, unlit, with an optional darker rim for depth. */
export function createOceanMaterial(): OceanMaterial {
  const uniforms: OceanUniforms = {
    u_color: { value: new Color() },
    u_opacity: { value: 1 },
    u_shading: { value: 0 },
  }
  return new ShaderMaterial({ uniforms, vertexShader, fragmentShader }) as OceanMaterial
}
