/**
 * The light that comes through the wall of two bells. The Iron Bell is closed but for the holes of its rivets: a round shaft of light stands in the dark behind each hole and ends as a disc on a work or on the floor.
 * The wall of the Thread Bell is open between its threads: the low light throws their net on the floor, on the works and on whoever walks there.
 * All of it is reckoned from the way of the light and the shape of the wall, which is a cone in both; there is no picture and no file, so it takes no memory.
 */
import * as THREE from 'three'
import { GIVE, HEAD, raw, type Uniforms } from './glsl'
import { DAY_AT, MOON_AT } from './hours'

type V3 = readonly [number, number, number]
export interface Cone { at: readonly [number, number]; /** Its half width at the floor, and how much of that it loses with each metre of height. */ r: number; k: number; /** Where the rim hangs, and where the wall ends above. */ rim: number; top: number }
const dir = (az: number, el: number): V3 => { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)] }
const EVENING = 292
/** How many shafts the shader can ask about. */
export const HOLES = 48
interface Room { cone: Cone; /** Toward the light by evening. It comes from the side of the sun, but steeper: the sun itself stands three degrees high, and its light would never come down to the floor. */ low: V3; /** What a hole looks at: x, height, z, half the width of the light there. */ on?: readonly (readonly [number, number, number, number])[]; /** The corners in which the sheets are riveted, in degrees round the axis. */ seams?: readonly number[] }
export const ROOMS: Readonly<Record<string, Room>> = {
  iron: { cone: { at: [14.6185, -35.2922], r: 11.48, k: 0.345, rim: 2.2, top: 12 }, low: dir(EVENING, 36), seams: [-22.5, 67.5, 157.5, -112.5], on: [
    [14.62, 1.2, -35.29, 0.62], [18.62, 1.4, -38.87, 0.3], [20.48, 1.55, -33.56, 0.36], [17.9, 1.35, -33.76, 0.3], [9.24, 1.4, -38.13, 0.4], [16.06, 1.42, -41.2, 0.3], [17.78, 1.4, -40.5, 0.3], [21.46, 1.55, -31.15, 0.36], [6.82, 1.4, -37.23, 0.3], [14.3, 1.42, -40.65, 0.3], [11.32, 1.35, -36.57, 0.3], [20.4, 1.3, -29.5, 0.4],
  ] },
  thread: { cone: { at: [-14.6185, -35.2922], r: 11.9, k: 0.357, rim: 2.2, top: 12.4 }, low: dir(EVENING, 27) },
}
const TONE: Record<'gold' | 'day' | 'night', V3> = { gold: [1, 0.66, 0.34], day: [1, 0.93, 0.82], night: [0.3, 0.4, 0.62] }
/** How far the light swings to either side, in degrees, and in how many seconds it comes back: slow enough that one sees it only when one waits. */
const SWING = 1, ROUND = 240

