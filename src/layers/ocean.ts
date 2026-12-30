import { Mesh, MeshStandardMaterial, SphereGeometry } from 'three'
import { touches, type Changes } from '../config/changes'
import { OCEAN_RADIUS } from '../geo/coordinates'
import type { Layer, LayerContext } from './layer'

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
    if (touches(changes, 'oceanOpacity')) material.opacity = config.oceanOpacity
  }

  update(): void {}

  dispose(): void {
    this.ctx.group.remove(this.mesh)
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
