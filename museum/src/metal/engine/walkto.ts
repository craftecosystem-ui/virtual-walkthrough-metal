import * as THREE from 'three'
import { setting } from '../sutradhar/lines'
import { machinesShown, pressOf, stationsShown } from '../sutradhar/shown'
import { bellOn, CARILLON, middleOf } from '../world/carillon'
import { MACHINE_TOP } from '../world/machines'
import { GONG, groundY, poolAt, POOLS, THE_GONG } from '../world/plan'
import { WIDEST } from '../world/stand'
import { plainId } from '../world/twins'
import { strikerOn } from '../world/figures'
import { sounderOn, SOUNDERS } from '../world/voice'
import { struck } from './carillon'
import { ringDue } from './voice'
import type { Ware } from '../market/wares'
import type { Engine } from './engine'
import { HEAD } from './glsl'
import type { Placed } from './works'

const V = THREE.Vector3
export type Aim =
  | { k: 'work'; id: string; far: boolean; of?: Placed }
  | { k: 'station'; id: string }
  | { k: 'ware'; ware: Ware }
  | { k: 'gong' }
  | { k: 'chime'; n: number }
  | { k: 'sounder'; i: number }
  | { k: 'striker'; n: number }
  | { k: 'floor'; p: THREE.Vector3; n: THREE.Vector3; wet: boolean }
const ray = new THREE.Raycaster(), face = new V(), DEEP = 90