/** How far it is from a place inside, along a way, to the wall. */
export function toWall(c: Cone, p: V3, d: V3): number {
  const x = p[0] - c.at[0], z = p[2] - c.at[1], m = c.r - c.k * p[1], a = d[0] ** 2 + d[2] ** 2 - (c.k * d[1]) ** 2, b = x * d[0] + z * d[2] + m * c.k * d[1], q = x * x + z * z - m * m
  return (-b + Math.sqrt(Math.max(0, b * b - a * q))) / a
}
/** The real wall of the Iron Bell is a square with round corners: how far it is from the axis at a height of 4 m, every ten degrees of a quarter, and what is left of that at other heights (measured on room.glb). */
const FOLDED = [9.78, 9.28, 9.09, 9.17, 9.54, 10.2, 10.95, 11.15, 10.52], LEFT: readonly (readonly [number, number])[] = [[2.2, 1.067], [4, 1], [6, 0.93], [8, 0.867], [10, 0.816], [12, 0.75]]
export function wallAt(turn: number, y: number): number {
  const q = (((turn * 18) / Math.PI) % 9 + 9) % 9, i = Math.floor(q), a = FOLDED[i], b = FOLDED[(i + 1) % 9], n = Math.max(1, LEFT.findIndex((l) => l[0] >= y)), [y0, k0] = LEFT[n - 1], [y1, k1] = LEFT[n]
  return (a + (b - a) * (q - i)) * (k0 + ((k1 - k0) * (Math.max(y0, Math.min(y1, y)) - y0)) / (y1 - y0))
}
/** How far it is from a place inside to that wall. */
export function toFolded(c: Cone, p: V3, d: V3): number { let t = 0; const out = (s: number) => { const x = p[0] + d[0] * s - c.at[0], z = p[2] + d[2] * s - c.at[1]; return Math.hypot(x, z) > wallAt(Math.atan2(z, x), p[1] + d[1] * s) }; while (t < 25 && !out(t)) t += 0.25; let lo = t - 0.25, hi = t; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (out(m)) hi = m; else lo = m } return lo }
export interface Shaft { /** The hole in the wall. */ from: V3; /** Where its light ends. */ to: V3; wide: number }
/** The shafts for one way of the light: one for each work, and the double row of the seam that looks most toward the light. */
export function shaftsOf(r: Room, d: V3): Shaft[] {
  const out: Shaft[] = [], c = r.cone, add = (to: V3, wide: number) => { const t = toFolded(c, to, d) - 0.04, from: V3 = [to[0] + d[0] * t, to[1] + d[1] * t, to[2] + d[2] * t]; if (from[1] > c.rim + 0.1 && from[1] < c.top) out.push({ from, to, wide }) }
  for (const [x, y, z, w] of r.on ?? []) add([x, y, z], w)
  const turned = (deg: number) => Math.cos((deg * Math.PI) / 180) * d[0] + Math.sin((deg * Math.PI) / 180) * d[2]
  for (const s of [...(r.seams ?? [])].sort((a, b) => turned(b) - turned(a)).slice(0, 1)) for (let i = 0; i < 8; i++) for (const side of [-0.24, 0.24]) {
    const y = 3.1 + i * 0.95, a = (s * Math.PI) / 180, R = wallAt(a + side / 9, y) - 0.04, from: V3 = [c.at[0] + Math.cos(a) * R - Math.sin(a) * side, y, c.at[1] + Math.sin(a) * R + Math.cos(a) * side], t = y / d[1], to: V3 = [from[0] - d[0] * t, 0, from[2] - d[2] * t]
    if (Math.hypot(to[0] - c.at[0], to[2] - c.at[1]) < c.r - 0.4) out.push({ from, to, wide: 0.12 })
  }
  return out.slice(0, HOLES)
}

