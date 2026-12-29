import * as THREE from 'three'
import { GIVE, HEAD, raw, type Uniforms } from './glsl'
import { LOOK, type Lighting } from './metal'
import { ROWS_ON } from './rowson'

/**
 * The two halls of the Lamp: their side walls are set with rows of small burning lamps on wooden laths, and round each niche runs a bow of them, as round the sanctuaries of Kerala (sources.md of the room).
 * No file and no bake: where the lamps are is reckoned here, bowls and laths are one drawing, and the light they throw on walls, vault, floor and pillars is reckoned once when the room comes and read from two small pictures.
 * Lengths are metres; `r` is the distance from the axis of the museum along a wall, heights are from the floor.
 */
export const FLOOR = 56
/** The side walls stand at this bearing from north and south; the wall beside the gate to the landing stands across, this far from the axis. */
const BEARING = (11 * Math.PI) / 180, FACE = 21.05
/** Between two rows, between two lamps of a row, and how far bowl and flame stand before the wall. */
const ROW = 0.4, STEP = 0.37, OFF = 0.088, FLAME_OFF = 0.128
/** Where the door of a side wall stands with its frame, and how high: no lamp hangs there. */
const DOOR = [14.93, 19.17, 3.62] as const
/** The niches beside the gate: how far from the middle, half as wide, where the arch springs and how high it rises. */
const NICHE = 2.9, OPEN = 0.8, HIGH = 1.45, ARCH = 0.92
/** The roof over the halls (`lampRoof` of the plan). */
const ROOF: readonly (readonly [number, number])[] = [[11.3, 7.6], [12.43, 7.537], [13.56, 7.466], [14.125, 7.409], [14.69, 7.275], [15.067, 7.107], [15.82, 6.664], [16.573, 6.19], [17.327, 5.626], [18.08, 5.028], [18.833, 4.494], [19.587, 3.928], [20.34, 3.404], [21.093, 3.024], [21.47, 2.92], [22.6, 2.825]]
export const roofAt = (r: number) => { let i = 1; while (i < ROOF.length - 1 && ROOF[i][0] < r) i++; const [a, b] = [ROOF[i - 1], ROOF[i]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (r - a[0]) / (b[0] - a[0]))) }

/** One lamp in the half of the south hall where x is positive. `x`, `z`: its place on the wall; `nx`, `nz`: away from the wall; `lath`: how long the lath behind it is; `post`: how far down the upright behind it reaches; `high`: of its flame. */
export interface Row { x: number; y: number; z: number; nx: number; nz: number; lath: number; post: number; high: number }
const S = Math.sin(BEARING), C = Math.cos(BEARING), even = (k: number) => { const v = Math.sin(k * 12.9898) * 43758.5453; return v - Math.floor(v) }
export function rowsOfHalf(): Row[] {
  const out: Row[] = []
  for (let j = 0; j < 20; j++) {
    const y = 0.98 + ROW * j
    for (let i = 0; ; i++) {
      const r = 11.78 + STEP * i + (j % 2 ? STEP / 2 : 0); if (r >= 20.38) break
      const over = r > DOOR[0] && r < DOOR[1]; if (y >= roofAt(r) - 0.42 || (over && y < DOOR[2]) || Math.abs(r - 12.4) <= 0.15) continue
      out.push({ x: r * S, y, z: r * C, nx: -C, nz: S, lath: STEP, post: j % 2 ? 0 : Math.min(2 * ROW, y - (over ? DOOR[2] : 0.5)), high: 0.075 + 0.05 * even(j * 31 + i + 1) })
    }
  }
  const bow: [number, number][] = [0.56, 0.89, 1.22].flatMap((y): [number, number][] => [[OPEN + 0.22, y], [-OPEN - 0.22, y]])
  for (let i = 0; i < 9; i++) { const g = (Math.PI * i) / 8; bow.push([(OPEN + 0.22) * Math.cos(g), HIGH + 0.1 + (ARCH + 0.2) * Math.sin(g)]) }
  bow.forEach(([x, y], i) => out.push({ x: NICHE + x, y, z: FACE, nx: 0, nz: -1, lath: 0, post: 0, high: 0.075 + 0.04 * even(900 + i) }))
  return out
}
/** The other half is its mirror, and the north hall is the south hall turned about. */
export const mirrored = (half: readonly Row[], halls: readonly (1 | -1)[] = [1, -1]): Row[] => halls.flatMap((h) => [1, -1].flatMap((s) => half.map((l) => ({ ...l, x: l.x * s, nx: l.nx * s, z: l.z * h, nz: l.nz * h }))))
/** The flames as the engine takes them: where the wick is, how high the flame. */
export const flamesOf = (rows: readonly Row[]) => Float32Array.from(rows.flatMap((l) => [l.x + l.nx * FLAME_OFF, FLOOR + l.y + 0.004, l.z + l.nz * FLAME_OFF, l.high]))

