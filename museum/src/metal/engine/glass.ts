import * as THREE from 'three'
import { panesOf, type Cased } from '../world/cases'
import type { Uniforms } from './glsl'
import { glassMaterial, type Lighting } from './metal'

/** The panes of all cases of a place in one mesh. */
export class Glass {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.RawShaderMaterial>
  private ids: string[]
  private open = new THREE.Vector2(-1, 0)
  constructor(slots: readonly Cased[], turn: THREE.Matrix4, u: Uniforms, light: Lighting) {
    const p = panesOf(slots), g = new THREE.BufferGeometry(), a = (l: number[], n: number) => new THREE.BufferAttribute(new Float32Array(l), n); this.ids = slots.map((s) => s.id)
    g.setAttribute('position', a(p.position, 3)); g.setAttribute('normal', a(p.normal, 3)); g.setAttribute('no', a(p.no, 1)); g.setIndex(p.index); g.applyMatrix4(turn.clone().invert()); g.computeBoundingSphere()
    this.mesh = new THREE.Mesh(g, glassMaterial(u, light, this.open)); this.mesh.name = 'panes'; this.mesh.renderOrder = 10
  }
  /** The panes of the case whose work is held close give way, and come back after. */
  step(held: string | null, dt: number) { const o = this.open, n = held ? this.ids.indexOf(held) : -1; if (n >= 0 && o.x !== n) o.set(n, 0); o.y += ((n >= 0 ? 1 : 0) - o.y) * (1 - Math.exp(-dt * 8)) }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose() }
}