function cylinder(o: THREE.Vector3, d: THREE.Vector3, x: number, z: number, r: number, y0: number, y1: number): number {
  const px = o.x - x, pz = o.z - z, a = d.x * d.x + d.z * d.z, b = px * d.x + pz * d.z, c = px * px + pz * pz - r * r
  const top = d.y < 0 && o.y > y1 ? (y1 - o.y) / d.y : Infinity; if (top < Infinity && Math.hypot(px + d.x * top, pz + d.z * top) <= r) return top
  const q = b * b - a * c; if (a < 1e-9 || q < 0) return Infinity; const t = (-b - Math.sqrt(q)) / a, y = o.y + d.y * t; return t > 0 && y >= y0 && y <= y1 ? t : Infinity
}
/** Where a work is as it is drawn: beside its place where the stand holds it so. */
const at = (q: Placed) => q.mid ?? q.slot
/** An enlargement answers with the name of its work, and says that it is the one that is meant. */
const works = (q: Placed, far: boolean): Aim => ({ k: 'work', id: plainId(q.piece.id), far, ...(q.root?.name.endsWith('*') ? { of: q } : {}) })
/** Met far from its middle: such a one is opened from where one stands. */
function aside(q: Placed, o: THREE.Vector3, d: THREE.Vector3) { const dx = at(q).x - o.x, dz = at(q).z - o.z, l = Math.hypot(d.x, d.z) || 1; return Math.abs(dx * d.z - dz * d.x) / l > q.radius * 1.5 + 0.3 || dx * d.x + dz * d.z < 0 }
export function aimAt(e: Engine, ndc: THREE.Vector2): Aim | null {
  const c = e.visitor.body?.c; if (!c) return null
  ray.setFromCamera(ndc, e.camera); const { origin: o, direction: d } = ray.ray, body = c.cast(o, d, DEEP, face), up = face.y > 0.6
  const met = e.strike(ray.ray, body), wall = met && met.t > body ? met.t + 0.05 : body, over = met?.q ?? e.pick(ndc, Math.min(40, body + 0.3)), g = e.pickCase(o.toArray(), d.toArray())
  // the glass of a case means what lies in it, but from further off one looks through it at the work behind
  const past = !!met?.form && !!g && g.t > 3 && met.q.slot.id !== g.q.slot.id, q = !past && over && g && (over.slot.id === g.q.slot.id || g.t * Math.hypot(d.x, d.z) < Math.hypot(at(over).x - o.x, at(over).z - o.z) - over.radius) ? null : over
  const b = bellOn(o.toArray(), d.toArray()); if (b && b.t < wall + 0.4 && !(q && Math.hypot(at(q).x - o.x, at(q).z - o.z) < b.t * Math.hypot(d.x, d.z) - 1)) return { k: 'chime', n: b.i + 1 }
  const big = sounderOn(o.toArray(), d.toArray()), first = big && big.t < wall + 1.3 && !(g && g.t < big.t) && !(q && Math.hypot(at(q).x - o.x, at(q).z - o.z) < big.t * Math.hypot(d.x, d.z) - 0.6); if (first) return { k: 'sounder', i: big.i }
  const s = strikerOn(o.toArray(), d.toArray()); if (s && s.t < wall + 0.3 && !(q && Math.hypot(at(q).x - o.x, at(q).z - o.z) < s.t * Math.hypot(d.x, d.z) - 0.6)) return { k: 'striker', n: s.n }
  // the form itself is struck and nothing drawn stands before it, whatever the round stands of its neighbours reach over
  if (met?.form && (past || !g || met.q.slot.id === g.q.slot.id) && pressOf(plainId(met.q.piece.id)) !== 'none' && e.house.clearTo(ray.ray, met.t - 0.05)) return works(met.q, aside(met.q, o, d))
  if (q && pressOf(plainId(q.piece.id)) !== 'none') {
    const dx = at(q).x - o.x, dz = at(q).z - o.z, l = Math.hypot(d.x, d.z) || 1, far = aside(q, o, d)
    if (far ? true : Math.hypot(dx, dz) - q.radius * 1.3 < wall * l + 0.3) return works(q, far)
  }
  // the wares lie on a table whose rough form in the body of the museum reaches over them
  const ware = stationsShown().some((s) => s.id === 'market') ? e.stall.aim(ray.ray) : null; if (ware && ware.t < wall + 1.3) return { k: 'ware', ware: ware.ware }
  let best = Math.min(wall + 0.05, DEEP), hit: Aim | null = null
  if (g && g.t < best) { best = g.t; hit = works(g.q, false) }
  // the floor under a stand and its rounds are asked for only where the ray comes near it: for all of them it took longer than a whole picture may
  const flat = Math.hypot(d.x, d.z) || 1, beyond = (s: Placed) => { const dx = s.slot.x - o.x, dz = s.slot.z - o.z, r = Math.max(WIDEST * 1.2, s.slot.r * 2, s.radius) + (s.foot ? Math.abs(s.foot[0]) + s.foot[2] : 0) + 1; return Math.abs(dx * d.z - dz * d.x) / flat > r || (dx * d.x + dz * d.z) / flat < -r }
  for (const s of e.placed.values()) { if (beyond(s) || pressOf(plainId(s.piece.id)) === 'none') continue; const y = groundY(s.slot.x, s.slot.z, s.slot.y); for (const f of e.floorOf(s)) { const t = cylinder(o, d, f.x, f.z, f.r / 1.15, y, s.slot.y); if (t < best) { best = t; hit = { k: 'work', id: plainId(s.piece.id), far: false } } } }
  for (const s of stationsShown()) { const t = cylinder(o, d, s.x, s.z, s.r, s.y, s.y + (s.kind === 'making' ? 1.7 : 1.25)); if (t < best && Math.abs(s.x - o.x) + Math.abs(s.z - o.z) < 60) { best = t; hit = { k: 'station', id: s.id } } }
  for (const m of machinesShown()) { const t = cylinder(o, d, m.x, m.z, m.r / 1.15, m.y, m.y + MACHINE_TOP); if (t < best && Math.abs(m.x - o.x) + Math.abs(m.z - o.z) < 60) { best = t; hit = { k: 'station', id: m.id } } }
  const v = e.visitor.pos, away = Math.hypot(v.x, v.z)
  if (Math.abs(v.y - THE_GONG.y) < 1.5 && away < GONG.table + 3) { const t = cylinder(o, d, 0, 0, GONG.table, THE_GONG.y, THE_GONG.y + GONG.tableHigh); if (t < best) hit = { k: 'gong' } }
  if (hit) return hit
  if (d.y < 0) for (const w of POOLS) { const t = (w.y - o.y) / d.y; if (o.y > w.y && t < body && t < DEEP) { const p = o.clone().addScaledVector(d, t); if (poolAt(p.x, p.z, p.y) === w) return { k: 'floor', p, n: new V(0, 1, 0), wet: true } } }
  if (body === Infinity || !up) return null
  const p = o.clone().addScaledVector(d, body), w = poolAt(p.x, p.z, p.y); return { k: 'floor', p, n: face.clone(), wet: !!w && p.y < w.y }
}

