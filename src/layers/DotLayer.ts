import { Mesh, type BufferGeometry } from 'three'
import { touches, type Changes } from '../config/changes'
import { dotFieldGeometry } from '../geometry/dots'
import { createDotMaterial, type DotMaterial } from '../shaders/createDotMaterial'
import { exactColor } from '../util/exactColor'
import type { Layer, LayerContext } from './Layer'

/** The dot field: land, sea, both or none, as one mesh and one draw call. */
export class DotLayer implements Layer {
  readonly mesh: Mesh<BufferGeometry, DotMaterial>

  constructor(private readonly ctx: LayerContext) {
    this.mesh = new Mesh(this.build(), createDotMaterial(ctx.shared))
    ctx.group.add(this.mesh)
  }

  apply(changes: Changes): void {
    const { config } = this.ctx
    const { uniforms } = this.mesh.material
    if (touches(changes, 'dotsOn', 'dotSides', 'dotRotation', 'dotSize', 'dotDensity', 'seed')) {
      this.mesh.geometry.dispose()
      this.mesh.geometry = this.build()
    }
    if (touches(changes, 'dotColor')) exactColor(config.dotColor, uniforms.u_color.value)
    if (touches(changes, 'dotHighlight')) exactColor(config.dotHighlight, uniforms.u_highlight.value)
    if (touches(changes, 'twinkleAmount')) uniforms.u_twinkle.value = config.twinkleAmount
    if (touches(changes, 'dotOpacity')) {
      uniforms.u_opacity.value = config.dotOpacity
      this.mesh.material.transparent = config.dotOpacity < 1
      this.mesh.material.needsUpdate = true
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
