import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { bytes, parsed } from './again'
import { HEAD, raw } from './glsl'
import { Swing, type Ring } from './rings'
import { get, type Hour } from './state'

/** The great Bell as one sees it from far away in the air: the light shapes of the open air and of its rings, which the true one needs too, and one colour for each of their points instead of all its pictures and their light. It is here long before the true one, and gives way to it. `shapes`: the two files the colours were made from; `colours`: where they lie, for every hour; `points`: how many there are. */
export interface Colours { shapes: readonly string[]; points: number; colours: Partial<Record<Hour, string>> }
/** Up to here the film goes with the light form alone, seconds: more than 200 m away. From `SLOWS` seconds before it the flight grows slower and slower, until the true Bell is here. */
export const HOLD = 13, SLOWS = 6
/** So long the film waits for it in all, seconds; then it ends, and the entrance comes under its cover as after every film that is skipped. */
export const WAITS = 60
/** How fast the film goes, 0 to 1. */
export const paceAt = (t: number, here: boolean) => (here ? 1 : Math.min(1, Math.max(0, (HOLD - t) / SLOWS)))
/** So long the true Bell shows through the light form until it is seen alone, seconds. */
export const FADES = 0.8

const VS = `${HEAD}in vec3 position;in vec3 color;uniform mat4 modelViewMatrix;uniform mat4 projectionMatrix;out vec3 vC;void main(){vC=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const FS = `${HEAD}in vec3 vC;uniform float uStays;out vec4 o;void main(){o=vec4(vC*vC,1.)*uStays;}`
export interface Part { mesh: THREE.Mesh; /** Where each shape of the file begins, in points. */ from: number[]; turns: { ring: Ring; swing: Swing } | null }

export class Afar {
  readonly root = new THREE.Group()
  readonly parts: Part[] = []
  /** The plain shapes of the small bells. They wear their colours until the film is over: each stands there until its own light form is here, which may be later than the great Bell. */
  bells: { mesh: THREE.Mesh; plain: THREE.Material | THREE.Material[] }[] = []
  here = false
  private stays = { value: 1 }
  private over = false
  private skin = raw(VS, FS, { uStays: this.stays }, { side: THREE.DoubleSide, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  private worn = raw(VS, FS, { uStays: { value: 1 } }, { side: THREE.DoubleSide })
  constructor(scene: THREE.Scene, private made: Colours) { this.root.name = 'the Bell from afar'; this.root.visible = false; scene.add(this.root) }
  /** `bells`: the plain shapes of the eight small bells, which are coloured too. Whatever fails here leaves everything as it was without it. */
  async open(shapes: readonly string[], turns: Readonly<Record<string, Ring>>, bells: readonly THREE.Mesh[]) {
    const own = shapes.length === this.made.shapes.length && shapes.every((u, i) => u === this.made.shapes[i]), url = own ? this.made.colours[get().hour] : undefined, loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const [far, rings, colours] = await Promise.all([parsed(loader, shapes[0]), parsed(loader, shapes[1]), url ? bytes(url) : null]); if (this.over) return
    const all: THREE.Mesh[] = [], circles: THREE.Mesh[] = []; for (const [g, l] of [[far, all], [rings, circles]] as const) { g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) l.push(o as THREE.Mesh) }) }
    this.add(all, null); for (const m of circles) { const id = nameOf(m).replace(/^.*?(ring-)/, '$1'), ring = turns[id]; this.add([m], ring ? { ring, swing: new Swing(ring) } : null) }
    this.bells = bells.map((mesh) => ({ mesh, plain: mesh.material })); for (const m of [...all, ...circles]) { m.geometry.dispose(); (m.material as THREE.Material).dispose() }
    if (colours) this.dress(new Uint8Array(colours))
  }
  /** One colour for each point, as roots of what the picture holds. */
  dress(c: Uint8Array) {
    let at = 0; const all = [...this.parts, ...this.bells], n = all.reduce((k, p) => k + p.mesh.geometry.getAttribute('position').count, 0); if (c.length !== n * 3) throw new Error(`${c.length / 3} colours for ${n} points`)
    for (const { mesh } of all) { const k = mesh.geometry.getAttribute('position').count * 3; mesh.geometry.setAttribute('color', new THREE.BufferAttribute(c.subarray(at, at + k), 3, true)); at += k } for (const b of this.bells) b.mesh.material = this.worn; this.here = true
  }
  private add(l: readonly THREE.Mesh[], turns: Part['turns']) {
    const from: number[] = [], places: number[] = [], index: number[] = [], v = new THREE.Vector3()
    for (const m of l) { const p = m.geometry.getAttribute('position'), ix = m.geometry.getIndex(), first = places.length / 3; from.push(first); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); places.push(v.x, v.y, v.z) } for (let i = 0, n = ix ? ix.count : p.count; i < n; i++) index.push(first + (ix ? ix.getX(i) : i)) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(places), 3)); g.setIndex(index); g.computeBoundingSphere(); const mesh = new THREE.Mesh(g, this.skin); mesh.matrixAutoUpdate = false; mesh.renderOrder = 5; this.parts.push({ mesh, from, turns }); this.root.add(mesh)
  }
  /** Tells whether it stands in for the true Bell in this picture. `true_`: whether that one is here; `films`: whether one looks from the air. */
  show(true_: boolean, films: boolean, dt: number): boolean {
    if (!films) this.undress(); if (this.over || (!this.here && !true_)) return false; if (true_ && (!films || !this.here || (this.stays.value = Math.max(0, this.stays.value - dt / FADES)) <= 0)) { this.dispose(); return false }
    this.root.visible = films; if (!films) return false; this.skin.depthWrite = this.stays.value >= 1; const now = Date.now() / 1000, { still } = get()
    for (const { mesh, turns } of this.parts) if (turns) { const { ring, swing } = turns, [x, y, z] = ring.at; mesh.matrix.makeRotationAxis(new THREE.Vector3(...ring.axis).normalize(), ((swing.step(now, dt, still) - ring.start) * Math.PI) / 180).premultiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z)); mesh.matrixWorldNeedsUpdate = true }
    return true
  }
  private undress() { for (const b of this.bells) b.mesh.material = b.plain; this.bells = [] }
  dispose() { this.over = true; this.here = false; this.root.removeFromParent(); for (const { mesh } of this.parts) mesh.geometry.dispose(); this.parts.length = 0; this.skin.dispose() }
}
const nameOf = (m: THREE.Mesh) => (m.material as THREE.Material).name || m.name
