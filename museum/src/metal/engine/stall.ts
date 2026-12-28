import * as THREE from 'three'
import { BOARD, CLOTH } from '../market/table'
import type { Ware } from '../market/wares'
import * as P from '../world/plan'
import type { Engine } from './engine'
import type { Uniforms } from './glsl'
import { lanterns } from './lantern'
import { tableMaterial } from './metal'

/** What scripts/market/table.ts wrote: where each ware lies, two drawings of the whole table, and what the wares take from the light on the cloth. */
interface Head { boxes: { ware: Ware; min: [number, number, number]; max: [number, number, number] }[]; shade: { w: number; h: number; cell: number }; near: { points: number; triangles: number }; far: { points: number; triangles: number } }
/** From how near the finer drawing is shown, and how far away nothing of the table is seen any more, in metres. */
const NEAR = 6.5, SIGHT = 75, PICTURE = 256
/** The stalls belong to the open air, and not to the Lip they stand on: the table mirrors what the goods of the other stalls mirror. */
const SLOT = { id: 'bazaar-table', room: 'stair-west', zone: 'bazaar', x: BOARD.x - BOARD.deep / 2, y: BOARD.y, z: BOARD.z, yaw: 90 } as unknown as P.Slot

/** What falls on the board, in the units of the stored light, as the bake has it there (outside-2: 0.118, 0.084, 0.069 on the board, 0.060, 0.041, 0.034 on its front): the lantern under the canopy; the rest is the sky. From the front comes the great lamp of the bell, as strong as its 1700 W are at 17.9 m. `LANTERN.power`: its share at the middle of the board, and half as much again, so that the cloth is not darker than the wood beside it. */
const LANTERN = { at: [-62.6, 18.155, BOARD.z], power: 1.35 } as const, FRONT = { from: [0.945, 0.328, 0], light: [0.42, 0.25, 0.11] } as const

/** Half numbers as they lie in the file. three.js's own class for them takes plain numbers and would read the bits as such: the skins then lie a thousand times too fine, and no mark of the hammer is seen. */
const halves = (a: Uint16Array) => new THREE.Float16BufferAttribute(Array.from(a, THREE.DataUtils.fromHalfFloat), 2)

export function read(b: ArrayBuffer): { head: Head; near: THREE.BufferGeometry; far: THREE.BufferGeometry; shade: Uint8Array<ArrayBuffer> } {
  const long = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, long))) as Head; let at = 4 + long
  const take = <T,>(K: { new (b: ArrayBuffer, at: number, n: number): T; BYTES_PER_ELEMENT: number }, n: number) => { const v = new K(b, at, n); at += Math.ceil((n * K.BYTES_PER_ELEMENT) / 4) * 4; return v }
  const drawing = ({ points: n, triangles }: Head['near']) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(take(Float32Array, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, n * 4), 4, true)); g.setAttribute('uv', halves(take(Uint16Array, n * 2))); g.setAttribute('color', new THREE.BufferAttribute(take(Uint8Array, n * 4), 4, true)); g.setAttribute('make', new THREE.BufferAttribute(take(Uint8Array, n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(take(Uint16Array, triangles * 3), 1)); return g
  }
  const near = drawing(head.near), far = drawing(head.far); return { head, near, far, shade: take(Uint8Array, head.shade.w * head.shade.h) as Uint8Array<ArrayBuffer> }
}
/** The skins of the wares, one behind the other: beaten, turned, forged, plain and the weave of the cloth. */
async function pictures(): Promise<THREE.DataArrayTexture> {
  const { skin } = await import('../market/forms'), n = PICTURE, all = new Uint8Array(n * n * 4 * 5).fill(255); for (const [i, k] of (['beaten', 'turned', 'forged'] as const).entries()) { const t = skin(k, undefined, n); all.set(t.image.data as Uint8Array, i * n * n * 4); t.dispose() }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let i = (3 * n * n + y * n + x) * 4; all[i] = all[i + 1] = 128
    // threads of 1.9 mm over and under one another: 64 to a picture of 12 cm
    i += n * n * 4; const u = (x + 0.5) / 4, v = (y + 0.5) / 4, over = (Math.floor(u) + Math.floor(v)) % 2, a = Math.sin(2 * Math.PI * u), c = Math.sin(2 * Math.PI * v), wild = 0.7 + 0.3 * Math.sin(Math.floor(over ? v : u) * 12.9898) ** 2; all[i] = 128 + (over ? 0.35 : 1) * 62 * a * wild; all[i + 1] = 128 + (over ? 1 : 0.35) * 62 * c * wild
  }
  const t = new THREE.DataArrayTexture(all, n, n, 5); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t
}

