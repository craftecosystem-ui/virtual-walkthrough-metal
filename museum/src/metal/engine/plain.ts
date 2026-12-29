import * as THREE from 'three'
import { GATE_WIDE, SILL } from '../world/gong'
import { FLOORS, GONG, groundY, LAYOUT, MUSEUM, PLAN, POST, SHAFT, SLOT_BY_ID, THE_GONG, type ZoneId } from '../world/plan'
import { PIECES } from '../world/collection'
import { belongs, hidden } from '../world/belong'
import { roughOf, type Rough } from '../world/rough'
import { GIVE, HEAD, raw, type Uniforms } from './glsl'
import { rivalOf } from './thrown'
import { Swing } from './rings'
import { get } from './state'
import { MOST, Storeys } from './storeys'

export const OPEN_AIR: readonly ZoneId[] = ['link', 'chain', 'cymbals', 'carillon', 'bazaar']
const shaft = () => ({ r: SHAFT.r, wall: SHAFT.wall, low: FLOORS.fire - 1, high: FLOORS.crown - 0.4, gong: THE_GONG, stops: THE_GONG.stops.map((s) => ({ ...s })) })
/** So far from the middle the plain shaft gives way to a storey that is here: to the outer corners of its square doorways, which reach a little farther than its round wall. Two centimetres of those corners stood in the arch of every finished gate as a thin black line. */
export const TUBE_R = Math.hypot(SHAFT.r + SHAFT.wall + 0.25, GATE_WIDE / 2) + 0.02
export const theRough = (): Rough => roughOf(MUSEUM, shaft())

const VS = `${HEAD}in vec3 position;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;out vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`
/** How bright the plain metal is in the picture, in every room and under the open sky alike: before the picture's own curve. */
export const QUIET = 0.034
/** What is left of the plain shaft for whoever stands in a finished room: nothing but the dark. It is not left out, for behind it there is only the sky. */
export const NIGHT = 0.0012
/** The one look of every part of the museum that has no bake yet: a quiet dark metal. It is not lit by the room and takes no colour from it, so that no exposure makes it bright. */
const FS = `${HEAD}in vec3 vW;out vec4 o;uniform vec3 cameraPosition;uniform vec2 uGone[${MOST}];uniform float uTube;uniform float uNight;uniform vec3 uGate;${GIVE}
float rule(vec2 p){vec2 w=fwidth(p),g=abs(fract(p-.5)-.5)/max(w,1e-4);return (1.-clamp(min(g.x,g.y)-.3,0.,1.))*clamp(1.4-2.6*max(w.x,w.y),0.,1.);}
void main(){if(length(vW.xz)<uTube)for(int i=0;i<${MOST};i++)if(vW.y>uGone[i].x&&vW.y<uGone[i].y)discard;if(uTube>0.&&vW.y>uGate.x&&vW.y<uGate.y&&abs(vW.x)<3.&&abs(vW.z)>uGate.z)discard;if(uNight>.5){o=give(vec3(${NIGHT.toFixed(4)}/max(uExpo,1e-4)));return;}vec3 n=normalize(cross(dFdx(vW),dFdy(vW))),v=normalize(cameraPosition-vW);if(dot(n,v)<0.)n=-n;
vec2 p=abs(n.y)>.7?vW.xz:vec2(length(vW.xz)>1.?atan(vW.x,-vW.z)*max(length(vW.xz),1.):vW.x,vW.y);
float f=max(dot(n,v),0.),e=.7+.3*n.y+.8*pow(f,6.)+.5*pow(1.-f,4.);o=give(vec3(1.,.94,.88)*e*(1.-.35*rule(p))*${QUIET.toFixed(4)}/max(uExpo,1e-4));}`

