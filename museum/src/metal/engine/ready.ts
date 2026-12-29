import * as THREE from 'three'
import { freshOf } from './fresh'
import type { Uniforms } from './glsl'
import { lighting } from './house'
import { recipe } from './keys/warm'
import { airDone, ringDone } from '../world/plan'
import { RESTS } from '../world/rests'
import { kindsAt, roomMaterial, workMaterial, type Cover, type Kind } from './metal'
import { shadeMaterial } from './rest'
import { acrossOf } from './ring'

const part = (n: number, of: number[], Kind: typeof Int16Array | typeof Uint16Array) => { const wide = 4, a = new Kind(n * wide), size = of.length / n; for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) a[i * wide + k] = of[i * size + k]; return new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(a, wide), size, 0, true) }
function patch(floats: boolean) {
  const g = new THREE.BufferGeometry(), I = 32767, U = 65535, uv = [0, 0, 1, 0, 1, 1, 0, 1]
  g.setAttribute('position', part(4, [-I, -I, 0, I, -I, 0, I, I, 0, -I, I, 0], Int16Array)); g.setAttribute('normal', part(4, [0, 0, I, 0, 0, I, 0, 0, I, 0, 0, I], Int16Array)); g.setAttribute('uv1', part(4, uv.map((v) => v * U), Uint16Array))
  g.setAttribute('uv', floats ? new THREE.BufferAttribute(new Float32Array(uv), 2) : part(4, uv.map((v) => v * U), Uint16Array)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(16).fill(255), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1)); return g
}
const pixel = () => { const t = new THREE.DataTexture(new Uint8Array([160, 140, 120, 200]), 1, 1); t.needsUpdate = true; return t }

export class Ready {
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 20)
  private map = pixel()
  private shapes = [patch(true), patch(false)]
  private known = new Set<string>()
  private small: THREE.WebGLRenderTarget | null = null
  constructor(private gl: THREE.WebGLRenderer, u: Uniforms, cap: THREE.Texture, helped: boolean, more: THREE.Object3D[]) {
    const held = { value: this.map }, void3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), { shapes } = this, all: THREE.Object3D[] = []
    const cover: Cover = { colour: held, normal: held, orm: held, rm: helped, metres: [1, 1], normalScale: 1, tint: [1, 1, 1], rough: 0.5, metal: 1, f0: 0.04, cut: 0, glow: null, glowAll: null, twoSided: false }
    const stuff = (k: Kind) => { const l = lighting(cap); if (k.two) { l.uCap2 = { value: cap }; l.uCapAt2 = { value: void3 }; l.uMix = { value: 0.5 }; l.uPost = { value: 0 }; l.uDrum = { value: 0 }; l.uWalls = { value: acrossOf('').map((w) => new THREE.Vector2(...w)) } } if (k.beams || k.few) { const t = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); t.format = THREE.RGBAFormat; t.needsUpdate = true; Object.assign(l, { uBeam: { value: t }, uBeamC: { value: t }, uLow: { value: void3 }, uPer: { value: one }, ...(k.few && { uFew: { value: 1 } }) }) } return roomMaterial(u, l, held, { ...cover, cut: k.cut ? 0.5 : 0, twoSided: !!k.cut, ...(k.molten && { molten: 0 }) }, held) }
    for (const k of kindsAt(ringDone('fire'), airDone())) { const m = stuff(k); for (const g of shapes) all.push(new THREE.Mesh(g, m)) }
    all.push(new THREE.Mesh(shapes[0], workMaterial({ ...u, ...lighting(cap), uKeyDir: { value: one }, uRimDir: { value: one }, uKey: { value: one }, uRim: { value: one }, uLampOn: { value: 1 }, uLampP: { value: one } }, { map: this.map, nrm: this.map, mr: this.map, up: true })), ...more)
    if (RESTS.size) all.push(new THREE.Mesh(shapes[0], shadeMaterial(this.map)))
    for (const o of all) this.known.add(recipe((o as THREE.Mesh).material as THREE.Material))
    const wide = Math.ceil(Math.sqrt(all.length)); all.forEach((o, i) => { o.frustumCulled = false; o.position.set(((i % wide) + 0.5) / wide - 0.5, (Math.floor(i / wide) + 0.5) / wide - 0.5, -1.2); if ((o as THREE.InstancedMesh).geometry === shapes[0] || (o as THREE.Mesh).geometry === shapes[1]) o.scale.setScalar(0.42 / wide); this.scene.add(o) })
  }
  async draw(to: THREE.WebGLRenderTarget) { await this.gl.compileAsync(this.scene, this.camera).catch(() => {}); this.gl.setRenderTarget(to); this.gl.clear(); this.gl.render(this.scene, this.camera); this.gl.setRenderTarget(null) }
  fresh(roots: readonly THREE.Object3D[]) { return freshOf(roots, this.known) }
  /** Draws the program of a mesh once, on eight points by eight in the format of the picture, so that its first true draw waits for nothing. */
  once(m: THREE.Mesh, like: THREE.WebGLRenderTarget) {
    if (!this.small) { this.small = like.clone(); this.small.setSize(8, 8) }
    const s = new THREE.Scene(), was = this.gl.getRenderTarget(); for (const g of (m.geometry as THREE.InstancedBufferGeometry).isInstancedBufferGeometry ? [m.geometry] : this.shapes) { const o = new THREE.Mesh(g, m.material); o.frustumCulled = false; o.position.z = -1.2; s.add(o) }
    this.gl.setRenderTarget(this.small); this.gl.render(s, this.camera); this.gl.setRenderTarget(was)
  }
  dispose() { this.small?.dispose(); this.map.dispose(); this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose() } }) }
}
