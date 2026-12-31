import { InstancedBufferGeometry, Mesh } from 'three'
import { touches, type Changes, type ConfigKey } from '../config/changes'
import { dotFieldGeometry, reshapeDotField, type DotShape } from '../geometry/dots'
import { createDotMaterial, type DotMaterial } from '../shaders/createDotMaterial'
import { exactColor } from '../util/exactColor'
import type { Layer, LayerContext } from './Layer'

/** Settings that move dots or re-roll their twinkle, so the field is rebuilt. */
const PLACEMENT_KEYS: readonly ConfigKey[] = ['dotsOn', 'dotDensity', 'seed']
/** Settings that only change each dot's outline, so the field keeps its dots and is reshaped. */
const SHAPE_KEYS: readonly ConfigKey[] = ['dotSides', 'dotRotation', 'dotSize']

/** The dot field: land, sea, both or none, as one mesh and one draw call. */
export class DotLayer implements Layer {
  readonly mesh: Mesh<InstancedBufferGeometry, DotMaterial>

  constructor(private readonly ctx: LayerContext) {
    // Empty until the first `apply`, which builds the field once with the final seed.
    this.mesh = new Mesh(new InstancedBufferGeometry(), createDotMaterial(ctx.shared))
    ctx.group.add(this.mesh)
  }

  apply(changes: Changes): void {
    const { config } = this.ctx
    const { material } = this.mesh
    const { uniforms } = material
    if (touches(changes, ...PLACEMENT_KEYS)) {
      this.mesh.geometry.dispose()
      this.mesh.geometry = this.build()
    } else if (touches(changes, ...SHAPE_KEYS)) {
      // A size or sides slider stays smooth: same dots, same twinkle, new outline.
      const old = this.mesh.geometry
      this.mesh.geometry = reshapeDotField(old, this.shape())
      old.dispose()
    }
    if (touches(changes, 'dotColor')) exactColor(config.dotColor, uniforms.u_color.value)
    if (touches(changes, 'dotHighlight')) exactColor(config.dotHighlight, uniforms.u_highlight.value)
    if (touches(changes, 'twinkleAmount')) uniforms.u_twinkle.value = config.twinkleAmount
    if (touches(changes, 'twinkleGrow')) uniforms.u_twinkleGrow.value = config.twinkleGrow
    if (touches(changes, 'dotLift', 'dotScatter', 'twinkleLift')) {
      uniforms.u_lift.value = config.dotLift
      uniforms.u_scatter.value = config.dotScatter
      uniforms.u_twinkleLift.value = config.twinkleLift
      this.ctx.shared.u_dotTop.value = config.dotLift + config.dotScatter + config.twinkleLift
    }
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
    // abs(sin) repeats every pi, so wrapping is seamless and the clock never loses precision.
    const time = this.ctx.shared.u_time
    time.value = (time.value + dt * this.ctx.config.twinkleSpeed) % Math.PI
  }

  dispose(): void {
    this.ctx.group.remove(this.mesh)
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }

  private shape(): DotShape {
    const { config } = this.ctx
    return { sides: config.dotSides, rotation: config.dotRotation, size: config.dotSize }
  }

  private build(): InstancedBufferGeometry {
    const { config } = this.ctx
    return dotFieldGeometry(config.dotsOn, this.shape(), config.dotDensity, this.ctx.random())
  }
}