/* ---- The light. Two pictures for one half of one hall: in the room (which way it comes and how much, in steps of a quarter metre) and on the walls themselves, fine enough for the glow over every lamp. ---- */
const ROOM = [40, 14, 30] as const, WALL = [208, 160] as const, IN = [11.3, 11.4] as const, TOP = 7.8
/** Under a bowl lies its shadow. */
const past = (down: number) => { const t = Math.min(1, Math.max(0, (down + 0.92) / 0.5)); return t * t * (3 - 2 * t) }
/** `x`: along `r`; `y`: the bearing, from the middle to the wall; `z`: the height. */
export async function lightIn(half: readonly Row[], rest: () => Promise<unknown> = async () => {}): Promise<{ room: Uint16Array; wall: Uint16Array }> {
  const all = mirrored(half, [1]), F = flamesOf(all), n = all.length, h = THREE.DataUtils.toHalfFloat, [X, Y, Z] = ROOM, room = new Uint16Array(X * Y * Z * 4), wall = new Uint16Array(WALL[0] * WALL[1] * 2 * 4)
  for (let k = 0; k < Z; k++) { await rest(); for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) {
    const r = IN[0] + (IN[1] * i) / (X - 1), a = (BEARING * j) / (Y - 1), px = r * Math.sin(a), pz = r * Math.cos(a), py = FLOOR + (TOP * k) / (Z - 1); let vx = 0, vy = 0, vz = 0, s = 0
    for (let f = 0; f < n; f++) { const dx = F[f * 4] - px, dy = F[f * 4 + 1] + 0.05 - py, dz = F[f * 4 + 2] - pz, q = dx * dx + dy * dy + dz * dz, d = Math.sqrt(q) + 1e-4, l = all[f], out = -(dx * l.nx + dz * l.nz) / d; if (out <= 0) continue; const e = past(-dy / d) / (q + 0.12); vx += (dx / d) * e; vy += (dy / d) * e; vz += (dz / d) * e; s += e }
    const o = ((k * Y + j) * X + i) * 4; room[o] = h(vx); room[o + 1] = h(vy); room[o + 2] = h(vz); room[o + 3] = h(s)
  } }
  const [W, H] = WALL
  for (let side = 0; side < 2; side++) for (let j = 0; j < H; j++) { if (j % 4 === 0) await rest(); for (let i = 0; i < W; i++) {
    const u = i / (W - 1), py = FLOOR + (TOP * j) / (H - 1), r = IN[0] + IN[1] * u, px = side ? 4.5 * u : r * S, pz = side ? FACE : r * C, nx = side ? 0 : -C, nz = side ? -1 : S; let e = 0
    for (let f = 0; f < n; f++) { const dx = F[f * 4] - px, dy = F[f * 4 + 1] + 0.05 - py, dz = F[f * 4 + 2] - pz, q = dx * dx + dy * dy + dz * dz; const nl = dx * nx + dz * nz; if (nl <= 0) continue; const d = Math.sqrt(q); e += (nl * past(-dy / d)) / (d * (q + 0.002)) }
    wall[((side * H + j) * W + i) * 4] = h(e)
  } }
  return { room, wall }
}
/** How bright one lamp is, and its colour. */
export const ROWS_TONE: readonly [number, number, number] = [0.042, 0.0245, 0.0108]
export async function rowsLight(half: readonly Row[], rest?: () => Promise<unknown>): Promise<Uniforms & { uRows: THREE.IUniform; uRowsWall: THREE.IUniform; uRowsTone: THREE.IUniform }> {
  const { room, wall } = await lightIn(half, rest), set = <T extends THREE.Texture>(t: T) => { t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t }
  return { uRows: { value: set(new THREE.Data3DTexture(room, ...ROOM)) }, uRowsWall: { value: set(new THREE.DataArrayTexture(wall, ...WALL, 2)) }, uRowsTone: { value: new THREE.Vector3(...ROWS_TONE) } }
}