export class Plain {
  readonly root = new THREE.Group()
  private zones = new Map<ZoneId, THREE.Mesh>()
  private spaces = new Map<ZoneId, { of: readonly string[]; places: Float32Array }[]>()
  private gone = new Set<string>()
  private tube = new Storeys()
  private heights = { value: Array.from({ length: MOST }, () => new THREE.Vector2(1, -1)) }
  private veiled: ReadonlySet<string> = new Set()
  private night = { value: 0 }
  private before = { value: new THREE.Vector3(1, -1, 0) }
  private gong = new THREE.Group()
  private outside = new THREE.Group()
  private post = new THREE.Mesh()
  private gates: { mesh: THREE.Mesh; id: string | null; y: number }[] = []
  private bells = new Map<string, THREE.Mesh>()
  private rings: { mesh: THREE.Mesh; axis: THREE.Vector3; swing: Swing }[] = []
  private shell: THREE.Mesh[] = []
  /** While the light form of the great Bell is seen from the air nothing plain is drawn but the small bells, in their colours. */
  afar = false
  get small() { return [...this.bells.values()] }
  constructor(scene: THREE.Scene, private u: Uniforms, rough: Rough) {
    this.root.name = 'plain'; scene.add(this.root)
    const zoneOf = new Map<string, ZoneId>([...LAYOUT.rooms.map((r) => [r.id, r.zone] as const), ...MUSEUM.spaces.map((s) => [s.id, s.zone] as const), ['solid', 'cymbals'], ['shaft', 'gong']]), parts = this.spaces
    rough.of.forEach((id, i) => { const z = zoneOf.get(id) ?? 'gong', a = rough.from[i] * 9, b = (rough.from[i + 1] ?? rough.places.length / 9) * 9, l = parts.get(z) ?? []; const places = rough.places.subarray(a, b); l.push({ of: belongs(id, places), places }); parts.set(z, l) })
    for (const z of parts.keys()) { const m = new THREE.Mesh(this.shape(z), this.skin(z === 'gong', z === 'gong', z)); m.name = `plain ${z}`; m.matrixAutoUpdate = false; this.zones.set(z, m); this.root.add(m) }
    for (const [z, m] of this.zones) m.add(this.stands(z))
    this.makeGong(); this.makeOutside(); this.root.add(this.gong, this.outside)
  }
  private shape(z: ZoneId) { const l = (this.spaces.get(z) ?? []).filter((s) => !hidden(s.of, this.gone, this.veiled)), all = new Float32Array(l.reduce((n, s) => n + s.places.length, 0)); let o = 0; for (const s of l) { all.set(s.places, o); o += s.places.length } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(all, 3)); g.computeBoundingSphere(); return g }
  private skin(tube = false, shaft = tube, room = '') { return raw(VS, FS, { ...this.u, uRival: rivalOf(room), uGone: this.heights, uGate: this.before, uTube: { value: tube ? TUBE_R : 0 }, uNight: shaft ? this.night : { value: 0 } }, { side: THREE.DoubleSide }) }
  private lathe(points: [number, number][], from = 0, turn = Math.PI * 2, n = 96) { return new THREE.Mesh(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-3), y)), n, from, turn), this.skin()) }
  private stands(z: ZoneId) {
    const g = this.posts(z), m = new THREE.Mesh(g, this.skin()); m.name = `stands ${z}`; m.matrixAutoUpdate = false; return m
  }
  private posts(z: ZoneId) {
    const parts: number[] = [], box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed().getAttribute('position'), v = new THREE.Vector3()
    for (const p of PIECES) { const s = SLOT_BY_ID[p.slot]; if (s?.zone !== z || this.gone.has(s.room) || this.veiled.has(s.room)) continue; const foot = groundY(s.x, s.z, s.y), h = s.y - foot, w = Math.max(0.36, s.r * 1.1), a = (s.yaw * Math.PI) / 180; if (h < 0.03) continue; for (let i = 0; i < box.count; i++) { v.fromBufferAttribute(box, i).multiply(new THREE.Vector3(w, h, w)).applyAxisAngle(UP, -a); parts.push(v.x + s.x, v.y + foot + h / 2, v.z + s.z) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(parts), 3)); return g
  }
  private makeGong() {
    const G = GONG, gate = (r: number) => Math.asin(GATE_WIDE / 2 / r)
    this.gong.add(this.lathe([[G.hole, 0], [G.edge, 0], [G.edge, -0.35], [G.hole, -0.35], [G.hole, 0]]), this.lathe([[G.table, 0], [G.table, G.tableHigh], [G.hole, G.tableHigh]]))
    const r = G.walkTo + 0.2, a = gate(r); for (const side of [0, 1]) this.gong.add(this.lathe([[r, 0], [r, G.rim]], side * Math.PI + a, Math.PI - 2 * a))
    const panel = (r0: number, shaft = false) => new THREE.Mesh(new THREE.BoxGeometry(GATE_WIDE, G.rim, 0.06).translate(0, G.rim / 2, r0), this.skin(false, shaft))
    for (const s of [-1, 1]) { const m = panel(s * r); this.gong.add(m); this.gates.push({ mesh: m, id: null, y: 0 }) }
    for (const stop of THE_GONG.stops) for (const s of [-1, 1]) { const m = panel(s * SILL.wall, true); m.position.y = stop.y; this.root.add(m); this.gates.push({ mesh: m, id: stop.id, y: stop.y }) }
    this.post = this.lathe([[POST.r, POST.from], [POST.r, POST.head]], 0, Math.PI * 2, 24); this.post.material = this.skin(true); this.root.add(this.post)
  }
  private makeOutside() {
    const p = PLAN.profile.map(([y, r]): [number, number] => [r, y]); this.shell.push(this.lathe(p, 0, Math.PI * 2, 160), this.lathe(p.map(([r, y]): [number, number] => [r - 0.8, y]).reverse(), 0, Math.PI * 2, 96)); this.outside.add(...this.shell)
    for (const b of PLAN.bells) { const n = 24, wall: [number, number][] = [...Array(n + 1)].map((_, i) => { const t = i / n; return [12.4 * Math.cos(t * Math.PI * 0.5) ** 0.45 + 0.4, b.lip + t * (b.high - b.lip)] }), m = this.lathe(wall, 0, Math.PI * 2, 64); m.position.set(b.centre[0], 0, b.centre[1]); this.bells.set(b.id, m); this.outside.add(m) }
    PLAN.orbits.forEach((o, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(o.r, 0.9, 6, 220).rotateX(Math.PI / 2), this.skin()); m.position.y = PLAN.sphere.y; this.outside.add(m); this.rings.push({ mesh: m, axis: o.axis === 'north-south' ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(1, 0, 0), swing: new Swing({ degrees: 16 / o.r, swing: [o.low, o.high], start: STARTS[i % 7] }) }) })
  }
  cover(ids: Iterable<string>, on = true) { const all = [...ids]; for (const id of all) { if (on) this.gone.add(id); else this.gone.delete(id) } this.again(all) }
  /** One storey of the shaft is here, or has gone: the plain shaft gives way to it, as high as it reaches. */
  storey(room: string, low: number, high: number, on = true) {
    if (on) this.tube.put(room, low, high); else this.tube.take(room); const l = this.tube.bands; if (l.length > MOST) throw new Error('more storeys than the plain shaft can give way to')
    this.heights.value.forEach((v, i) => (l[i] ? v.set(l[i][0], l[i][1]) : v.set(1, -1))); const whole = this.tube.whole(FLOORS.fire, FLOORS.crown - 0.4); if (whole !== this.gone.has('shaft')) this.cover(['shaft'], whole)
  }
  /** The heights of the shaft whose storeys are not here: dark for whoever stands in a finished room, plain metal for everybody else. */
  dim(on: boolean) { this.night.value = on ? 1 : 0 }
  /** Told by the closed gate somebody stands before: between these heights nothing of the plain shaft is drawn on his side of the leaves, `r` metres from the middle. */
  gate(at: { low: number; high: number; r: number } | null) { if (at) this.before.value.set(at.low, at.high, at.r); else this.before.value.set(1, -1, 0) }
  /** Rooms whose plain walls would stand in front of a piece that stands in for them. Told anew for every picture; built anew only when it changes. */
  veil(ids: ReadonlySet<string>) { const was = this.veiled, turned = [...new Set([...was, ...ids])].filter((id) => was.has(id) !== ids.has(id)); if (!turned.length) return; this.veiled = new Set(ids); this.again(turned) }
  private away(id: string) { return this.gone.has(id) || this.veiled.has(id) }
  private kept: ReadonlySet<string> | null = null
  /** In the open air: the small bells that have no form of their own on the screen yet. Their shells stand, and no others, whether or not a finished room is about. `null`: as everywhere else. */
  shells(ids: ReadonlySet<string> | null) { if (!ids && !this.kept) return; this.kept = ids; this.domes() }
  private domes() { for (const [id, m] of this.bells) m.visible = this.kept ? this.kept.has(id) : !this.gone.has(id) && !this.veiled.has(id) }
  private again(ids: readonly string[]) {
    const touched = new Set<ZoneId>(); for (const id of ids) for (const [z, l] of this.spaces) if (l.some((s) => s.of.includes(id))) touched.add(z)
    for (const z of touched) { const m = this.zones.get(z); if (!m) continue; m.geometry.dispose(); m.geometry = this.shape(z); const s = m.children[0] as THREE.Mesh; s.geometry.dispose(); s.geometry = this.posts(z) }
    this.domes()
  }
  show(zone: ZoneId, sees: readonly ZoneId[], dt: number) {
    /* Out in the finished open air no plain room may be seen, not even through a window or a door. */ const air = OPEN_AIR.includes(zone), done = this.afar || (air && this.gone.has('chain')); for (const [z, m] of this.zones) m.visible = !done && (sees.includes(z) || (air && !['lamps', 'images', 'steps', 'dancer'].includes(z)))
    this.outside.visible = air || sees.includes('chain'); this.gong.position.y = THE_GONG.y; this.gong.visible = !done && sees.includes('gong') && !this.away('gong'); this.post.visible = !done && !this.away('shaft')
    for (const g of this.gates) { const open = g.id ? THE_GONG.gateAt(g.id) : THE_GONG.leaf; g.mesh.position.y = g.y - open * (GONG.rim + 0.08); g.mesh.visible = !done && open < 0.98 && sees.includes('gong') && !(g.id ? this.away('shaft') || this.tube.holds(g.y + 0.5) : this.away('gong')) }
    const whole = this.afar || this.gone.has('chain'), { still } = get(), now = Date.now() / 1000; for (const m of this.shell) m.visible = !whole; for (const r of this.rings) { r.mesh.visible = !whole; if (!whole) r.mesh.quaternion.setFromAxisAngle(r.axis, r.swing.step(now, dt, still) * RAD) }
  }
  dispose() { this.root.removeFromParent(); this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose() } }) }
}
const STARTS = [-8, -76, -40, -71, -46, -66, -52], RAD = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0)
