/** Uniforms dots and spots share: the twinkle clock, how far a press pushes them out, and how high the dots reach. */
export type SharedUniforms = {
  u_time: { value: number }
  u_extrusion: { value: number }
  /** The highest a dot rises above the surface at rest, so spots can sit on top of the field. */
  u_dotTop: { value: number }
}

/** Fresh shared uniforms, at rest: clock at zero, nothing pressed. */
export function createSharedUniforms(): SharedUniforms {
  return { u_time: { value: 0 }, u_extrusion: { value: 0 }, u_dotTop: { value: 0 } }
}