/* ---- The bowls and the laths: one drawing. ---- */
const VS = `${HEAD}in vec3 position;in vec3 normal;in float of;in vec4 at;in vec4 way;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform mat4 uFrame;out vec3 vP;out vec3 vN;out vec3 vO;flat out float vOf;
void main(){vec3 n=vec3(way.x,0.,way.y),a=vec3(n.z,0.,-n.x),p=position;if(of>1.5)p.y*=way.w;else if(of>.5)p*=step(.01,way.z);if(of>1.5)p*=step(.01,way.w);vec4 w=modelMatrix*vec4(at.xyz+a*p.x+n*p.z+vec3(0.,p.y,0.),1.);vP=(uFrame*w).xyz;vN=mat3(uFrame)*(mat3(modelMatrix)*(a*normal.x+n*normal.z+vec3(0.,normal.y,0.)));vO=vec3(p.x+at.w,p.yz);vOf=of;gl_Position=projectionMatrix*viewMatrix*w;}`
/** Brass that mirrors the room and the wall of flames across, and dark teak; both are lit by the flame that burns on them. */
const FS = `${HEAD}in vec3 vP;in vec3 vN;in vec3 vO;flat in float vOf;out vec4 o;uniform vec3 cameraPosition;${GIVE}${LOOK}${ROWS_ON}
void main(){vec3 v=normalize((uFrame*vec4(cameraPosition,1.)).xyz-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;float nv=max(dot(n,v),.04);vec3 all=rowsOn(vP,n,n),r=reflect(-v,n);
  if(vOf>.5){float g=vOf>1.5?vO.y*3.:vO.x*3.,s=vOf>1.5?vO.x:vO.y;g=.5+.22*sin(s*330.+sin(g*3.1+s*40.)*2.3)+.16*sin(s*790.+sin(g*7.3)*1.9+g*2.)+.12*sin(g*4.7+s*90.);o=give(mix(vec3(.052,.024,.010),vec3(.115,.056,.024),g)*(all*1.1+textureLod(uCap,n,7.).rgb*.5));return;}
  float wide;vec3 base=vec3(.78,.53,.24),L=image(vP,r,.05,wide)+rowsOn(vP+r*.6,r,r)*.55;float up=smoothstep(-.055,.004,vO.y);
  vec3 fire=vec3(-vO.x,.050-vO.y,.040-vO.z);float d=dot(fire,fire);L+=uRowsTone*(up*max(vO.y>-.03?1.:.25,0.)*.12/(d+.004));
  float f=pow(1.-nv,5.);o=give((base+(1.-base)*f)*L);}`
