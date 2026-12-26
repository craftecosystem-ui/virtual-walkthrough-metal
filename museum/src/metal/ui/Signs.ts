import * as THREE from 'three'
import { GIVE, HEAD, raw, type Uniforms } from '../engine/glsl'
import { SKY } from '../engine/sky'
import { tr, type Key } from '../i18n'
import { bellsAbsent } from '../sutradhar/shown'
import { outline, type Pt } from '../world/outline'
import { FLOORS, LAYOUT, PLAN, type ZoneId } from '../world/plan'
import type { FloorId } from './plan2d'

type V3 = [number, number, number]
type Says = { room: ZoneId; way?: 'up' | 'down' } | { floor: FloorId; shut?: boolean }
export interface Board { zone: ZoneId; says: Says; x: number; y: number; z: number; n: Pt; w: number; back: number; wall?: number; air?: boolean }

const TALL = 1 / 6, THICK = 0.036, SCALE = 0.97, GAP = 0.07, LANDING = /^[a-z]+-(north|south)$/, WAY = /^[a-z]+-up-(west|east)$/
const add = (p: Pt, n: Pt, d: number): Pt => [p[0] + n[0] * d, p[1] + n[1] * d], unit = (a: Pt, b: Pt): Pt => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }, turned = (n: Pt): Pt => [-n[0], -n[1]]
const straight = (a: V3, b: V3): V3 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l] }
const outs = new Map(LAYOUT.rooms.map((r) => [r.id, outline(r.shape)])), zones = new Map(LAYOUT.rooms.map((r) => [r.id, r.zone])), levelOf = (id: string) => PLAN.rooms.find((r) => r.id === id)?.level ?? 'mouth'

function onWall(room: string, from: Pt, to: Pt, w: number): { at: Pt; n: Pt } {
  const o = outs.get(room)!, n = unit(to, from), across: Pt = [-n[1], n[0]], inside = (p: Pt) => o.holds(p[0], p[1])
  let at = from; for (let k = 0; k < 200 && inside(at); k++) at = add(at, n, -0.02)
  for (let k = 0; k < 60 && ![-1, 0, 1].every((s) => inside(add(at, across, (s * w) / 2))); k++) at = add(at, n, 0.02)
  return { at, n }
}
function boards(): Board[] {
  const all: Board[] = [], put = (zone: ZoneId, says: Says, at: Pt, n: Pt, y: number, w: number, o: Partial<Board> = {}) => { const front = add(at, n, THICK + 0.03); all.push({ zone, says, x: front[0], y, z: front[1], n, w, back: 0.05, ...o }) }
  for (const d of LAYOUT.doors) {
    const A = zones.get(d.a)!, B = zones.get(d.b)!, y = FLOORS[levelOf(d.a)], bell = PLAN.bells.find((b) => b.id === d.b)
    if (bell) {
      const n = unit(d.q, d.p), c = bell.centre, far = Math.max(...PLAN.rooms.find((r) => r.id === bell.id)!.p.map(([x, z]) => { const u = x - c[0], v = z - c[1]; return Math.abs(u * n[1] - v * n[0]) < 1.4 ? u * n[0] + v * n[1] : 0 }))
      put('round', { room: bell.id as ZoneId }, add(c, n, far * 0.9435 + 0.03), n, bell.lip + 0.34, 2.6, { back: 0.24, air: true })
    } else if (d.a.startsWith('mouth-') && d.b.startsWith('cross-')) { const n: Pt = [0, Math.sign(d.p[1])]; put('round', { room: 'round' }, [0, n[1] * 25.93], n, y + 3.62, 2.4, { air: true }) }
    else if (d.a === 'round' && d.b.startsWith('mouth-')) { const { at, n } = onWall('round', d.p, d.q, 2.4); put('round', { floor: 'mouth' }, at, n, y + 3.62, 2.4, { back: 0.4 }) }
    else if (d.a.startsWith('lamp-hall') && (d.b === 'lamp-east' || d.b === 'lamp-west')) {
      const in1 = onWall(d.a, d.p, d.q, 2.4), in2 = onWall(d.b, d.q, d.p, 2.4); put(A, { room: d.b === 'lamp-east' ? 'lamps' : 'images' }, in1.at, in1.n, y + 3.78, 2.4); put(B, { room: 'gong' }, in2.at, in2.n, y + 3.78, 2.4)
    } else if (d.a.startsWith('lamp-hall') && /^lamp-(north|south)$/.test(d.b)) { const { at, n } = onWall(d.a, d.p, d.q, 1.9); put(A, { room: 'steps' }, at, n, y + 3.31, 1.9) }
    else if (LANDING.test(d.a) && WAY.test(d.b)) flag(d.a, { room: B, way: 'up' }, d.p, d.q)
    else if (WAY.test(d.a) && LANDING.test(d.b)) flag(d.b, { room: A, way: 'down' }, d.q, d.p)
    else if (d.a === 'crown') { const s = Math.sign(d.q[1]); pair(B, { room: 'dancer' }, 'crown', [s * 1.06, s * 13.35], [s, 0], [0, s], y + 2.36, 0.96) }
  }
  for (const r of PLAN.rooms) { const m = /^(house|market|field|voice|body|sky)-(north|south)$/.exec(r.id); if (!m || !outs.has(r.id)) continue; const s = m[2] === 'north' ? -1 : 1, near = Math.min(...r.p.map(([x, z]) => Math.hypot(x, z))); put('treasury', { floor: m[1] as FloorId, shut: true }, [0, s * near], [0, s], r.y + 2.72, 2.2) }
  return all
  function flag(landing: string, says: Says, p: Pt, q: Pt) {
    const level = levelOf(landing) as FloorId, n = unit(q, p), r = Math.max(...PLAN.rooms.find((o) => o.id === landing)!.p.map(([x, z]) => Math.hypot(x, z))), at = add(p, n, 0.16), out = unit([0, 0], at), k = r - Math.hypot(at[0], at[1])
    pair(zones.get(landing)!, says, level, add(at, out, k), n, turned(out), FLOORS[level] + 2.36, 1.2)
  }
  function pair(zone: ZoneId, says: Says, level: FloorId, foot: Pt, n: Pt, into: Pt, y: number, w: number) {
    const c = add(foot, into, w / 2 + GAP), side = Math.sign(into[1] * n[0] - into[0] * n[1]); put(zone, says, add(c, n, -0.03), n, y, w, { back: 0, wall: side }); put(zone, { floor: level }, add(c, n, 0.03), turned(n), y, w, { back: 0 })
  }
}
export const BOARDS = boards()

