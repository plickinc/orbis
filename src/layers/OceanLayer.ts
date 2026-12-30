import { Mesh, MeshStandardMaterial, SphereGeometry } from 'three'
import { touches, type Changes } from '../config/changes'
import { OCEAN_RADIUS } from '../geo/coordinates'
import type { Layer, LayerContext } from './Layer'

/** The sphere under the dots. */
export class OceanLayer implements Layer {
  readonly mesh: Mesh<SphereGeometry, MeshStandardMaterial>

  constructor(private readonly ctx: LayerContext) {
    this.mesh = new Mesh(new SphereGeometry(OCEAN_RADIUS, 48, 48), new MeshStandardMaterial({ transparent: true }))
    ctx.group.add(this.mesh)
  }

  apply(changes: Changes): void {
    const { config } = this.ctx
    const { material } = this.mesh
    if (touches(changes, 'showOcean')) this.mesh.visible = config.showOcean
    if (touches(changes, 'oceanColor')) material.color.set(config.oceanColor)
    if (touches(changes, 'oceanOpacity')) {
      material.opacity = config.oceanOpacity
      // A solid ocean can skip blending; recompile only when that flips.
      const transparent = config.oceanOpacity < 1
      if (material.transparent !== transparent) {
        material.transparent = transparent
        material.needsUpdate = true
      }
    }
  }

  /** The ocean does not move on its own. */
  update(): void {}

  dispose(): void {
    this.ctx.group.remove(this.mesh)
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