const VS = `${HEAD}in vec3 position;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform vec3 cameraPosition;uniform vec3 uAt;uniform vec3 uN;uniform vec4 uK;uniform float uLight;out vec2 vP;
void main(){if(uK.x+uK.y+uK.z<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
vec3 t=normalize(cross(uN,vec3(0.,0.,1.)+uN.zxy*.01)),b=cross(t,uN);float far=distance(cameraPosition,uAt),s=uLight>0.?uLight:clamp(far/9.,1.,2.4);vP=position.xy*1.15;
vec4 v=viewMatrix*vec4(uAt+(t*vP.x+b*vP.y)*s,1.);float l=length(v.xyz);v.xyz*=1.-min(.25,.08+.02*l)/max(l,.3); // a little nearer the eye, along the line of sight: it stays where it is in the picture and never sinks into uneven stone
gl_Position=projectionMatrix*v;}`
const FS = `${HEAD}in vec2 vP;out vec4 o;uniform vec4 uK;uniform float uExpo;uniform float uLight;
float band(float r,float at,float half_,float w){float h=max(half_,w*.75);return (1.-smoothstep(h-w*.2,h+w,abs(r-at)))*min(1.,.35+half_/h);}
void main(){float r=length(vP),w=max(fwidth(r),1e-4);if(r>1.15)discard;
float a=band(r,.2175,.0175,w)*uK.x,dark=(1.-smoothstep(.01,.085,abs(r-.2175)))*uK.x*.55; // a dark edge either side, so that it shows on sunlit marble too
float k1=uK.w,k2=clamp(uK.w*1.35-.35,0.,1.);vec2 e=1.-(1.-vec2(k1,k2))*(1.-vec2(k1,k2));
float f1=(1.-k1)*(1.-k1)*uK.y;a+=band(r,mix(.2,1.05,e.x),mix(.022,.006,k1),w)*f1;dark+=(1.-smoothstep(.0,.07,abs(r-mix(.2,1.05,e.x))))*f1*.45;if(k2>0.)a+=band(r,mix(.2,.72,e.y),mix(.018,.005,k2),w)*(1.-k2)*(1.-k2)*.7*uK.y;
a+=(1.-smoothstep(.0,.2,r))*.22*(1.-k1)*uK.y;
vec2 q=abs(vec2(vP.x+vP.y,vP.x-vP.y))*.7071;float x=min(max(q.x,q.y-.12),max(q.y,q.x-.12));a+=(1.-smoothstep(.016-w*.3,.016+w,x))*uK.z;dark+=(1.-smoothstep(.0,.06,x))*uK.z*.45;
a=min(a,1.);dark=min(dark,1.);vec3 c=mix(vec3(1.,.955,.87),vec3(1.,.42,.24),clamp(uK.z,0.,1.));
vec3 g=c*a*1.05;o=vec4(g/(1.+max(g.r,max(g.g,g.b))),min(.95,a*.9+dark*(1.-a)));
if(uLight>0.)o=vec4(vec3(1.,.7,.34)*a*.6,dark*.2);}` // on metal it is light and no paint: added to what lies under it