const arc = (x: number, y: number, r: number, a: number, b: number, n = 4): Pt[] => [...Array(n)].map((_, i) => { const t = ((a + ((b - a) * i) / n) * Math.PI) / 180; return [x + r * Math.cos(t), y + r * Math.sin(t)] })
const H = TALL / 2, QUARTER: Pt[] = [[0.5, 0], ...[0.3, 0.65].map((t): Pt => [0.5 * (1 - t) ** 2 + 2 * t * (1 - t) * 0.484 + t * t * 0.482, 2 * t * (1 - t) * 0.01 + t * t * 0.03]), ...arc(0.454, 0.03, 0.028, 0, 90), ...arc(0.454, H, H - 0.058, 270, 180), [0.454 - (H - 0.058), H]]
const EDGE: Pt[] = (() => { const top = [...QUARTER, ...QUARTER.map(([x, y]): Pt => [-x, y]).reverse()]; return [...top, ...top.slice(1, -1).map(([x, y]): Pt => [x, -y]).reverse()] })()

const keyOf = (s: Says) => ('room' in s ? `${s.room} ${s.way ?? ''}` : `floor ${s.floor} ${s.shut ?? ''}`), CELLS = [...new Map(BOARDS.map((b) => [keyOf(b.says), b.says])).entries()], CELL = new Map(CELLS.map(([k], i) => [k, i]))
const COLS = 2, ROWS = Math.ceil(CELLS.length / COLS)

