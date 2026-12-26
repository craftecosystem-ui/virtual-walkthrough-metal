import * as THREE from 'three'
import { GATE_WIDE, SILL } from '../world/gong'
import { FLOORS, GONG, groundY, LAYOUT, MUSEUM, PLAN, POST, SHAFT, SLOT_BY_ID, THE_GONG, type ZoneId } from '../world/plan'
import { PIECES } from '../world/collection'
import { belongs, hidden } from '../world/belong'
import { roughOf, type Rough } from '../world/rough'
import { GIVE, HEAD, raw, type Uniforms } from './glsl'
import { Swing } from './rings'
import { get } from './state'
import { MOST, Storeys } from './storeys'

export const OPEN_AIR: readonly ZoneId[] = ['link', 'chain', 'cymbals']
const shaft = () => ({ r: SHAFT.r, wall: SHAFT.wall, low: FLOORS.fire - 1, high: FLOORS.crown - 0.4, gong: THE_GONG, stops: THE_GONG.stops.map((s) => ({ ...s })) })
export const theRough = (): Rough => roughOf(MUSEUM, shaft())

const VS = `${HEAD}in vec3 position;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;out vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`
const FS = `${HEAD}in vec3 vW;out vec4 o;uniform vec3 cameraPosition;uniform vec3 uCol;uniform float uOpen;uniform vec2 uGone[${MOST}];uniform float uTube;uniform vec3 uSun;${GIVE}
float rule(vec2 p){vec2 w=fwidth(p),g=abs(fract(p-.5)-.5)/max(w,1e-4);return (1.-clamp(min(g.x,g.y)-.3,0.,1.))*clamp(1.4-2.6*max(w.x,w.y),0.,1.);}
void main(){if(length(vW.xz)<uTube)for(int i=0;i<${MOST};i++)if(vW.y>uGone[i].x&&vW.y<uGone[i].y)discard;vec3 n=normalize(cross(dFdx(vW),dFdy(vW))),v=cameraPosition-vW;float d=length(v);v/=d;if(dot(n,v)<0.)n=-n;
bool flat_=abs(n.y)>.7;vec2 p=flat_?vW.xz:vec2(length(vW.xz)>1.?atan(vW.x,-vW.z)*max(length(vW.xz),1.):vW.x,vW.y);
vec3 amb=mix(vec3(.055,.05,.06),vec3(.17,.17,.23),n.y*.5+.5)*mix(.75,1.5,uOpen);vec3 e=amb+vec3(1.3,.6,.25)*max(dot(n,uSun),0.)*uOpen*.8+vec3(.30,.22,.13)*(1.-uOpen)*(.55+.45*n.y);
e+=vec3(.42,.36,.28)*max(dot(n,v),0.)/(1.+d*d*.035);o=give(uCol*e*(1.-.35*rule(p)));}`

const HUE: Partial<Record<ZoneId, number>> = { link: 0x8f8b86, chain: 0x7a7570, cymbals: 0xb48a4a, round: 0x6f6a72, copper: 0xb0694a, bronze: 0x96734a, brass: 0xc0a052, thread: 0x9a8f62, iron: 0x6d7076, bidri: 0x4c4f58, silver: 0xb4b9bf, gold: 0xc9a03e, gong: 0xb08d4e, treasury: 0x5d6b66, drawers: 0x665d6b, lamps: 0xa77f4c, images: 0x87726a, steps: 0x7d7468, dancer: 0xa99c86 }

