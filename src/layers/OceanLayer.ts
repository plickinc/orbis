import { Mesh, SphereGeometry } from 'three'
import { touches, type Changes } from '../config/changes'
import { OCEAN_RADIUS } from '../geo/coordinates'
import { createOceanMaterial, type OceanMaterial } from '../shaders/createOceanMaterial'
import { exactColor } from '../util/exactColor'
import type { Layer, LayerContext } from './Layer'

/** The sphere under the dots. */
export class OceanLayer implements Layer {
  readonly mesh: Mesh<SphereGeometry, OceanMaterial>

  constructor(private readonly ctx: LayerContext) {
    this.mesh = new Mesh(new SphereGeometry(OCEAN_RADIUS, 48, 48), createOceanMaterial())
    ctx.group.add(this.mesh)
  }

  apply(changes: Changes): void {
    const { config } = this.ctx
    const { material } = this.mesh
    const { uniforms } = material
    if (touches(changes, 'showOcean')) this.mesh.visible = config.showOcean
    if (touches(changes, 'oceanColor')) exactColor(config.oceanColor, uniforms.u_color.value)
    if (touches(changes, 'oceanShading')) uniforms.u_shading.value = config.oceanShading
    if (touches(changes, 'oceanOpacity')) {
      uniforms.u_opacity.value = config.oceanOpacity
      // A solid ocean can skip blending; recompile only when that flips.
      const transparent = config.oceanOpacity < 1
      if (material.transparent !== transparent) {
        material.transparent = transparent
        material.needsUpdate = true
      }
    }
  }

  dispose(): void {
    this.ctx.group.remove(this.mesh)
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
