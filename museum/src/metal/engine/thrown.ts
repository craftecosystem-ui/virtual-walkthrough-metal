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
interface Room { cone: Cone; /** Toward the light by evening. It comes from the side of the sun, but steeper: the sun itself stands three degrees high, and its light would never come down to the floor. */ low: V3; /** The works the holes look at: x, height, z, half the width of the light there. */ on?: readonly (readonly [number, number, number, number])[]; /** The corners in which the sheets are riveted, in degrees round the axis. */ seams?: readonly number[]; /** Where on the floor the coins of light shall lie: before the door. */ coins?: readonly [number, number] }
export const ROOMS: Readonly<Record<string, Room>> = {
  iron: { cone: { at: [14.6185, -35.2922], r: 11.48, k: 0.345, rim: 2.2, top: 12 }, low: dir(EVENING - 20, 36), seams: [-22.5, 67.5, 157.5, -112.5], coins: [12.2, -30], on: [
    [14.62, 1.25, -35.29, 0.24], [18.62, 1.38, -38.87, 0.13], [20.48, 1.55, -33.56, 0.2], [17.9, 1.35, -33.76, 0.13], [9.24, 1.4, -38.13, 0.2], [16.06, 1.42, -41.2, 0.16], [17.78, 1.4, -40.5, 0.14], [21.46, 1.55, -31.15, 0.2], [6.82, 1.4, -37.23, 0.15], [14.3, 1.42, -40.65, 0.13], [11.32, 1.35, -36.57, 0.14], [20.4, 1.3, -29.5, 0.2],
  ] },
  thread: { cone: { at: [-14.6185, -35.2922], r: 11.9, k: 0.357, rim: 2.2, top: 12.4 }, low: dir(EVENING - 42, 27) },
}
const TONE: Record<'gold' | 'day' | 'night', V3> = { gold: [1, 0.6, 0.27], day: [1, 0.93, 0.82], night: [0.3, 0.4, 0.62] }
/** How far the light swings to either side, in degrees, and in how many seconds it comes back: slow enough that one sees it only when one waits. */
const SWING = 1, ROUND = 240