const own = `uniform vec4 uThrow;uniform vec3 uThrowTone;uniform vec4 uCone;uniform vec4 uHoles[${HOLES}];uniform vec3 uThrowU;uniform vec3 uThrowV;uniform int uMany;`
/** `thrown`: how much of the light comes through the wall to a place. Where the wall itself is made of threads, the upper side of each shines. */
export const THROWN = `${own}
float netAt(float turn,float y,float wide,float soft_){float a=turn*11.459156,b=y*1.22;vec2 c=abs(fract(vec2(a+b,a-b))-.5);vec2 l=smoothstep(vec2(.5-wide-soft_),vec2(.5-wide+soft_),c);return 1.-(1.-l.x)*(1.-l.y);}
float thrown(vec3 P){
  if(uMany>0){vec2 q=vec2(dot(P,uThrowU),dot(P,uThrowV));float w=dot(P,uThrow.xyz),s=0.;for(int i=0;i<${HOLES};i++){if(i>=uMany)break;vec4 h=uHoles[i];s+=(1.-smoothstep(h.w*.7,h.w,distance(q,h.xy)))*step(h.z,w);}return min(s,1.);}
  vec2 x=P.xz-uCone.xy;float m=uCone.z-uCone.w*P.y;vec3 d=uThrow.xyz;float a=dot(d.xz,d.xz)-uCone.w*uCone.w*d.y*d.y,b=dot(x,d.xz)+m*uCone.w*d.y,c=dot(x,x)-m*m,t=(-b+sqrt(max(b*b-a*c,0.)))/a;
  if(t<.6)return 0.;vec3 H=P+d*t;vec2 h=H.xz-uCone.xy;return (1.-netAt(atan(h.y,h.x),H.y,.085,.02+t*.005))*smoothstep(2.1,2.5,H.y)*(1.-smoothstep(11.6,12.4,H.y));
}
vec3 throwOn(float gain,vec3 P,vec3 N,vec3 n,vec3 v,vec3 base,float metal,float rough){
  vec3 o=vec3(0.);float g=dot(N,uThrow.xyz);if(g>0.){float s=thrown(P);if(s>0.){float nl=max(dot(n,uThrow.xyz),0.);vec3 h=normalize(v+uThrow.xyz);float e=mix(90.,6.,rough),k=pow(max(dot(n,h),0.),e)*(e+2.)*.04;o=uThrowTone*(s*uThrow.w*gain*nl)*(base*mix(1.,.6,metal)+vec3(.03)+mix(vec3(.04),base,metal)*min(k,2.));}}
#ifdef THREADS
  {float f=clamp((n.y-N.y)*1.6,0.,1.);vec2 w=normalize(P.xz-uCone.xy);o+=uThrowTone*vec3(1.,.72,.38)*(f*f*(.45+.75*max(dot(w,normalize(uThrow.xz)),0.)))*smoothstep(.0,.6,uThrow.w);}
#endif
  return o/uExpo;
}
`
/** A shaft in the air: a strip that always turns its broad side to the eye. */
const SHAFT_VS = `${HEAD}in vec3 position;in vec4 from;in vec4 to;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform vec3 cameraPosition;uniform vec4 uThrow;out vec2 at;out float vLong;
void main(){vec3 d=normalize(from.xyz-to.xyz),a=from.xyz,b=a-uThrow.xyz*distance(a,to.xyz),p=mix(a,b,position.y),s=normalize(cross(d,cameraPosition-p)+1e-5);p+=s*(position.x*mix(.035,to.w,position.y));at=vec2(position.x,position.y);vLong=distance(a,b)*position.y;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);}`
const SHAFT_FS = `${HEAD}in vec2 at;in float vLong;out vec4 o;uniform vec3 uThrowTone;uniform vec4 uThrow;uniform float uTime;${GIVE}
void main(){float x=1.-at.x*at.x,dust=.8+.2*sin(vLong*2.1+uTime*.21)*sin(vLong*.83-uTime*.13);o=vec4(give(uThrowTone*(x*x*dust*.05*uThrow.w*(mix(1.5,.35,sqrt(at.y))+9.*exp(-vLong*7.))*(1.-smoothstep(.93,1.,at.y))/uExpo)).rgb,0.);}`