export class Plain {
  readonly root = new THREE.Group()
  private zones = new Map<ZoneId, THREE.Mesh>()
  private spaces = new Map<ZoneId, { of: readonly string[]; places: Float32Array }[]>()
  private gone = new Set<string>()
  private tube = new Storeys()
  private heights = { value: Array.from({ length: MOST }, () => new THREE.Vector2(1, -1)) }
  private veiled: ReadonlySet<string> = new Set()
  private gong = new THREE.Group()
  private outside = new THREE.Group()
  private post = new THREE.Mesh()
  private gates: { mesh: THREE.Mesh; id: string | null; y: number }[] = []
  private bells = new Map<string, THREE.Mesh>()
  private rings: { mesh: THREE.Mesh; axis: THREE.Vector3; swing: Swing }[] = []
  private shell: THREE.Mesh[] = []
  constructor(scene: THREE.Scene, private u: Uniforms, rough: Rough) {
    this.root.name = 'plain'; scene.add(this.root)
    const zoneOf = new Map<string, ZoneId>([...LAYOUT.rooms.map((r) => [r.id, r.zone] as const), ...MUSEUM.spaces.map((s) => [s.id, s.zone] as const), ['solid', 'cymbals'], ['shaft', 'gong']]), parts = this.spaces
    rough.of.forEach((id, i) => { const z = zoneOf.get(id) ?? 'gong', a = rough.from[i] * 9, b = (rough.from[i + 1] ?? rough.places.length / 9) * 9, l = parts.get(z) ?? []; const places = rough.places.subarray(a, b); l.push({ of: belongs(id, places), places }); parts.set(z, l) })
    for (const z of parts.keys()) { const m = new THREE.Mesh(this.shape(z), this.skin(HUE[z] ?? 0x888888, OPEN_AIR.includes(z) ? 1 : 0, z === 'gong')); m.name = `plain ${z}`; m.matrixAutoUpdate = false; this.zones.set(z, m); this.root.add(m) }
    for (const [z, m] of this.zones) m.add(this.stands(z))
    this.makeGong(); this.makeOutside(); this.root.add(this.gong, this.outside)
  }
  private shape(z: ZoneId) { const l = (this.spaces.get(z) ?? []).filter((s) => !hidden(s.of, this.gone, this.veiled)), all = new Float32Array(l.reduce((n, s) => n + s.places.length, 0)); let o = 0; for (const s of l) { all.set(s.places, o); o += s.places.length } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(all, 3)); g.computeBoundingSphere(); return g }
  private skin(colour: number, open: number, tube = false) { const c = new THREE.Color(colour); return raw(VS, FS, { ...this.u, uGone: this.heights, uTube: { value: tube ? SHAFT.r + SHAFT.wall + 0.3 : 0 }, uCol: { value: new THREE.Vector3(c.r, c.g, c.b) }, uOpen: { value: open } }, { side: THREE.DoubleSide }) }
  private lathe(points: [number, number][], colour: number, open = 0, from = 0, turn = Math.PI * 2, n = 96) { return new THREE.Mesh(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-3), y)), n, from, turn), this.skin(colour, open)) }
  private stands(z: ZoneId) {
    const g = this.posts(z), m = new THREE.Mesh(g, this.skin(0xd8d0c4, 0)); m.name = `stands ${z}`; m.matrixAutoUpdate = false; return m
  }
  private posts(z: ZoneId) {
    const parts: number[] = [], box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed().getAttribute('position'), v = new THREE.Vector3()
    for (const p of PIECES) { const s = SLOT_BY_ID[p.slot]; if (s?.zone !== z || this.gone.has(s.room) || this.veiled.has(s.room)) continue; const foot = groundY(s.x, s.z, s.y), h = s.y - foot, w = Math.max(0.36, s.r * 1.1), a = (s.yaw * Math.PI) / 180; if (h < 0.03) continue; for (let i = 0; i < box.count; i++) { v.fromBufferAttribute(box, i).multiply(new THREE.Vector3(w, h, w)).applyAxisAngle(UP, -a); parts.push(v.x + s.x, v.y + foot + h / 2, v.z + s.z) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(parts), 3)); return g
  }
  private makeGong() {
    const G = GONG, gate = (r: number) => Math.asin(GATE_WIDE / 2 / r)
    this.gong.add(this.lathe([[G.hole, 0], [G.edge, 0], [G.edge, -0.35], [G.hole, -0.35], [G.hole, 0]], 0xb08d4e), this.lathe([[G.table, 0], [G.table, G.tableHigh], [G.hole, G.tableHigh]], 0xcdbb95))
    const r = G.walkTo + 0.2, a = gate(r); for (const side of [0, 1]) this.gong.add(this.lathe([[r, 0], [r, G.rim]], 0x8f7038, 0, side * Math.PI + a, Math.PI - 2 * a))
    const panel = (r0: number) => new THREE.Mesh(new THREE.BoxGeometry(GATE_WIDE, G.rim, 0.06).translate(0, G.rim / 2, r0), this.skin(0xd9b65c, 0))
    for (const s of [-1, 1]) { const m = panel(s * r); this.gong.add(m); this.gates.push({ mesh: m, id: null, y: 0 }) }
    for (const stop of THE_GONG.stops) for (const s of [-1, 1]) { const m = panel(s * SILL.wall); m.position.y = stop.y; this.root.add(m); this.gates.push({ mesh: m, id: stop.id, y: stop.y }) }
    this.post = this.lathe([[POST.r, POST.from], [POST.r, POST.head]], 0x7d6a44, 0, 0, Math.PI * 2, 24); this.post.material = this.skin(0x7d6a44, 0, true); this.root.add(this.post)
  }
  private makeOutside() {
    const p = PLAN.profile.map(([y, r]): [number, number] => [r, y]); this.shell.push(this.lathe(p, 0x9b7a48, 1, 0, Math.PI * 2, 160), this.lathe(p.map(([r, y]): [number, number] => [r - 0.8, y]).reverse(), 0x8a6a40, 0, 0, Math.PI * 2, 96)); this.outside.add(...this.shell)
    for (const b of PLAN.bells) { const n = 24, wall: [number, number][] = [...Array(n + 1)].map((_, i) => { const t = i / n; return [12.4 * Math.cos(t * Math.PI * 0.5) ** 0.45 + 0.4, b.lip + t * (b.high - b.lip)] }), m = this.lathe(wall, HUE[b.id as ZoneId] ?? 0x888888, 1, 0, Math.PI * 2, 64); m.position.set(b.centre[0], 0, b.centre[1]); this.bells.set(b.id, m); this.outside.add(m) }
    PLAN.orbits.forEach((o, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(o.r, 0.9, 6, 220).rotateX(Math.PI / 2), this.skin([0xb0694a, 0xc0a052, 0x6d7076, 0x96734a, 0xb4b9bf, 0x4c4f58, 0xc9a03e][i % 7], 1)); m.position.y = PLAN.sphere.y; this.outside.add(m); this.rings.push({ mesh: m, axis: o.axis === 'north-south' ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(1, 0, 0), swing: new Swing({ degrees: 16 / o.r, swing: [o.low, o.high], start: STARTS[i % 7] }) }) })
  }
  cover(ids: Iterable<string>, on = true) { const all = [...ids]; for (const id of all) { if (on) this.gone.add(id); else this.gone.delete(id) } this.again(all) }
  /** One storey of the shaft is here, or has gone: the plain shaft gives way to it, as high as it reaches. */
  storey(room: string, low: number, high: number, on = true) {
    if (on) this.tube.put(room, low, high); else this.tube.take(room); const l = this.tube.bands; if (l.length > MOST) throw new Error('more storeys than the plain shaft can give way to')
    this.heights.value.forEach((v, i) => (l[i] ? v.set(l[i][0], l[i][1]) : v.set(1, -1))); const whole = this.tube.whole(FLOORS.fire, FLOORS.crown - 0.4); if (whole !== this.gone.has('shaft')) this.cover(['shaft'], whole)
  }
  /** Rooms whose plain walls would stand in front of a piece that stands in for them. Told anew for every picture; built anew only when it changes. */
  veil(ids: ReadonlySet<string>) { const was = this.veiled, turned = [...new Set([...was, ...ids])].filter((id) => was.has(id) !== ids.has(id)); if (!turned.length) return; this.veiled = new Set(ids); this.again(turned) }
  private again(ids: readonly string[]) {
    const touched = new Set<ZoneId>(); for (const id of ids) for (const [z, l] of this.spaces) if (l.some((s) => s.of.includes(id))) touched.add(z)
    for (const z of touched) { const m = this.zones.get(z); if (!m) continue; m.geometry.dispose(); m.geometry = this.shape(z); const s = m.children[0] as THREE.Mesh; s.geometry.dispose(); s.geometry = this.posts(z) }
    for (const [id, m] of this.bells) m.visible = !this.gone.has(id) && !this.veiled.has(id)
  }
  show(zone: ZoneId, sees: readonly ZoneId[], dt: number) {
    /* Out in the finished open air no plain room may be seen, not even through a window or a door. */ const air = OPEN_AIR.includes(zone), done = air && this.gone.has('chain'); for (const [z, m] of this.zones) m.visible = !done && (sees.includes(z) || (air && !['lamps', 'images', 'steps', 'dancer'].includes(z)))
    this.outside.visible = air || sees.includes('chain'); this.gong.position.y = THE_GONG.y; this.gong.visible = !done && sees.includes('gong') && !this.gone.has('gong'); this.post.visible = !done && !this.gone.has('shaft')
    for (const g of this.gates) { const open = g.id ? THE_GONG.gateAt(g.id) : THE_GONG.state === 'moving' ? 0 : THE_GONG.gate; g.mesh.position.y = g.y - open * (GONG.rim + 0.08); g.mesh.visible = !done && open < 0.98 && sees.includes('gong') && !(g.id ? this.gone.has('shaft') || this.tube.holds(g.y + 0.5) : this.gone.has('gong')) }
    const whole = this.gone.has('chain'), { hour, still } = get(), now = Date.now() / 1000; for (const m of this.shell) m.visible = !whole; for (const r of this.rings) { r.mesh.visible = !whole; if (!whole) r.mesh.quaternion.setFromAxisAngle(r.axis, r.swing.step(now, dt, hour === 'night', still) * RAD) }
  }
  dispose() { this.root.removeFromParent(); this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose() } }) }
}
const STARTS = [-8, -76, -40, -71, -46, -66, -52], RAD = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0)