const VS = `${HEAD}in vec3 position;in vec3 normal;in vec2 uv;in float air;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;out vec3 vW;out vec3 vN;out vec2 vU;out float vA;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;vU=uv;vA=air;gl_Position=projectionMatrix*viewMatrix*w;}`
const FS = `${HEAD}in vec3 vW;in vec3 vN;in vec2 vU;in float vA;out vec4 o;uniform vec3 cameraPosition;uniform sampler2D uSign;${GIVE}${SKY}
vec3 lit(vec3 d,float r){float up=d.y*.5+.5,az=atan(d.x,-d.z),row=exp(-pow((d.y-.2)/(.10+r*.6),2.));vec3 c=mix(vec3(.10,.066,.04),vec3(.40,.29,.19),smoothstep(.1,.9,up));c+=vec3(2.6,1.65,.85)*row*pow(.5+.5*cos(az*11.),mix(12.,1.,r))*mix(1.,.34,r);return mix(c,c*.75+skyAt(normalize(vec3(d.x,abs(d.y)+.02,d.z))),vA);}
void main(){vec4 m=texture(uSign,vU);vec2 s=(m.rg*255.-128.)/63.5;float w=fwidth(m.a)*.7+.015,brass=smoothstep(.5-w,.5+w,m.a);vec3 n=normalize(vN),T=normalize(vec3(n.z,1e-5,-n.x)),B=cross(n,T),v=normalize(cameraPosition-vW);
vec2 dent=(vec2(skyNoise(vW.xy*34.+vW.z*21.),skyNoise(vW.zy*34.+vW.x*21.+9.))-.5)*.16*(1.-brass);n=normalize(n-T*(s.x+dent.x)-B*(s.y+dent.y));
float rough=mix(.52,.24,brass),shade=1.-.55*smoothstep(.12,.5,m.a)*(1.-brass);vec3 f=mix(vec3(.105,.066,.042),vec3(.90,.62,.27),brass),k=normalize(vec3(0.,.86,0.)+normalize(vN)*.62),h=normalize(v+k);
vec3 c=lit(reflect(-v,n),rough)*(f+(1.-f)*.6*pow(1.-max(dot(n,v),0.),5.))*shade;c+=f*vec3(1.,.8,.56)*(max(dot(n,k),0.)*.16+pow(max(dot(n,h),0.),mix(18.,70.,brass))*mix(.5,1.5,brass))*shade;o=give(c);}`

const FAR = 1e20
function sweep(g: Float64Array, from: number, step: number, n: number, f: Float64Array, v: Int32Array, z: Float64Array) {
  v[0] = 0; z[0] = -FAR; z[1] = FAR; f[0] = g[from]
  for (let q = 1, k = 0; q < n; q++) { f[q] = g[from + q * step]; let s: number; do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2 } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = FAR }
  for (let q = 0, k = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; g[from + q * step] = f[r] + (q - r) * (q - r) }
}

export class Signs {
  readonly mesh: THREE.Mesh
  readonly texture: THREE.DataTexture
  readonly boards: { zone: ZoneId; on: string | null; from: number; count: number }[] = []
  private readonly wide: number
  private readonly high: number
  private readonly full: Uint16Array
  private index: THREE.BufferAttribute
  private shown: readonly ZoneId[] | null = null
  private without: ReadonlySet<string> | null = null
  private turn = 0

