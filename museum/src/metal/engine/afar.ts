import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { bytes, parsed } from './again'
import { HEAD, raw } from './glsl'
import { swingOf, type Ring, type Swing } from './rings'
import { shellOf, type Outline } from './small'
import { get, type Hour } from './state'

/** The great Bell as one sees it from far away in the air: the light shapes of the open air and of its rings, which the true one needs too, one colour for each of their points and one picture of the true Bell, taken from the way of the film and thrown back onto them, instead of all its pictures and their light. It is here long before the true one, and gives way to it. `shapes`: the two files the colours were made from; `colours`: where they lie, for every hour; `points`: how many there are. */
export interface Colours { shapes: readonly string[]; points: number; colours: Partial<Record<Hour, string>>; pictures?: Partial<Record<Hour, string>>; /** From a place in the museum to one in the picture. */ from?: readonly number[] }
/** Up to here the film goes with the light form alone, seconds: more than 200 m away. From `SLOWS` seconds before it the flight grows slower and slower, until the true Bell is here. */
export const HOLD = 13, SLOWS = 6
/** So long the film waits for it in all, seconds; then it ends, and the entrance comes under its cover as after every film that is skipped. */
export const WAITS = 60
/** How fast the film goes, 0 to 1. */
export const paceAt = (t: number, here: boolean) => (here ? 1 : Math.min(1, Math.max(0, (HOLD - t) / SLOWS)))
/** So long the true Bell shows through the light form until it is seen alone, seconds. */
export const FADES = 1