class Ring {
  readonly at = new V()
  readonly n = new V(0, 1, 0)
  readonly k = new THREE.Vector4()
  /** Above 0: a ring of warm light on metal, so many times as large. */
  readonly light = { value: 0 }
  constructor(e: Engine, expo: THREE.IUniform) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { uAt: { value: this.at }, uN: { value: this.n }, uK: { value: this.k }, uExpo: expo, uLight: this.light }, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, depthWrite: false, side: THREE.DoubleSide }))
    m.frustumCulled = false; m.renderOrder = 19; m.name = 'marks' ; e.scene.add(m)
  }
}
const RIPPLE = 1.1
export class FloorMarks {
  private expo = { value: 1 }
  private over: Ring
  private goal: Ring
  private nay: Ring
  private rung: Ring
  private heard = struck.strokes
  private since2 = 9
  private want = 0
  private since = 9
  private refused = 9
  private going = false
  veiled = false
  constructor(private e: Engine) { this.over = new Ring(e, this.expo); this.goal = new Ring(e, this.expo); this.nay = new Ring(e, this.expo); this.rung = new Ring(e, this.expo) }
  hover(p: THREE.Vector3 | null, n?: THREE.Vector3) { this.want = p ? 0.55 : 0; if (p && n) { this.over.at.copy(p); this.over.n.copy(n) } }
  go(p: { x: number; y: number; z: number }, n?: THREE.Vector3) { this.goal.at.set(p.x, p.y, p.z); if (n) this.goal.n.copy(n); else this.goal.n.set(0, 1, 0); this.since = 0; this.going = true }
  shift(p: { x: number; y: number; z: number }) { this.goal.at.set(p.x, p.y, p.z); this.goal.n.set(0, 1, 0) }
  no(p: THREE.Vector3, n: THREE.Vector3) { this.nay.at.copy(p); this.nay.n.copy(n); this.refused = 0 }
  end() { this.going = false }
  clear() { this.end(); this.want = 0; this.since = this.refused = this.since2 = 9; for (const r of [this.over, this.goal, this.nay, this.rung]) r.k.set(0, 0, 0, 1) }
  get showing() { return { over: this.over.k.x, goal: this.goal.k.x, ripple: this.since / RIPPLE, no: this.nay.k.z, at: this.goal.at.toArray() } }
  /** A ring of light runs out from the bell that was struck, turned to who looks. */
  private ringAt(i: number) { const r = this.rung; r.at.fromArray(middleOf(i)); r.n.copy(this.e.camera.position).sub(r.at).normalize(); r.at.addScaledVector(r.n, CARILLON[i].across * 0.55); r.light.value = 0; this.since2 = 0 }
  /** And from a gong or a great horn, flat before its face. */
  private ringOn(i: number) { const r = this.rung; r.n.fromArray(SOUNDERS[i].face); r.at.fromArray(SOUNDERS[i].at).addScaledVector(r.n, 0.35); r.light.value = SOUNDERS[i].r / 1.1; this.since2 = 0 }
  update(dt: number) {
    this.expo.value = Math.max(0.05, this.e.expo); this.since += dt; this.refused += dt; this.since2 += dt; if (struck.strokes !== this.heard) { this.heard = struck.strokes; this.ringAt(struck.i) } const due = ringDue(); if (due !== null) this.ringOn(due); if (this.veiled) { for (const r of [this.over, this.goal, this.nay, this.rung]) r.k.set(0, 0, 0, 1); return }
    const soft = (v: number, to: number, s: number) => { const q = v + (to - v) * (1 - Math.exp(-dt * s)); return to === 0 && q < 0.01 ? 0 : q }
    this.over.k.x = soft(this.over.k.x, this.want, 13)
    const run = Math.min(1, this.since / RIPPLE); this.goal.k.set(this.going ? Math.max(soft(this.goal.k.x, 0.7, 10), 0.9 * (1 - run)) : soft(this.goal.k.x, 0, 7), run < 1 && setting('walking', 'ripple') ? 0.95 : 0, 0, run)
    const far = this.since2 / RIPPLE; this.rung.k.set(0, far < 1 && setting('walking', 'ripple') ? 0.95 : 0, 0, Math.min(1, far))
    const q = this.refused / 0.9; this.nay.k.set(q < 1 ? 0.6 * (1 - q) : 0, 0, q < 1 ? 0.95 * Math.min(1, (1 - q) * 2) : 0, 1)
  }
}
