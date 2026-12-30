import { BufferGeometry, Mesh } from 'three'
import { touches, type Changes, type ConfigKey } from '../config/changes'
import { dotFieldGeometry } from '../geometry/dots'
import { createDotMaterial, type DotMaterial } from '../shaders/createDotMaterial'
import { exactColor } from '../util/exactColor'
import type { Layer, LayerContext } from './Layer'

/** Settings that change where dots are or what they look like, so the field is rebuilt. */
const GEOMETRY_KEYS: readonly ConfigKey[] = ['dotsOn', 'dotSides', 'dotRotation', 'dotSize', 'dotDensity', 'seed']

/** The dot field: land, sea, both or none, as one mesh and one draw call. */
export class DotLayer implements Layer {
  readonly mesh: Mesh<BufferGeometry, DotMaterial>

  constructor(private readonly ctx: LayerContext) {
    // Empty until the first `apply`, which builds the field once with the final seed.
    this.mesh = new Mesh(new BufferGeometry(), createDotMaterial(ctx.shared))
    ctx.group.add(this.mesh)
  }

  apply(changes: Changes): void {
    const { config } = this.ctx
    const { material } = this.mesh
    const { uniforms } = material
    if (touches(changes, ...GEOMETRY_KEYS)) {
      this.mesh.geometry.dispose()
      this.mesh.geometry = this.build()
    }
    if (touches(changes, 'dotColor')) exactColor(config.dotColor, uniforms.u_color.value)
    if (touches(changes, 'dotHighlight')) exactColor(config.dotHighlight, uniforms.u_highlight.value)
    if (touches(changes, 'twinkleAmount')) uniforms.u_twinkle.value = config.twinkleAmount
    if (touches(changes, 'dotOpacity')) {
      uniforms.u_opacity.value = config.dotOpacity
      const transparent = config.dotOpacity < 1
      // Flipping `transparent` changes the shader program, so recompile only when it flips, not on every slider step.
      if (material.transparent !== transparent) {
        material.transparent = transparent
        material.needsUpdate = true
      }
    }
  }

  update(dt: number): void {
    this.ctx.shared.u_time.value += dt * this.ctx.config.twinkleSpeed
  }

  dispose(): void {
    this.ctx.group.remove(this.mesh)
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }

  private build(): BufferGeometry {
    const { config } = this.ctx
    const shape = { sides: config.dotSides, rotation: config.dotRotation, size: config.dotSize }
    return dotFieldGeometry(config.dotsOn, shape, config.dotDensity, this.ctx.random())
  }
}