/** How far it is from a place inside, along a way, to the wall as a cone. */
export function toWall(c: Cone, p: V3, d: V3): number {
  const x = p[0] - c.at[0], z = p[2] - c.at[1], m = c.r - c.k * p[1], a = d[0] ** 2 + d[2] ** 2 - (c.k * d[1]) ** 2, b = x * d[0] + z * d[2] + m * c.k * d[1], q = x * x + z * z - m * m
  return (-b + Math.sqrt(Math.max(0, b * b - a * q))) / a
}
/** The real wall of the Iron Bell is a square with round corners: how far it is from the axis, every five degrees of a quarter, at each of these heights (measured on room.glb). */
const HEIGHTS = [3, 4, 5, 6, 8, 10, 11.5], FOLDED = [
  [10.04, 9.74, 9.52, 9.4, 9.33, 9.33, 9.4, 9.56, 9.78, 10.07, 10.44, 10.86, 11.22, 11.45, 11.44, 11.18, 10.81, 10.39],
  [9.79, 9.5, 9.29, 9.17, 9.1, 9.09, 9.16, 9.32, 9.53, 9.82, 10.18, 10.59, 10.94, 11.16, 11.15, 10.9, 10.54, 10.13],
  [9.44, 9.19, 8.98, 8.84, 8.78, 8.8, 8.86, 9, 9.2, 9.5, 9.84, 10.21, 10.58, 10.78, 10.78, 10.53, 10.17, 9.8],
  [9.1, 8.84, 8.64, 8.5, 8.44, 8.46, 8.52, 8.65, 8.85, 9.13, 9.47, 9.84, 10.18, 10.38, 10.38, 10.13, 9.8, 9.42],
  [8.48, 8.24, 8.07, 7.95, 7.89, 7.89, 7.95, 8.07, 8.28, 8.52, 8.83, 9.17, 9.49, 9.68, 9.68, 9.46, 9.14, 8.79],
  [7.98, 7.77, 7.59, 7.48, 7.42, 7.42, 7.48, 7.6, 7.79, 8.02, 8.3, 8.62, 8.92, 9.1, 9.1, 8.89, 8.61, 8.27],
  [7.44, 7.23, 7.06, 6.96, 6.9, 6.91, 6.98, 7.08, 7.24, 7.47, 7.73, 8.05, 8.32, 8.48, 8.5, 8.3, 8.01, 7.71],
]
export function wallAt(turn: number, y: number): number {
  const q = (((turn * 36) / Math.PI) % 18 + 18) % 18, i = Math.floor(q), n = Math.max(1, Math.min(HEIGHTS.length - 1, HEIGHTS.findIndex((h) => h >= y) < 0 ? HEIGHTS.length - 1 : HEIGHTS.findIndex((h) => h >= y))), at = (k: number) => FOLDED[k][i] + (FOLDED[k][(i + 1) % 18] - FOLDED[k][i]) * (q - i)
  return at(n - 1) + ((at(n) - at(n - 1)) * (y - HEIGHTS[n - 1])) / (HEIGHTS[n] - HEIGHTS[n - 1])
}
/** How far it is from a place inside to that wall. */
export function toFolded(c: Cone, p: V3, d: V3): number { let t = 0; const out = (s: number) => { const x = p[0] + d[0] * s - c.at[0], z = p[2] + d[2] * s - c.at[1]; return Math.hypot(x, z) > wallAt(Math.atan2(z, x), p[1] + d[1] * s) }; while (t < 25 && !out(t)) t += 0.25; let lo = t - 0.25, hi = t; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (out(m)) hi = m; else lo = m } return lo }
/** How far apart the two rows of a seam are, and how many holes each has at most. */
const APART = 0.24, ROWS = 15
export interface Shaft { /** The hole in the wall. */ from: V3; /** Where its light ends. */ to: V3; wide: number; /** One of the double row of a seam: it makes a coin of light on the floor. */ coin?: boolean }
/** The shafts for one way of the light: first one for each work, then the double row of one seam, from below upward, left and right by turns. Of the four seams it is the one whose coins fall nearest to the door. */
export function shaftsOf(r: Room, d: V3): Shaft[] {
  const out: Shaft[] = [], c = r.cone
  for (const [x, y, z, wide] of r.on ?? []) { const t = toFolded(c, [x, y, z], d) + 0.05, from: V3 = [x + d[0] * t, y + d[1] * t, z + d[2] * t]; if (from[1] > c.rim + 0.3 && from[1] < c.top) out.push({ from, to: [x, y, z], wide }) }
  const coin = (deg: number, y: number, side: number): Shaft => { const a = (deg * Math.PI) / 180, R = wallAt(a + side / 9, y) + 0.03, from: V3 = [c.at[0] + Math.cos(a) * R - Math.sin(a) * side, y, c.at[1] + Math.sin(a) * R + Math.cos(a) * side], t = y / d[1]; return { from, to: [from[0] - d[0] * t, 0, from[2] - d[2] * t], wide: 0.085, coin: true } }
  const lies = (s: Shaft) => Math.hypot(s.to[0] - c.at[0], s.to[2] - c.at[1]) < 10.6, rows = (deg: number) => { let top = 2.9; while (top < 11.4 && lies(coin(deg, top + 0.1, -APART)) && lies(coin(deg, top + 0.1, APART))) top += 0.1; const n = Math.min(ROWS, Math.floor((top - 2.9) / 0.5) + 1); return n < 4 ? [] : Array.from({ length: n * 2 }, (_, i) => coin(deg, 2.9 + ((top - 2.9) * (i >> 1)) / (n - 1), i % 2 ? APART : -APART)) }
  const near = (l: Shaft[]) => (l.length && r.coins ? l.reduce((n, s) => n + Math.hypot(s.to[0] - r.coins![0], s.to[2] - r.coins![1]), 0) / l.length : 1e9)
  return [...out, ...((r.seams ?? []).map(rows).sort((a, b) => near(a) - near(b))[0] ?? [])].slice(0, HOLES)
}

