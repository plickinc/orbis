/** Uniforms every dot shares: the twinkle clock, and how far a press pushes dots out. */
export type SharedUniforms = {
  u_time: { value: number }
  u_extrusion: { value: number }
}

export function createSharedUniforms(): SharedUniforms {
  return { u_time: { value: 0 }, u_extrusion: { value: 0 } }
}