/** The wares of the bazaar on the table of the middle stall. They come when the Lip is here and the visitor is on it, and nobody else loads them. */
export class Stall {
  private state: 'away' | 'coming' | 'here' | 'lost' = 'away'
  private parts: { near: THREE.Mesh; far: THREE.Mesh } | null = null
  private glass: ReturnType<typeof lanterns> | null = null
  private boxes: { ware: Ware; box: THREE.Box3 }[] = []
  private dead = false
  constructor(private e: Engine) {}
  get here() { return this.state === 'here' }
  show(sees: readonly P.ZoneId[]) {
    const c = this.e.camera.position, d = Math.hypot(c.x - BOARD.x, c.y - BOARD.y, c.z - BOARD.z), on = sees.includes('bazaar') && d < SIGHT && this.e.house.ready(SLOT)
    if (on && this.state === 'away') void this.bring()
    const p = this.parts; if (!p) return; const near = d < NEAR + (p.near.visible ? 0.5 : 0); p.near.visible = on && near; p.far.visible = on && !near; this.glass?.show(c, on)
  }
  private async bring() {
    this.state = 'coming'
    try {
      const [b, nrm] = await Promise.all([fetch(new URL('../market/table.bin', import.meta.url)).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer() }), pictures()]); if (this.dead) { nrm.dispose(); return }
      const { head, near, far, shade } = read(b), h = this.e.house, v = (l: readonly number[]) => ({ value: new THREE.Vector3(l[0], l[1], l[2]) })
      const u: Uniforms = { ...this.e.u, ...h.ofSlot(SLOT), uExpo: this.e.lights.expo('bazaar', this.e.u.uExpo), uKeyDir: v(FRONT.from), uKey: v(FRONT.light), uRimDir: v([0, 1, 0]), uRim: v([0, 0, 0]), uDull: { value: 1 / Math.PI }, uLampOn: { value: LANTERN.power }, uLampP: v(LANTERN.at) }
      const map = new THREE.DataTexture(shade, head.shade.w, head.shade.h, THREE.RedFormat); map.unpackAlignment = 1; map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true
      const m = tableMaterial(u, nrm, map, new THREE.Vector4(BOARD.z + CLOTH.half, BOARD.x - 0.012, 1 / (2 * CLOTH.half), 1 / (head.shade.h * head.shade.cell)))
      const parts = { near: new THREE.Mesh(near, m), far: new THREE.Mesh(far, m) }; for (const [k, o] of Object.entries(parts)) { o.name = `stall ${k}`; o.matrixAutoUpdate = false }
      const all = new THREE.Group(); all.name = 'stall'; all.add(...Object.values(parts)); this.glass = lanterns(u); all.add(this.glass.mesh); await this.e.gl.compileAsync(all, this.e.camera, this.e.scene).catch(() => {}); this.parts = parts; if (this.dead) { this.dispose(); return }
      this.boxes = head.boxes.map((q) => ({ ware: q.ware, box: new THREE.Box3(new THREE.Vector3(...q.min), new THREE.Vector3(...q.max)).expandByScalar(0.012) })); for (const o of [...Object.values(parts), this.glass.mesh]) o.visible = false; this.e.scene.add(all); this.state = 'here'
    } catch (x) { this.state = 'lost'; if (!this.dead) console.warn('[metal] the table of the bazaar is not here', x) }
  }
  /** The ware on the line of sight, and how far away it is. The smaller of two that both lie on it is meant: it stands before the larger one. */
  aim(ray: THREE.Ray): { ware: Ware; t: number } | null {
    if (this.state !== 'here' || !this.parts || !(this.parts.near.visible || this.parts.far.visible)) return null; const at = new THREE.Vector3(); let best: { ware: Ware; t: number } | null = null
    for (const q of this.boxes) if (ray.intersectBox(q.box, at)) { const t = at.distanceTo(ray.origin); if (!best || t < best.t) best = { ware: q.ware, t } }
    return best
  }
  dispose() {
    this.dead = true; const p = this.parts; if (!p) return; this.parts = null; for (const o of Object.values(p)) { o.geometry.dispose(); o.removeFromParent() }
    const m = p.near.material as THREE.RawShaderMaterial; (m.uniforms.uNrm.value as THREE.Texture).dispose(); (m.uniforms.uMap.value as THREE.Texture).dispose(); m.dispose(); const l = this.glass?.mesh; if (l) { this.glass = null; l.geometry.dispose(); (l.material as THREE.Material).dispose(); l.removeFromParent() }
  }
}