  constructor(scene: THREE.Scene, u: Uniforms, smooth: number) {
    const small = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches; this.wide = small ? 384 : 768; this.high = this.wide * TALL
    const W = this.wide * COLS, Q = this.high * ROWS, data = new Uint8Array(W * Q * 4); for (let i = 0; i < data.length; i += 4) { data[i] = data[i + 1] = 128; data[i + 2] = data[i + 3] = 0 }
    this.texture = new THREE.DataTexture(data, W, Q, THREE.RGBAFormat, THREE.UnsignedByteType); Object.assign(this.texture, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: smooth, colorSpace: THREE.NoColorSpace }); this.texture.needsUpdate = true
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], air: number[] = [], ix: number[] = [], face = THREE.ShapeUtils.triangulateShape(EDGE.map(([x, y]) => new THREE.Vector2(x, y)), [])
    for (const b of BOARDS) {
      const from = ix.length, i = CELL.get(keyOf(b.says))!, cu = ((i % COLS) + 0.5) / COLS, cv = 1 - (Math.floor(i / COLS) + 0.5) / ROWS, bare: Pt = [cu - 0.497 / COLS, cv + 0.49 / ROWS], R: Pt = [b.n[1], -b.n[0]]
      const vert = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: Pt) => { pos.push(b.x + R[0] * x + b.n[0] * z, b.y + y, b.z + R[1] * x + b.n[1] * z); nor.push(R[0] * nx + b.n[0] * nz, ny, R[1] * nx + b.n[1] * nz); uv.push(u[0], u[1]); air.push(b.air ? 1 : 0); return pos.length / 3 - 1 }
      const at = pos.length / 3; for (const [x, y] of EDGE) vert(x * b.w, y * b.w, 0, 0, 0, 1, [cu + (x * SCALE) / COLS, cv + (y * SCALE) / TALL / ROWS]); for (const t of face) ix.push(at + t[0], at + t[1], at + t[2])
      EDGE.forEach((p, k) => { const q = EDGE[(k + 1) % EDGE.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / l, ny = (p[0] - q[0]) / l, a = vert(p[0] * b.w, p[1] * b.w, 0, nx, ny, 0, bare); vert(q[0] * b.w, q[1] * b.w, 0, nx, ny, 0, bare); vert(q[0] * b.w, q[1] * b.w, -THICK, nx, ny, 0, bare); vert(p[0] * b.w, p[1] * b.w, -THICK, nx, ny, 0, bare); ix.push(a, a + 2, a + 1, a, a + 3, a + 2) })
      const spun = (o: V3, d: V3, shape: [number, number][], path?: V3[]) => {
        const m = 10, base = pos.length / 3, last = shape.length - 1
        shape.forEach(([t, r], k) => {
          const a = shape[Math.max(0, k - 1)], e = shape[Math.min(last, k + 1)], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, nr = (e[0] - a[0]) / l, nd = (a[1] - e[1]) / l, c = path ? path[k] : ([0, 1, 2].map((i) => o[i] + d[i] * t) as V3), f = path ? straight(path[Math.max(0, k - 1)], path[Math.min(last, k + 1)]) : d, u: V3 = Math.abs(f[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], v: V3 = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]]
          for (let j = 0; j < m; j++) { const q = (j / m) * Math.PI * 2, w = [0, 1, 2].map((i) => u[i] * Math.cos(q) + v[i] * Math.sin(q)); vert(c[0] + w[0] * r, c[1] + w[1] * r, c[2] + w[2] * r, w[0] * nr + f[0] * nd, w[1] * nr + f[1] * nd, w[2] * nr + f[2] * nd, bare) }
          if (k) for (let j = 0; j < m; j++) { const i0 = base + (k - 1) * m + j, i1 = base + (k - 1) * m + ((j + 1) % m); ix.push(i0, i1, i1 + m, i0, i1 + m, i0 + m) }
        })
      }
      const h = H * b.w; if (b.back) for (const s of [-1, 1]) spun([s * b.w * 0.33, 0, -THICK - b.back], [0, 0, 1], [[0, 0.045], [0.012, 0.045], [0.022, 0.03], [0.03, 0.014], [b.back, 0.014]])
      if (b.wall) {
        const s = b.wall, x = s * (b.w / 2 + GAP), y = h + 0.075, z = -THICK, long = b.w * 0.9 + GAP, bend = [...Array(9)].map((_, i): V3 => { const q = (i / 8) * (Math.PI / 2); return [x - s * 0.24 * (1 - Math.cos(q)), y + 0.24 * (1 - Math.sin(q)), z] })
        spun([x, y, z], [-s, 0, 0], [[0, 0.05], [0.01, 0.05], [0.02, 0.036], [0.026, 0.02], [0.05, 0.013], [long, 0.011], [long + 0.006, 0.02], [long + 0.022, 0.026], [long + 0.038, 0.02], [long + 0.05, 0.007], [long + 0.066, 0.001]])
        spun(bend[0], [0, 0, 0], bend.map((_, i): [number, number] => [i, 0.009]), bend); spun([x, y + 0.24, z], [-s, 0, 0], [[0, 0.026], [0.012, 0.026], [0.02, 0.001]])
        for (const e of [-1, 1]) spun([e * b.w * 0.34, h - 0.012, z], [0, 1, 0], [[0, 0.006], [0.03, 0.006], [0.04, 0.012], [0.052, 0.012], [0.062, 0.006], [0.09, 0.006]])
      }
      this.boards.push({ zone: b.zone, on: b.air && 'room' in b.says && PLAN.bells.some((q) => q.id === (b.says as { room: string }).room) ? b.says.room : null, from, count: ix.length - from })
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('air', new THREE.Float32BufferAttribute(air, 1))
    this.full = new Uint16Array(ix); this.index = new THREE.BufferAttribute(new Uint16Array(ix), 1); g.setIndex(this.index)
    this.mesh = new THREE.Mesh(g, raw(VS, FS, { ...u, uSign: { value: this.texture } })); this.mesh.name = 'signs'; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; scene.add(this.mesh)
  }

  write(name: (z: ZoneId) => string, font: string) { void this.cast(name, font, ++this.turn) }

  private async cast(name: (z: ZoneId) => string, font: string, turn: number) {
    const W = this.wide, Q = this.high, k = W / 768, c = document.createElement('canvas'); c.width = W; c.height = Q; const g = c.getContext('2d', { willReadFrequently: true }); if (!g) return
    const { t, lang } = tr(), data = this.texture.image.data as Uint8Array, across = W * COLS, out = new Float64Array(W * Q), inn = new Float64Array(W * Q), tall = new Float32Array(W * Q), depth = new Float32Array(W * Q), f = new Float64Array(W), z = new Float64Array(W + 1), v = new Int32Array(W), bevel = 5 * k
    const plate = () => { g.beginPath(); EDGE.forEach(([x, y], i) => { const p = [W / 2 + x * W * SCALE, Q / 2 - y * W * SCALE] as const; if (i) g.lineTo(...p); else g.moveTo(...p) }); g.closePath() }
    for (const [i, [, says]] of CELLS.entries()) {
      await new Promise((r) => setTimeout(r)); if (turn !== this.turn) return
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, Q); g.save(); plate(); g.clip(); g.strokeStyle = g.fillStyle = '#fff'; g.lineJoin = 'round'
      const line = (to: number, how: GlobalCompositeOperation) => { g.globalCompositeOperation = how; g.lineWidth = 2 * to * k; plate(); g.stroke() }; line(14.5, 'source-over'); line(11, 'destination-out'); line(7, 'source-over'); line(1.2, 'destination-out'); g.restore(); g.globalCompositeOperation = 'source-over'; g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = 'round'
      this.letters(g, says, name, t, lang, font, k)
      const px = g.getImageData(0, 0, W, Q).data
      for (let n = 0; n < W * Q; n++) { const a = px[n * 4 + 3] / 255; if (a <= 0) { out[n] = FAR; inn[n] = 0 } else if (a >= 1) { out[n] = 0; inn[n] = FAR } else { const d = 0.5 - a; out[n] = d > 0 ? d * d : 0; inn[n] = d < 0 ? d * d : 0 } }
      for (const m of [out, inn]) { for (let x = 0; x < W; x++) sweep(m, x, W, Q, f, v, z); for (let y = 0; y < Q; y++) sweep(m, y * W, 1, W, f, v, z) }
      for (let n = 0; n < W * Q; n++) { const d = Math.sqrt(inn[n]) - Math.sqrt(out[n]), q = Math.max(0, Math.min(1, d / bevel)); depth[n] = d; tall[n] = 1 - (1 - q) * (1 - q) }
      const X = (i % COLS) * W, Y = (ROWS - 1 - Math.floor(i / COLS)) * Q, rise = 2.2 * k, byte = (s: number) => Math.round(128 + 63.5 * Math.max(-2, Math.min(2, s)))
      for (let y = 0; y < Q; y++) for (let x = 0; x < W; x++) {
        const n = y * W + x, l = tall[x ? n - 1 : n], r = tall[x < W - 1 ? n + 1 : n], u = tall[y ? n - W : n], d = tall[y < Q - 1 ? n + W : n], o = ((Y + Q - 1 - y) * across + X + x) * 4
        data[o] = byte((r - l) * rise); data[o + 1] = byte((u - d) * rise); data[o + 2] = Math.round(tall[n] * 255); data[o + 3] = Math.round(255 * Math.max(0, Math.min(1, 0.5 + depth[n] / (16 * k))))
      }
    }
    this.texture.needsUpdate = true
  }

  private letters(g: CanvasRenderingContext2D, says: Says, name: (z: ZoneId) => string, t: (k: Key) => string, lang: string, font: string, k: number) {
    const W = this.wide, mid = this.high / 2, latin = lang === 'en', way = 'room' in says ? says.way : undefined, shut = 'floor' in says && says.shut, whole = 'room' in says ? name(says.room) : t(`map.floor.${says.floor}` as Key)
    const the = latin && /^the /i.test(whole), text = (the ? whole.slice(4) : whole)[latin ? 'toLocaleUpperCase' : 'toString'](), room = W * (way ? 0.7 : 0.76), spaced = g as CanvasRenderingContext2D & { letterSpacing: string }
    const set = (size: number) => { g.font = `700 ${size}px ${font}`; if ('letterSpacing' in g) spaced.letterSpacing = latin ? `${(size * 0.05).toFixed(1)}px` : '0px' }, wide = (s: string, size: number) => { set(size); return g.measureText(s).width }
    let size = (latin ? 74 : 68) * k * (shut ? 0.72 : 1); const parts = () => (the ? wide('THE', size * 0.46) + size * 0.26 : 0) + wide(text, size); while (parts() > room && size > 20 * k) size -= 2 * k
    const total = parts(), y = shut ? mid - 13 * k : mid; g.textBaseline = 'alphabetic'; g.textAlign = 'left'
    const put = (s: string, x: number, q: number) => { set(q); const m = g.measureText(latin ? 'H' : s), up = m.actualBoundingBoxAscent, dn = latin ? 0 : m.actualBoundingBoxDescent; g.lineWidth = q * 0.028; g.fillText(s, x, y + (up - dn) / 2); g.strokeText(s, x, y + (up - dn) / 2) }
    let x = W / 2 - total / 2 + (way ? 26 * k : 0); if (the) { put('THE', x, size * 0.46); x += wide('THE', size * 0.46) + size * 0.26 } put(text, x, size)
    if (shut) { const small = 25 * k; g.font = `600 ${small}px ${font}`; if ('letterSpacing' in g) spaced.letterSpacing = latin ? `${(small * 0.06).toFixed(1)}px` : '0px'; g.textAlign = 'center'; g.fillText(t('map.shut'), W / 2, mid + (latin ? 37 : 39) * k) }
    if (way) { const s = way === 'up' ? 1 : -1, ax = W / 2 - total / 2 - 22 * k, r = 21 * k; g.beginPath(); g.moveTo(ax, mid - s * r); g.lineTo(ax + r * 0.86, mid + s * r * 0.12); g.lineTo(ax + r * 0.3, mid + s * r * 0.02); g.lineTo(ax + r * 0.22, mid + s * r); g.lineTo(ax - r * 0.22, mid + s * r); g.lineTo(ax - r * 0.3, mid + s * r * 0.02); g.lineTo(ax - r * 0.86, mid + s * r * 0.12); g.closePath(); g.fill() }
    for (const s of [-1, 1]) { const cx = W / 2 + s * W * 0.441; for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; g.beginPath(); g.ellipse(cx + 8.2 * k * Math.cos(a), mid + 8.2 * k * Math.sin(a), 5.4 * k, 3.3 * k, a, 0, Math.PI * 2); g.fill() } }
  }

  show(list: readonly ZoneId[]) {
    const without = bellsAbsent(); if (without === this.without && (list === this.shown || (this.shown && list.length === this.shown.length && list.every((z, i) => z === this.shown![i])))) return
    this.shown = list; this.without = without; const to = this.index.array as Uint16Array; let n = 0; for (const b of this.boards) if (list.includes(b.zone) && !(b.on && without.has(b.on))) { to.set(this.full.subarray(b.from, b.from + b.count), n); n += b.count }
    this.index.needsUpdate = true; this.mesh.geometry.setDrawRange(0, n); this.mesh.visible = n > 0
  }
  dispose() { this.turn++; this.mesh.removeFromParent(); this.texture.dispose(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