const VS = `${HEAD}in vec3 position;in vec4 color;uniform mat4 modelMatrix;uniform mat4 modelViewMatrix;uniform mat4 projectionMatrix;uniform mat4 uFrom;out vec4 vC;out vec4 vP;void main(){vC=color;vP=uFrom*modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const FS = `${HEAD}in vec4 vC;in vec4 vP;uniform float uStays;uniform float uHas;uniform sampler2D uPicture;out vec4 o;void main(){vec3 t=texture(uPicture,vP.xy/max(vP.w,1e-3)*.5+.5).rgb;vec3 c=mix(vC.rgb,t,vC.a*uHas);o=vec4(c*c,1.)*uStays;}`
export interface Part { mesh: THREE.Mesh; /** Where each shape of the file begins, in points. */ from: number[]; turns: { ring: Ring; swing: Swing } | null }

export class Afar {
  readonly root = new THREE.Group()
  readonly parts: Part[] = []
  /** The plain shapes of the small bells. They wear their colours until the film is over: each stands there until its own light form is here, which may be later than the great Bell. */
  bells: { mesh: THREE.Mesh; plain: THREE.Material | THREE.Material[]; /** The shell as the plan draws it, while it wears the outline of the true bell. */ was?: THREE.BufferGeometry; /** How much of it is still seen over the form that has taken its place, 1 to 0. */ stays?: { value: number } }[] = []
  here = false
  private stays = { value: 1 }
  /** The rings are a file of their own and come a little later than the great Bell: their light form stays until then. */
  private turning = { value: 1 }
  private over = false
  private photo = { uFrom: { value: new THREE.Matrix4() }, uHas: { value: 0 }, uPicture: { value: new THREE.Texture() as THREE.Texture } }
  private skin = raw(VS, FS, { uStays: this.stays, ...this.photo }, { side: THREE.DoubleSide, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  private band = raw(VS, FS, { uStays: this.turning, ...this.photo }, { side: THREE.DoubleSide, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  private worn(stays: { value: number }) { return raw(VS, FS, { uStays: stays, ...this.photo }, { side: THREE.DoubleSide, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }) }
  constructor(scene: THREE.Scene, private made: Colours) { this.root.name = 'the Bell from afar'; this.root.visible = false; scene.add(this.root) }
  /** `bells`: the plain shapes of the eight small bells, which are coloured too; `outlines`: how each true one is shaped. They wear their colours also where the true great Bell was here first. Whatever fails here leaves everything as it was without it. */
  async open(shapes: readonly string[], turns: Readonly<Record<string, Ring>>, bells: readonly THREE.Mesh[], outlines: readonly (Outline | null)[] = []) {
    const own = shapes.length === this.made.shapes.length && shapes.every((u, i) => u === this.made.shapes[i]), url = own ? this.made.colours[get().hour] : undefined, seen = own ? this.made.pictures?.[get().hour] : undefined, loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const [far, rings, colours, picture] = await Promise.all([parsed(loader, shapes[0]), parsed(loader, shapes[1]), url ? bytes(url) : null, seen ? bytes(seen).then((b) => createImageBitmap(new Blob([b], { type: 'image/jpeg' }), { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' })) : null]); if (this.over && this.landed) return
    const all: THREE.Mesh[] = [], circles: THREE.Mesh[] = []; for (const [g, l] of [[far, all], [rings, circles]] as const) { g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) l.push(o as THREE.Mesh) }) }
    this.add(all, null); for (const m of circles) { const id = nameOf(m).replace(/^.*?(ring-)/, '$1'), ring = turns[id]; this.add([m], ring ? { ring, swing: swingOf(ring) } : null) }
    this.bells = bells.map((mesh, i) => { const o = outlines[i], was = mesh.geometry; if (o) mesh.geometry = shellOf(o); return { mesh, plain: mesh.material, ...(o && { was }) } }); for (const m of [...all, ...circles]) { m.geometry.dispose(); (m.material as THREE.Material).dispose() }
    if (picture && this.made.from) this.throws(picture, this.made.from); if (colours) this.dress(new Uint8Array(colours))
  }
  /** The picture of the true Bell, as roots of its light, and from where it was taken. */
  throws(image: TexImageSource, from: readonly number[]) { const t = new THREE.Texture(image as never); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; this.photo.uPicture.value = t; this.photo.uFrom.value.fromArray(from); this.photo.uHas.value = 1 }
  /** One colour for each point, as roots of what the picture holds; the fourth byte tells whether the picture shows it. */
  dress(c: Uint8Array) {
    let at = 0; const all = [...this.parts, ...this.bells], n = all.reduce((k, p) => k + p.mesh.geometry.getAttribute('position').count, 0); if (c.length !== n * 4) throw new Error(`${c.length / 4} colours for ${n} points`)
    for (const { mesh } of all) { const k = mesh.geometry.getAttribute('position').count * 4; mesh.geometry.setAttribute('color', new THREE.BufferAttribute(c.subarray(at, at + k), 4, true)); at += k } for (const b of this.bells) { b.stays = { value: 1 }; b.mesh.material = this.worn(b.stays); b.mesh.renderOrder = 5 } this.here = !this.over; if (this.over) this.drop()
  }
  private add(l: readonly THREE.Mesh[], turns: Part['turns']) {
    const from: number[] = [], places: number[] = [], index: number[] = [], v = new THREE.Vector3()
    for (const m of l) { const p = m.geometry.getAttribute('position'), ix = m.geometry.getIndex(), first = places.length / 3; from.push(first); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); places.push(v.x, v.y, v.z) } for (let i = 0, n = ix ? ix.count : p.count; i < n; i++) index.push(first + (ix ? ix.getX(i) : i)) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(places), 3)); g.setIndex(index); g.computeBoundingSphere(); const mesh = new THREE.Mesh(g, turns ? this.band : this.skin); mesh.matrixAutoUpdate = false; mesh.renderOrder = 5; this.parts.push({ mesh, from, turns }); this.root.add(mesh)
  }
  /** Tells whether it stands in for the true Bell in this picture. `true_`: whether that one is here; `films`: whether one looks from the air; `rings`: whether the true rings are here too. On a slow line or a phone they may come after the film is over: then their light form stays over the visitor until they do, or the Bell would stand without rings for a while. */
  show(true_: boolean, films: boolean, dt: number, rings = true_): boolean {
    if (!films) this.undress(); else this.soften(dt); const lone = !films && true_ && !rings && this.here && !this.over; if (lone) this.stays.value = 0; if (this.over || (!this.here && !true_)) return false; if (true_) { const less = (v: { value: number }) => { v.value = Math.max(0, v.value - dt / FADES) }; less(this.stays); if (rings) less(this.turning); if ((!films && !lone && (this.turning.value >= 1 || this.stays.value > 0)) || !this.here || this.stays.value + this.turning.value <= 0) { this.dispose(); return false } }
    this.root.visible = films || true_; if (!this.root.visible) return false; this.skin.depthWrite = this.stays.value >= 1; this.band.depthWrite = this.turning.value >= 1; for (const { mesh, turns } of this.parts) mesh.visible = (turns ? this.turning : this.stays).value > 0; const now = Date.now() / 1000, { still } = get()
    for (const { mesh, turns } of this.parts) if (turns) { const { ring, swing } = turns, [x, y, z] = ring.at; mesh.matrix.makeRotationAxis(new THREE.Vector3(...ring.axis).normalize(), ((swing.step(now, dt, still) - ring.start) * Math.PI) / 180).premultiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z)); mesh.matrixWorldNeedsUpdate = true }
    return films
  }
  /** A small bell's shell does not go in one step when a form of its own is drawn: it is seen through until that one is seen alone. Told in every picture before whether it is to stand. */
  private soften(dt: number) { for (const { mesh, stays } of this.bells) { if (!stays) continue; if (mesh.visible) stays.value = 1; else { stays.value = Math.max(0, stays.value - dt / FADES); mesh.visible = stays.value > 0 } (mesh.material as THREE.Material).depthWrite = stays.value >= 1 } }
  /** Whether the film was over before: then nothing is dressed any more. */
  private landed = false
  private undress() { this.landed = true; for (const b of this.bells) { if (b.stays) { (b.mesh.material as THREE.Material).dispose(); b.mesh.renderOrder = 0 } b.mesh.material = b.plain; if (b.was) { b.mesh.geometry.dispose(); b.mesh.geometry = b.was } } if (this.bells.length && this.over) this.photo.uPicture.value.dispose(); this.bells = [] }
  private drop() { for (const { mesh } of this.parts) mesh.geometry.dispose(); this.parts.length = 0 }
  dispose() { this.over = true; this.here = false; this.root.removeFromParent(); this.drop(); this.skin.dispose(); this.band.dispose(); if (!this.bells.length) this.photo.uPicture.value.dispose() }
}
const nameOf = (m: THREE.Mesh) => (m.material as THREE.Material).name || m.name