/**
 * The tree of the Iron Bell is in heat, as under a smith's hand: orange at the root, cherry red in its lower third and again in the first forks, else black iron with the blue of tempering, and the leaves cold.
 * The three smaller pieces are hottest at the embers in their feet, and it falls off softly on every side. How hot a place is follows from where it is on the tree (measured on room.glb) and from the grain of the forging; there is no picture for it.
 */
const TRUNK = 'vec3(15.7,2.9,-36.95)', FEET = ['vec2(17.05,-41.16)', 'vec2(9.27,-38.32)', 'vec2(20.54,-33.65)']
export const HEAT = `uniform float uHeat;
float forged(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 k=vec4(0.,57.,113.,170.)+dot(i,vec3(1.,57.,113.));vec4 a=fract(sin(k)*43758.5453),b=fract(sin(k+1.)*43758.5453),c=mix(a,b,f.x);vec2 d=mix(c.xz,c.yw,f.y);return mix(d.x,d.y,f.z);}
/* Hot in the lower third and again where the trunk forks; between them and beyond them black iron with the colours of tempering. */
float heatAt(vec3 P){
  vec3 l;float r=distance(P.xz,${TRUNK}.xz),s=P.y+max(r-.65,0.)*.95,t=max(max(1.04-s*.46,.78*exp(-(s-3.)*(s-3.)*5.)),.38-s*.07)*(1.-smoothstep(.75,1.05,r)*(1.-smoothstep(2.3,2.8,P.y)))*(1.-smoothstep(3.2,4.2,r));
${FEET.map((f) => `  l=vec3(${f},.72).xzy-P;l.y*=1.+.7*step(l.y,0.);t=max(t,1.12*exp(-dot(l,l)*6.5));`).join('\n')}
  return t*smoothstep(.05,.2,P.y);}/* the plates the feet stand on are cold */
/* What iron of that heat gives of itself: nothing below a dark red. */
vec3 ironAt(float t){return vec3(.13,.007,.0008)*smoothstep(.32,.66,t)+vec3(.34,.052,.002)*smoothstep(.54,1.,t)+vec3(.50,.21,.014)*smoothstep(.8,1.12,t);}
/* The light of the hot trunk, a standing line, and of the three feet, on whatever stands round them. */
vec3 hearth(vec3 P,vec3 n){
  vec3 l=vec3(${TRUNK}.x,clamp(P.y,.25,1.3),${TRUNK}.z)-P;float d=dot(l,l),e=0.;if(d<49.)e=max(dot(n,l)/sqrt(d+1e-4)+.12,0.)*4.6/(.55+d*.62)*(1.-smoothstep(25.,49.,d));if(P.y<3.6){
${FEET.map((f) => `  l=vec3(${f},.55).xzy-P;d=dot(l,l);if(d<9.)e+=max(dot(n,l)/sqrt(d+1e-4)+.12,0.)*.9/(.3+d)*(1.-smoothstep(4.,9.,d));`).join('\n')}}
  return vec3(1.,.36,.085)*e*uHeat;}
/* The iron of the tree itself. o: how it is lit; what comes back is also what it gives. */
vec3 inHeat(vec3 o,vec3 P,vec3 v,vec3 n,vec3 base){
  float g=forged(P*vec3(9.,5.,9.))*.6+forged(P*vec3(31.,17.,31.))*.4,t=heatAt(P)+(g-.5)*.16,nv=max(dot(n,v),0.);
  o*=mix(vec3(1.),mix(vec3(.68,.84,1.5),vec3(1.35,.95,.6),smoothstep(.16,.30,t)),smoothstep(-.02,.12,t)*(1.-smoothstep(.34,.46,t)));
  o*=1.-.78*smoothstep(.36,.78,t);/* what glows shows its own light, not that of the lamps: bright filed iron would turn pink */
  float scale=mix(.62,1.,smoothstep(.2,.8,g));/* thin scale, darker but never a hole with an edge */return o+ironAt(t)*scale*(.4+.6*nv)*uHeat/uExpo;}
vec3 leafRim(vec3 v,vec3 n){return vec3(1.,.55,.26)*(.20*pow(1.-clamp(dot(n,v),0.,1.),3.5))/uExpo;}
`
const own = `uniform vec4 uThrow;uniform vec3 uThrowTone;uniform vec4 uCone;uniform vec4 uHoles[${HOLES}];uniform vec3 uThrowU;uniform vec3 uThrowV;uniform int uMany;uniform int uCoins;uniform vec4 uRow;`
/** `thrown`: how much of the light comes through the wall to a place. Where the wall itself is made of threads, the upper side of each shines. */
export const THROWN = `${own}
/* The net: two sets of slanting wires, none quite straight or quite as thick as the next, with a knot where two cross. */
float netAt(float turn,float y,float soft_){float a=turn*17.188734,b=y*1.83;vec2 u=vec2(a+b,a-b);u+=.09*vec2(sin(turn*31.+y*2.3),sin(turn*23.-y*2.9+1.7))+.05*vec2(sin(turn*67.-y*5.1),sin(turn*71.+y*4.3));vec2 k=floor(u+.5),c=abs(u-k);k=mod(k,108.);vec2 w=.062+.026*sin(k*vec2(2.4,3.7)+vec2(.3,1.1));vec2 l=1.-smoothstep(w-soft_,w+soft_,c);return max(max(l.x,l.y),1.-smoothstep(.15-soft_*1.4,.15+soft_*1.4,length(c)));}
float discAt(vec2 q,vec4 h){return 1.-smoothstep(h.w*.2,h.w*1.35,distance(q,h.xy));}
/* The double row is found by its place along the row: two holes are asked, never all. */
float coinsAt(vec2 q,float w){if(uCoins<2)return 0.;float n=float(uCoins/2-1);int i=int(clamp(floor(dot(q-uRow.xy,uRow.zw)*n+.5),0.,n))*2+uMany;vec4 a=uHoles[i],b=uHoles[i+1];return max(discAt(q,a)*step(a.z,w),discAt(q,b)*step(b.z,w));}
float thrown(vec3 P){
  if(uMany>0){if(P.y>2.4)return 0.;/* nothing is lit above the works: the walls ask no further */vec2 q=vec2(dot(P,uThrowU),dot(P,uThrowV));float w=dot(P,uThrow.xyz),s=coinsAt(q,w);if(P.y>.55)for(int i=0;i<12;i++){if(i>=uMany)break;vec4 h=uHoles[i];s=max(s,discAt(q,h)*step(h.z,w));}return s;}
  vec2 x=P.xz-uCone.xy;float m=uCone.z-uCone.w*P.y;vec3 d=uThrow.xyz;float a=dot(d.xz,d.xz)-uCone.w*uCone.w*d.y*d.y,b=dot(x,d.xz)+m*uCone.w*d.y,c=dot(x,x)-m*m,t=(-b+sqrt(max(b*b-a*c,0.)))/a;
  if(t<.6)return 0.;/* on the cloth itself the net fades with height and toward its own side, it never ends at a line */float near_=smoothstep(.6,4.,t)*(1.-smoothstep(4.,8.5,P.y));vec3 H=P+d*t;vec2 h=H.xz-uCone.xy;return (1.-netAt(atan(h.y,h.x),H.y,.02+t*.005))*near_*smoothstep(2.1,2.5,H.y)*(1.-smoothstep(10.4,12.4,H.y));
}
#ifdef HEARTH
${HEAT}
#endif
vec3 throwOn(float gain,vec3 P,vec3 N,vec3 n,vec3 v,vec3 base,float metal,float rough){
  vec3 o=vec3(0.);float g=dot(N,uThrow.xyz),round_=gain>2.?.7:0.;/* a work stands in its own light: what the leaf behind it throws back reaches its near side too */if(g>-round_){float s=thrown(P);if(s>0.){float nl=max((dot(n,uThrow.xyz)+round_)/(1.+round_),0.)*smoothstep(-round_,.22-round_,g);vec3 h=normalize(v+uThrow.xyz);float e=mix(90.,6.,rough),k=pow(max(dot(n,h),0.),e)*(e+2.)*.04;o=uThrowTone*(s*uThrow.w*gain*nl)*(base*mix(1.,.6,metal)*(uMany>0?1.5:1.)+vec3(uMany>0?.006:.03)+mix(vec3(.04),base,metal)*min(k,2.));}}
#ifdef HEARTH
  vec3 warm=hearth(P,n)*(base*mix(1.,.75,metal)+vec3(.035));
#ifdef INHEAT
  warm*=.3;/* the tree is black iron: its own light only touches it */
#endif
  o+=warm;
#endif
#ifdef THREADS
  {float f=clamp((n.y-N.y)*1.6,0.,1.);vec2 w=normalize(P.xz-uCone.xy);o+=uThrowTone*vec3(1.,.72,.38)*(f*f*.9*(.12+smoothstep(-.1,.9,sin(P.y*1.9+1.3*sin(3.*atan(w.y,w.x))))*(.5+.5*dot(w,normalize(uThrow.xz)))));}
#endif
  return o/uExpo;
}
`
/** A shaft in the air: a strip that always turns its broad side to the eye. Before it (`position.z` is 1) the opening it comes from: a small bright place with a soft glow, lying on the wall. */
const SHAFT_VS = `${HEAD}in vec3 position;in vec4 from;in vec4 to;out float vFaint;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform vec3 cameraPosition;uniform vec4 uThrow;out vec2 at;out float vLong;flat out float vHole;uniform vec4 uCone;
void main(){float l=distance(from.xyz,to.xyz);vec3 d=uThrow.xyz,a=from.w>.5?from.xyz:to.xyz+d*l,b=a-d*l,p=mix(a,b,position.y),s=normalize(cross(d,cameraPosition-p)+1e-5);p+=s*(position.x*1.35*mix(.022,to.w,position.y));at=vec2(position.x,position.y);vHole=position.z;if(position.z>.5){vec3 u=normalize(vec3(a.x-uCone.x,uCone.w*8.,a.z-uCone.y)),e=normalize(cross(vec3(0.,1.,0.),u));p=a-d*.1+(e*position.x+cross(u,e)*position.y)*.24;}vLong=l*position.y;float r=mix(.022,to.w,max(position.y,0.));vFaint=(from.w>.5?.24:1.)*sqrt(.05/(.03+r))*smoothstep(.6,3.5,distance(cameraPosition,p));gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);}`
const SHAFT_FS = `${HEAD}flat in float vHole;in vec2 at;in float vLong;in float vFaint;out vec4 o;uniform vec3 uThrowTone;uniform vec4 uThrow;uniform float uTime;${GIVE}
void main(){if(vHole>.5){float r=dot(at,at);o=vec4(give(uThrowTone*((exp(-r*70.)*1.6+exp(-r*7.)*.16)*(1.-smoothstep(.6,1.,r))*mix(.55,1.,vFaint)/uExpo)).rgb,0.);return;}float x=1.-at.x*at.x,dust=.8+.2*sin(vLong*2.1+uTime*.21)*sin(vLong*.83-uTime*.13);o=vec4(give(uThrowTone*(x*x*(.35+.9*exp(-at.x*at.x*7.))*dust*vFaint*.055*uThrow.w*mix(1.6,.5,sqrt(at.y))*smoothstep(0.,.9,vLong)/uExpo)).rgb,0.);}`

