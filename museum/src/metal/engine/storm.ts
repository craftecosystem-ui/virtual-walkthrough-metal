/**
 * Lightning. The sky over the flash brightens, and for a moment its light falls from that side on everything that lies under the open sky (weather.ts). The bolt itself is a ribbon in the sky, behind the bell.
 * Never more than two pulses within a second and eight seconds at least between flashes, so that nobody is harmed; with less motion a slow glow behind the clouds, no bolt. From the museum of stone.
 */
import * as THREE from 'three'
import { tell } from './events'
import { HEAD, type Uniforms } from './glsl'

type U = Uniforms
type Raw = (vs: string, fs: string, u: U, o?: THREE.ShaderMaterialParameters) => THREE.RawShaderMaterial
/** Where it struck: metres away, how strong from 0 to 1, and to which side (radians, 0 north, clockwise). */
export interface Stroke { away: number; power: number; yaw: number }
/** How bright a flash is this instant: what comes straight from it, and what the whole sky gives. */
export interface Flash { straight: number; sky: number }

const VS = /* glsl */ `${HEAD}in vec3 position;in vec2 aS;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;out vec2 v;out vec3 w;void main(){v=aS;w=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}`
const FS = /* glsl */ `${HEAD}in vec2 v;in vec3 w;uniform float uLit;out vec4 o;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+e.yyy),f.x),f.y),f.z);}
void main(){float x=abs(v.x);if(v.y<0.){vec3 p=w*vec3(9.,24.,9.)+40.;float q=1.-x*x,n=n3(p)*.55+n3(p*2.1)*.30+n3(p*4.3)*.15,g=-v.y*q*q;o=vec4(vec3(.55,.66,1.)*(g*smoothstep(0.,.8,g*3.6+n*1.3-.5)*(.45+1.1*n)*uLit),0.);return;} // the cloud where the bolt goes in: lit from within, ragged as clouds are, without an edge
  float core=(1.-smoothstep(.06,.20,x)),halo=exp(-x*5.)*(1.-smoothstep(.7,1.,x))*.20;o=vec4((vec3(.86,.92,1.)*core+vec3(.42,.55,1.)*halo)*v.y*uLit,0.);}`
const MOST = 420, DARK: Flash = { straight: 0, sky: 0 }

/** A fifth of the flashes strike near, two fifths some way off, two fifths far: each has a thunder of its own. */
export const farOff = (k: number) => (k < 0.2 ? 340 + 2800 * k : k < 0.6 ? 900 + 2750 * (k - 0.2) : 2000 + 1750 * (k - 0.6))

