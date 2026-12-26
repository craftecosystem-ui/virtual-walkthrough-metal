import * as THREE from 'three'
import { GIVE, HEAD, raw, type Uniforms } from './glsl'
import { SPARKS_FS, SPARKS_VS, sparksOf, type Sparks } from './keys/sparks'

/** One program for the sparks of all rooms, made when the first room that has any comes. */
export class Embers {
  private stuff: THREE.RawShaderMaterial | null = null
  private u: Uniforms
  constructor(u: Uniforms) { this.u = u }
  rise(list: Sparks[], name: string): THREE.Mesh {
    this.stuff ??= raw(`${HEAD}${SPARKS_VS}`, `${HEAD}${GIVE}${SPARKS_FS}`, { ...this.u }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor })
    const m = new THREE.Mesh(sparksOf(list), this.stuff); m.name = `sparks ${name}`; m.renderOrder = 12; return m
  }
  dispose() { this.stuff?.dispose(); this.stuff = null }
}