/** What throws the light in one room. */
export class Thrown {
  readonly u: Uniforms
  private hour = ''
  private shape: THREE.InstancedBufferGeometry | null = null
  constructor(private room: Room, public strength = 1) {
    const c = room.cone; this.u = { uThrow: { value: new THREE.Vector4(...room.low, 0) }, uThrowTone: { value: new THREE.Vector3() }, uCone: { value: new THREE.Vector4(c.at[0], c.at[1], c.r, c.k) }, uHoles: { value: Array.from({ length: HOLES }, () => new THREE.Vector4()) }, uThrowU: { value: new THREE.Vector3() }, uThrowV: { value: new THREE.Vector3() }, uMany: { value: 0 }, uCoins: { value: 0 }, uHeat: { value: 1 }, uRow: { value: new THREE.Vector4() } }
    this.step(0, { x: 0, y: 0 }, true)
  }
  private list: Shaft[] = []
  step(seconds: number, hour: { x: number; y: number }, still: boolean) {
    const h = hour.x > 0.5 ? 'night' : hour.y > 0.5 ? 'day' : 'gold', d0: V3 = h === 'night' ? [...MOON_AT] : h === 'day' ? [...DAY_AT] : this.room.low, a = still ? 0 : ((SWING * Math.PI) / 180) * Math.sin((seconds / ROUND) * 2 * Math.PI), D = new THREE.Vector3(d0[0] * Math.cos(a) - d0[2] * Math.sin(a), d0[1], d0[0] * Math.sin(a) + d0[2] * Math.cos(a))
    if (h !== this.hour) { this.hour = h; (this.u.uThrowTone.value as THREE.Vector3).set(...TONE[h]); this.list = this.room.on ? shaftsOf(this.room, d0) : []; const coins = this.list.filter((s) => s.coin).length; this.u.uMany.value = this.list.length - coins; this.u.uCoins.value = coins; this.lay() }
    const U = new THREE.Vector3(-D.z, 0, D.x).normalize(), V = new THREE.Vector3().crossVectors(D, U), p = new THREE.Vector3(); (this.u.uThrow.value as THREE.Vector4).set(D.x, D.y, D.z, this.strength * (h === 'night' && this.room.on ? 1.9 : 1)); (this.u.uThrowU.value as THREE.Vector3).copy(U); (this.u.uThrowV.value as THREE.Vector3).copy(V)
    this.u.uHeat.value = still ? 1 : 1 + 0.09 * Math.sin((seconds / 9) * 2 * Math.PI) + 0.03 * Math.sin((seconds / 3.7) * 2 * Math.PI)
    const holes = this.u.uHoles.value as THREE.Vector4[]; this.list.forEach((s, i) => { p.set(...(s.coin ? s.from : s.to)); const end = p.dot(D) - (s.coin ? p.distanceTo(new THREE.Vector3(...s.to)) : 0); holes[i].set(p.dot(U), p.dot(V), end - 0.6, s.wide) }) // the light of a coin turns about its hole and walks over the floor; that of a work turns about the work and stays on it
    const many = this.u.uMany.value as number, coins = this.u.uCoins.value as number; if (coins > 1) { const a = holes[many], b = holes[many + coins - 2], x = b.x - a.x, y = b.y - a.y, l = x * x + y * y; (this.u.uRow.value as THREE.Vector4).set((a.x + holes[many + 1].x) / 2, (a.y + holes[many + 1].y) / 2, x / l, y / l) }
  }
  private lay() { const g = this.shape; if (!g) return; const from = g.getAttribute('from') as THREE.InstancedBufferAttribute, to = g.getAttribute('to') as THREE.InstancedBufferAttribute; this.list.forEach((s, i) => { from.setXYZW(i, ...s.from, s.coin ? 1 : 0); to.setXYZW(i, ...s.to, s.wide) }); from.needsUpdate = to.needsUpdate = true; g.instanceCount = this.list.length }
  /** The shafts in the air, for a room that has holes. */
  shafts(u: Uniforms): THREE.Mesh | null {
    if (!this.room.on) return null; const g = (this.shape = new THREE.InstancedBufferGeometry()), rows = 6, at: number[] = [], ix: number[] = []; for (let i = 0; i <= rows; i++) at.push(-1, i / rows, 0, 1, i / rows, 0); for (let i = 0; i < rows; i++) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3); { const k = at.length / 3; at.push(-1, -1, 1, 1, -1, 1, -1, 1, 1, 1, 1, 1); ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3) }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3)); g.setIndex(ix); for (const n of ['from', 'to']) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(HOLES * 4), 4)); const c = this.room.cone; g.boundingBox = new THREE.Box3(new THREE.Vector3(c.at[0] - c.r, 0, c.at[1] - c.r), new THREE.Vector3(c.at[0] + c.r, c.top, c.at[1] + c.r)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); this.lay()
    const m = new THREE.Mesh(g, raw(SHAFT_VS, SHAFT_FS, { ...u, ...this.u }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor })); m.name = 'shafts of light'; m.renderOrder = 12; m.matrixAutoUpdate = false; return m
  }
}
/** What stands outside the Iron Bell draws the eye away from its black works. While the visitor is in it, all else is shown at about half and a little cooler. */
const DARK = 'iron', EASES = 1.6, rival = { value: 0 }, none = { value: 0 }; let part = 0
/** One picture on: the eye grows used to the dark, and to the light again. */
export function yields(zone: string, dt: number) { part = Math.max(0, Math.min(1, part + ((zone === DARK ? 1 : -1) * dt) / EASES)); rival.value = part * part * (3 - 2 * part) }
/** What the materials of a room take: its own never give way. */
export const rivalOf = (room: string) => (room === DARK ? none : rival)
/** A door, a gate's plate or a lid gives way like the room it belongs to. */
export function givesWay(m: THREE.Mesh, room: string): THREE.Mesh { (m.material as THREE.RawShaderMaterial).uniforms.uRival = rivalOf(room); return m }
const made = new Map<string, Thrown>()
/** The one of a room; null for a room whose wall lets no light through. Its walls, its works and its shafts share it, so that they always show the same light. */
export function thrownIn(room: string): Thrown | null { const r = ROOMS[room]; if (!r) return null; let t = made.get(room); if (!t) made.set(room, (t = new Thrown(r, room === 'iron' ? 2.2 : 1.35))); return t }
/** What the tree and the smaller pieces are made of. */
const TREE: readonly string[] = ['forged', 'filed', 'fork', 'slit', 'slit0', 'slit90', 'slit270', 'leaf']
/** Skins that lay too dark, by room and skin, and how many times their stored light they get: the vaults over the Fire. */
const LIFTED: Readonly<Record<string, number>> = { 'fire/vaultbrick': 2.4, 'fire/sootbrick': 2.4, 'fire/skylight': 2.4 }
/** Lets a material of such a room show the light. Before its first picture only: it changes the program. */
export function catches<T extends THREE.RawShaderMaterial>(m: T, room: string, skin = ''): T { const t = thrownIn(room), base = skin.split('@')[0], lift = LIFTED[`${room}/${base}`]; if (lift) { m.uniforms.uLift = { value: lift }; m.defines = { ...m.defines, LIFTED: '' } } if (t) { Object.assign(m.uniforms, t.u); m.defines = { ...m.defines, THROWN: '', ...(room === 'thread' && base === 'wall' && { THREADS: '' }), ...(room === 'iron' && { HEARTH: '', ...(TREE.includes(base) && { INHEAT: '' }), ...(base === 'leaf' && { LEAF: '' }) }) } } return m }