/** No flash comes sooner after another, whatever is set: more often could harm somebody. */
export const LEAST = 8
/** Seconds to the next flash. */
export const pause = () => { return LEAST + 17 * Math.random() ** 1.3 }
export class Storm {
  private wait = 5
  private t = 99
  private pulses: number[] = []
  private now: Stroke & { cloud: number } = { away: 1000, power: 1, yaw: 0, cloud: 0.4 }
  private calm = false
  private bolt: THREE.Mesh<THREE.BufferGeometry, THREE.RawShaderMaterial>
  private lit = { value: 0 }
  /** The bolt beside what the eye is used to at this hour: 1 by day, less by night (engine.ts, flash). */
  dim = 1
  constructor(scene: THREE.Scene, private u: U, raw: Raw) {
    const g = new THREE.BufferGeometry(), ix: number[] = []; for (let i = 0; i < MOST; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOST * 12), 3)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(MOST * 8), 2)); g.setIndex(ix); g.setDrawRange(0, 0)
    this.bolt = new THREE.Mesh(g, raw(VS, FS, { uLit: this.lit }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthWrite: false, side: THREE.DoubleSide }))
    this.bolt.frustumCulled = false; this.bolt.renderOrder = 6; this.bolt.name = 'bolt'; this.bolt.visible = false; scene.add(this.bolt)
  }
  dispose() { this.bolt.removeFromParent(); this.bolt.geometry.dispose(); this.bolt.material.dispose() }
  get parts(): THREE.Mesh[] { return [this.bolt] }
  /** A bolt to the north, for one drawing nobody sees; what it gives back undoes it. */
  shown() { const g = this.bolt.geometry, was = g.drawRange.count, lit = this.lit.value; if (!was) this.draw(0, 0.9, 1); this.lit.value = 1; return () => { g.setDrawRange(0, was); this.lit.value = lit } }
  /** One step of time. `hard`: how far the storm has come up; `side`: where the light it borrows stands, radians. Null when nothing flashes. */
  update(dt: number, hard: number, still: boolean, side: number, due = false): Flash | null {
    if (due) this.wait = Math.max(this.wait, dt + 0.4) // reflections are still being drawn: the sky holds its breath, so that no picture has both to do
    if (hard < 0.7) { this.wait = Math.max(this.wait, 2.5); if (this.t > 3) return null } else if ((this.wait -= dt) <= 0) { this.wait = pause(); this.strike(side, still) }
    if (this.t > 3) return null
    if (!this.held) this.t += dt; const { power, cloud } = this.now; let k = 0
    if (this.calm) k = this.t < 2.6 ? 0.3 * Math.sin((Math.PI * this.t) / 2.6) ** 2 : 0
    else this.pulses.forEach((at, i) => { const q = this.t - at; if (q >= 0) k += (i ? 0.45 : 1) * (Math.min(1, (q + 0.01) / 0.03) * Math.exp(-Math.max(0, q - 0.03) / 0.07) + 0.10 * Math.exp(-q / 0.28)) })
    if (this.t > 3) k = 0
    k = Math.min(1, k) * power * hard; this.lit.value = this.calm ? 0 : k * k * this.dim; this.bolt.visible = !this.calm && k > 0.01 && this.bolt.geometry.drawRange.count > 0
    return k > 0.001 ? { straight: this.calm ? 0 : k * (1 - cloud), sky: k * (0.45 + 0.55 * cloud) } : DARK
  }
  /** For a picture: one flash to the side `yaw`, kept at its brightest until hush(). */
  hold(yaw: number, away = 700) { this.strike(yaw, false, { away, power: 1, yaw, open: true }); this.t = 0.03; this.held = true }
  private held = false
  /** Nothing in the sky any more: before a photograph is traced. */
  hush() { this.held = false; this.t = 99; this.lit.value = 0; this.bolt.visible = false }
  /** Lightning now. By the light it borrows it stands mostly on that side; elsewhere it stays within the clouds and throws no shadow. `like` fixes what is left to chance, for pictures. */
  strike(side: number, still = false, like: Partial<Stroke> & { open?: boolean } = {}) {
    const mine = Math.random() < 0.65, away = like.away ?? farOff(Math.random()), near = 1 - (away - 340) / 2360, yaw = like.yaw ?? (mine ? side + (Math.random() - 0.5) * 1.1 : Math.random() * 2 * Math.PI)
    const off = Math.abs(Math.atan2(Math.sin(yaw - side), Math.cos(yaw - side))), open = !still && (like.open ?? Math.random() < 0.3 + 0.35 * near)
    this.now = { away, yaw, power: like.power ?? 0.5 + 0.5 * near, cloud: off > 0.9 ? 1 : open ? 0.1 : 0.45 }; this.t = 0; this.calm = still; this.pulses = Math.random() < 0.55 && !like.power ? [0, 0.16 + 0.12 * Math.random()] : [0]
    const up = 0.32 + 0.35 * Math.random(); (this.u.uBolt.value as THREE.Vector4).set(Math.sin(yaw) * Math.cos(up), Math.sin(up), -Math.cos(yaw) * Math.cos(up), open ? 14 : 5)
    if (open) this.draw(yaw, up + 0.45, near); else this.bolt.geometry.setDrawRange(0, 0)
    tell({ k: 'flash', away, power: this.now.power, yaw })
  }
  /** The bolt: a way broken again and again at its middle, and branches that leave it downwards and thin out. */
  private draw(yaw: number, top: number, near: number) {
    const pos = this.bolt.geometry.attributes.position as THREE.BufferAttribute, s = this.bolt.geometry.attributes.aS as THREE.BufferAttribute; let n = 0
    const dir = (a: number, e: number) => [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]
    const way = (a: number[], b: number[], deep: number, wild: number): number[][] => { if (!deep) return [a]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = [(a[0] + b[0]) / 2 + (Math.random() - 0.5) * l * wild, (a[1] + b[1]) / 2 + (Math.random() - 0.5) * l * wild * 0.5]; return [...way(a, m, deep - 1, wild), ...way(m, b, deep - 1, wild)] }
    const lay = (l: number[][], wide: number, bright: number, fade: (at: number) => number) => { const across = l.map((_, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], q = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [((b[1] - a[1]) / q) * wide, (-(b[0] - a[0]) / q) * wide] }); /* pieces share their ends, so that no bend frays */ for (let i = 0; i + 1 < l.length && n < MOST; i++) {
      const [a, b] = [l[i], l[i + 1]], k = [i, i + 1].map((j) => bright * fade(j / (l.length - 1))); [[a, -1, 0], [a, 1, 0], [b, 1, 1], [b, -1, 1]].forEach(([p, w, e], j) => { const c = p as number[], g = w as number, [x, y] = across[i + (e as number)], d = dir(c[0] + x * g, c[1] + y * g); pos.setXYZ(n * 4 + j, d[0], d[1], d[2]); s.setXY(n * 4 + j, g, k[e as number]) }); n++ } }
    const wide = 0.0045 + 0.005 * near, foot = [yaw + (Math.random() - 0.5) * 0.12, -0.03], fall = [...way([yaw, top], foot, 6, 0.34), foot], main = fall.map(([a, e]) => [foot[0] + (a - foot[0]) * Math.min(1, 0.15 + Math.max(0, e - foot[1]) * 2.4), e]) /* the last of it comes down nearly upright */; lay(main, wide, 5, (q) => Math.min(1, (1 - q) / 0.3) ** 1.5) /* it goes out within the cloud and has no end in the air */; lay(Array.from({ length: 21 }, (_, i) => [foot[0] + (i / 10 - 1) * 0.4, foot[1] + 0.035]), 0.15, -0.26, (q) => Math.sin(Math.PI * q) ** 2)
    const thin = (q: number) => 1 - q
    for (let i = 0, m = 2 + Math.floor(Math.random() * 2); i < m; i++) { const low = i === m - 1, j = low ? 36 + Math.floor(Math.random() * 14) : 6 + Math.floor(Math.random() * 28), a = main[j], left = Math.random() < 0.5 ? -1 : 1, l = (0.12 + 0.22 * Math.random()) * (1 - j / 80), b = [a[0] + left * l * 0.8, a[1] - l]; const arm = [...way(a, b, 5, 0.5), b]; lay(arm, wide * (low ? 0.4 : 0.55), low ? 1.3 : 2.4, thin)
      if (Math.random() < 0.6) { const c = arm[8 + Math.floor(Math.random() * 14)], d = [c[0] + left * l * 0.15, c[1] - l * 0.5]; lay([...way(c, d, 3, 0.5), d], wide * 0.4, 1.4, thin) } }
    pos.needsUpdate = s.needsUpdate = true; this.bolt.geometry.setDrawRange(0, n * 6)
  }
}