/** What throws the light in one room. */
export class Thrown {
  readonly u: Uniforms
  private hour = ''
  private shape: THREE.InstancedBufferGeometry | null = null
  constructor(private room: Room, public strength = 1) {
    const c = room.cone; this.u = { uThrow: { value: new THREE.Vector4(...room.low, 0) }, uThrowTone: { value: new THREE.Vector3() }, uCone: { value: new THREE.Vector4(c.at[0], c.at[1], c.r, c.k) }, uHoles: { value: Array.from({ length: HOLES }, () => new THREE.Vector4()) }, uThrowU: { value: new THREE.Vector3() }, uThrowV: { value: new THREE.Vector3() }, uMany: { value: 0 } }
    this.step(0, { x: 0, y: 0 }, true)
  }
  private list: Shaft[] = []
  step(seconds: number, hour: { x: number; y: number }, still: boolean) {
    const h = hour.x > 0.5 ? 'night' : hour.y > 0.5 ? 'day' : 'gold', d0: V3 = h === 'night' ? [...MOON_AT] : h === 'day' ? [...DAY_AT] : this.room.low, a = still ? 0 : ((SWING * Math.PI) / 180) * Math.sin((seconds / ROUND) * 2 * Math.PI), D = new THREE.Vector3(d0[0] * Math.cos(a) - d0[2] * Math.sin(a), d0[1], d0[0] * Math.sin(a) + d0[2] * Math.cos(a))
    if (h !== this.hour) { this.hour = h; (this.u.uThrowTone.value as THREE.Vector3).set(...TONE[h]); this.list = this.room.on ? shaftsOf(this.room, d0) : []; this.u.uMany.value = this.list.length; this.lay() }
    const U = new THREE.Vector3(-D.z, 0, D.x).normalize(), V = new THREE.Vector3().crossVectors(D, U), p = new THREE.Vector3(); (this.u.uThrow.value as THREE.Vector4).set(D.x, D.y, D.z, this.strength); (this.u.uThrowU.value as THREE.Vector3).copy(U); (this.u.uThrowV.value as THREE.Vector3).copy(V)
    this.list.forEach((s, i) => { p.set(...s.from); const long = p.distanceTo(new THREE.Vector3(...s.to)); (this.u.uHoles.value as THREE.Vector4[])[i].set(p.dot(U), p.dot(V), p.dot(D) - long - 0.7, s.wide) })
  }
  private lay() { const g = this.shape; if (!g) return; const from = g.getAttribute('from') as THREE.InstancedBufferAttribute, to = g.getAttribute('to') as THREE.InstancedBufferAttribute; this.list.forEach((s, i) => { from.setXYZW(i, ...s.from, 0); to.setXYZW(i, ...s.to, s.wide) }); from.needsUpdate = to.needsUpdate = true; g.instanceCount = this.list.length }
  /** The shafts in the air, for a room that has holes. */
  shafts(u: Uniforms): THREE.Mesh | null {
    if (!this.room.on) return null; const g = (this.shape = new THREE.InstancedBufferGeometry()), rows = 6, at: number[] = [], ix: number[] = []; for (let i = 0; i <= rows; i++) at.push(-1, i / rows, 0, 1, i / rows, 0); for (let i = 0; i < rows; i++) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3)
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3)); g.setIndex(ix); for (const n of ['from', 'to']) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(HOLES * 4), 4)); const c = this.room.cone; g.boundingBox = new THREE.Box3(new THREE.Vector3(c.at[0] - c.r, 0, c.at[1] - c.r), new THREE.Vector3(c.at[0] + c.r, c.top, c.at[1] + c.r)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); this.lay()
    const m = new THREE.Mesh(g, raw(SHAFT_VS, SHAFT_FS, { ...u, ...this.u }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor })); m.name = 'shafts of light'; m.renderOrder = 12; m.matrixAutoUpdate = false; return m
  }
}
const made = new Map<string, Thrown>()
/** The one of a room; null for a room whose wall lets no light through. Its walls, its works and its shafts share it, so that they always show the same light. */
export function thrownIn(room: string): Thrown | null { const r = ROOMS[room]; if (!r) return null; let t = made.get(room); if (!t) made.set(room, (t = new Thrown(r, room === 'iron' ? 1.7 : 0.75))); return t }
/** Lets a material of such a room show the light. Before its first picture only: it changes the program. */
export function catches<T extends THREE.RawShaderMaterial>(m: T, room: string, skin = ''): T { const t = thrownIn(room); if (t) { Object.assign(m.uniforms, t.u); m.defines = { ...m.defines, THROWN: '', ...(room === 'thread' && skin === 'wall' && { THREADS: '' }) } } return m }