interface Shape { position: number[]; normal: number[]; of: number[]; index: number[] }
function bowl(s: Shape, sides: number) {
  const line = sides < 16 ? [[0.01, -0.06], [0.04, -0.044], [0.055, -0.014], [0.056, -0.004], [0.05, -0.004], [0.001, -0.021]] : [[0.01, -0.06], [0.026, -0.055], [0.044, -0.04], [0.055, -0.014], [0.056, -0.004], [0.05, -0.004], [0.036, -0.018], [0.001, -0.021]], n0 = s.position.length / 3
  line.forEach(([r, y], i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], dy = b[1] - y + (y - a[1]), dr = b[0] - a[0], k = Math.hypot(dy, dr) || 1; for (let j = 0; j <= sides; j++) { const g = (2 * Math.PI * j) / sides, c = Math.cos(g), z = Math.sin(g); s.position.push(r * z, y, r * c); s.normal.push((dy / k) * z, -dr / k, (dy / k) * c); s.of.push(0) } })
  for (let i = 0; i < line.length - 1; i++) for (let j = 0; j < sides; j++) { const a = n0 + i * (sides + 1) + j, b = a + sides + 1; s.index.push(a, a + 1, b, b, a + 1, b + 1) }
}
/** A box from corner to corner; the faces listed are left out: nobody sees the back of a lath. */
function box(s: Shape, low: readonly number[], high: readonly number[], of: number, faces: readonly number[]) {
  for (const f of faces) { const a = f >> 1, up = f & 1, b = (a + 1) % 3, c = (a + 2) % 3, n0 = s.position.length / 3; for (let i = 0; i < 4; i++) { const p = [0, 0, 0], n = [0, 0, 0]; p[a] = up ? high[a] : low[a]; p[b] = i & 1 ? high[b] : low[b]; p[c] = i & 2 ? high[c] : low[c]; n[a] = up ? 1 : -1; s.position.push(...p); s.normal.push(...n); s.of.push(of) } s.index.push(...(up ? [n0, n0 + 1, n0 + 2, n0 + 2, n0 + 1, n0 + 3] : [n0, n0 + 2, n0 + 1, n0 + 1, n0 + 2, n0 + 3])) }
}
export function lampShape(rows: readonly Row[], sides: number): THREE.InstancedBufferGeometry {
  const s: Shape = { position: [], normal: [], of: [], index: [] }; bowl(s, sides)
  box(s, [-0.007, -0.07, -OFF + 0.03], [0.007, -0.054, 0.004], 0, [0, 1, 2, 3])
  box(s, [-STEP / 2, -0.086, -OFF + 0.018], [STEP / 2, -0.044, -OFF + 0.034], 1, [2, 3, 5]); box(s, [-0.016, -1, -OFF + 0.002], [0.016, 0, -OFF + 0.018], 2, [0, 1, 5])
  const g = new THREE.InstancedBufferGeometry(), put = (k: string, a: number[] | Float32Array, n: number) => g.setAttribute(k, new THREE.BufferAttribute(Float32Array.from(a), n)), per = (k: string, a: number[]) => g.setAttribute(k, new THREE.InstancedBufferAttribute(Float32Array.from(a), 4)); put('position', s.position, 3); put('normal', s.normal, 3); put('of', s.of, 1); g.setIndex(s.index)
  per('at', rows.flatMap((l) => [l.x + l.nx * OFF, FLOOR + l.y, l.z + l.nz * OFF, Math.hypot(l.x, l.z)])); per('way', rows.flatMap((l) => [l.nx, l.nz, l.lath, l.post])); g.instanceCount = rows.length
  const b = new THREE.Box3(), v = new THREE.Vector3(); for (const l of rows) b.expandByPoint(v.set(l.x, FLOOR + l.y, l.z)); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 0.9; return g
}
/** The lamps of one hall, so that the other is left out when nobody sees it. */
export function rowsMesh(rows: readonly Row[], u: Uniforms, light: Lighting, sides: number): THREE.Mesh {
  const m = new THREE.Mesh(lampShape(rows, sides), raw(VS, FS, { ...u, ...light }, { defines: { ...(light.uCap2 && { TWO: '' }), ...(light.uCap3 && { THREE_: '' }), ...(light.uDisc && { DISC: '' }) }, side: THREE.DoubleSide })); m.name = 'rows of lamps'; m.renderOrder = 2; return m
}
