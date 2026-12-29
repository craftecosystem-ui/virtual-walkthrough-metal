import { fetched } from './rowsfile'
import * as THREE from 'three'
import { GIVE, HEAD, raw, type Uniforms } from './glsl'
import { OVER_CUT, STILL, TURN_OVER, TURNED } from './doubled'
import { LOOK, type Lighting } from './metal'
import { ROWS_ON } from './rowson'

/**
 * The two halls of the Lamp: their side walls are set with rows of small burning lamps on wooden laths, and round each niche runs a bow of them, as round the sanctuaries of Kerala (sources.md of the room).
 * No file and no bake: where the lamps are is reckoned here, bowls and laths are one drawing, and the light they throw on walls, vault, floor and pillars is reckoned once when the room comes and read from two small pictures.
 * That light lies ready in public/world/lamp (scripts/lamp/rows.ts writes it); only where the file does not come is it reckoned on the visitor's machine.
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
const GATE = 1.72, EDGE = 22.6, NICHE = 2.9, OPEN = 0.8, HIGH = 1.45, ARCH = 0.92
/** The roof over the halls (`lampRoof` of the plan). */
const ROOF: readonly (readonly [number, number])[] = [[11.3, 7.6], [12.43, 7.537], [13.56, 7.466], [14.125, 7.409], [14.69, 7.275], [15.067, 7.107], [15.82, 6.664], [16.573, 6.19], [17.327, 5.626], [18.08, 5.028], [18.833, 4.494], [19.587, 3.928], [20.34, 3.404], [21.093, 3.024], [21.47, 2.92], [22.6, 2.825]]
export const roofAt = (r: number) => { let i = 1; while (i < ROOF.length - 1 && ROOF[i][0] < r) i++; const [a, b] = [ROOF[i - 1], ROOF[i]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (r - a[0]) / (b[0] - a[0]))) }

/** One lamp in the half of the south hall where x is positive. `x`, `z`: its place on the wall; `nx`, `nz`: away from the wall; `lath`: how long the lath behind it is; `post`: how far down the upright behind it reaches; `high`: of its flame. */
export interface Row { x: number; y: number; z: number; nx: number; nz: number; lath: number; post: number; high: number; /** how much soot it has left on the wall */ old: number }
const S = Math.sin(BEARING), C = Math.cos(BEARING), even = (k: number) => { const v = Math.sin(k * 12.9898) * 43758.5453; return v - Math.floor(v) }
/** No two flames are of one height; now and then one burns low. */
const flame = (k: number) => 0.062 + 0.075 * even(k) ** 1.4
export function rowsOfHalf(): Row[] {
  const out: Omit<Row, 'old'>[] = []
  for (let j = 0; j < 20; j++) {
    const y = 0.98 + ROW * j
    for (let i = 0; ; i++) {
      const r = 11.78 + STEP * i + (j % 2 ? STEP / 2 : 0); if (r >= 20.38) break
      const over = r > DOOR[0] && r < DOOR[1]; if (y >= roofAt(r) - 0.42 || (over && y < DOOR[2]) || Math.abs(r - 12.4) <= 0.15) continue
      out.push({ x: r * S, y, z: r * C, nx: -C, nz: S, lath: STEP, post: j % 2 ? 0 : Math.min(2 * ROW, y - (over ? DOOR[2] : 0.5)), high: flame(j * 31 + i + 1) })
    }
  }
  const bow: [number, number][] = [0.56, 0.89, 1.22].flatMap((y): [number, number][] => [[OPEN + 0.22, y], [-OPEN - 0.22, y]])
  for (let i = 0; i < 9; i++) { const g = (Math.PI * i) / 8; bow.push([(OPEN + 0.22) * Math.cos(g), HIGH + 0.1 + (ARCH + 0.2) * Math.sin(g)]) }
  bow.forEach(([x, y], i) => out.push({ x: NICHE + x, y, z: FACE, nx: 0, nz: -1, lath: 0, post: 0, high: flame(900 + i) }))
  // the two deep sides of the gate to the landing, and the wall over its arch
  for (let j = 0; j < 5; j++) for (let i = 0; i < 3 - (j % 2); i++) out.push({ x: GATE, y: 0.62 + ROW * j, z: 21.36 + 0.33 * (i + (j % 2) / 2), nx: -1, nz: 0, lath: 0.33, post: j % 2 ? 0 : j ? 2 * ROW : 0.55, high: flame(950 + j * 5 + i) })
  for (const [x, y] of [[0.24, 2.56], [0.6, 2.45], [0.97, 2.27], [1.32, 2.04]]) { const z = Math.sqrt(EDGE * EDGE - x * x); out.push({ x, y, z, nx: -x / EDGE, nz: -z / EDGE, lath: 0, post: 0, high: 0.07 }) }
  return out.map((l, i) => ({ ...l, old: Math.max(0, even(i * 7 + 3) * 1.5 - 0.85) }))
}
/** The other half is its mirror, and the north hall is the south hall turned about. */
export const mirrored = (half: readonly Row[], halls: readonly (1 | -1)[] = [1, -1]): Row[] => halls.flatMap((h) => [1, -1].flatMap((s) => half.map((l) => ({ ...l, x: l.x * s, nx: l.nx * s, z: l.z * h, nz: l.nz * h }))))
/** The lamps of a hall by what they hang on, so that a wall behind the visitor is not drawn: either side wall, and all about the gate. */
export const wallsOf = (hall: readonly Row[]): Row[][] => { const wall = hall.filter((l) => Math.abs(l.z) < 20.9); return [...[1, -1].flatMap((s) => { const own = wall.filter((l) => l.x * s > 0), low = own.filter((l) => l.y < REACH); return [low.filter((l) => Math.abs(l.z) < 16), low.filter((l) => Math.abs(l.z) >= 16), own.filter((l) => l.y >= REACH)] }), hall.filter((l) => Math.abs(l.z) >= 20.9)] }
/** Nobody's eyes come near these: their bowls are drawn with fewer corners on the smallest step. */
export const isHigh = (l: readonly Row[]) => l.every((q) => q.y >= REACH)
const REACH = 3.3
/** The flames as the engine takes them: where the wick is, how high the flame. */
export const flamesOf = (rows: readonly Row[]) => Float32Array.from(rows.flatMap((l) => [l.x + l.nx * FLAME_OFF, FLOOR + l.y + 0.004, l.z + l.nz * FLAME_OFF, l.high]))

/* ---- The light. Two pictures for one half of one hall: in the room (which way it comes and how much, in steps of a quarter metre) and on the walls themselves, fine enough for the glow over every lamp. ---- */
const ROOM = [40, 14, 30] as const, WALL = [160, 128] as const, IN = [11.3, 11.4] as const, TOP = 7.8, SIDES = 4, STRETCH = 3
/** Under a bowl lies its shadow. */
const past = (down: number) => { const t = Math.min(1, Math.max(0, (down + 0.92) / 0.5)); return t * t * (3 - 2 * t) }
/** Whether the wall beside the gate stands between a place and a flame: it is open at the gate and at the two niches. */
export function hidden(px: number, py: number, pz: number, fx: number, fy: number, fz: number): boolean {
  const a = pz > FACE, b = fz > FACE; if (a && b) return Math.abs(px) > GATE !== Math.abs(fx) > GATE; if (a === b) return false
  const t = (FACE - pz) / (fz - pz), x = Math.abs(px + (fx - px) * t), y = py + (fy - py) * t - FLOOR; return !(x < GATE || (Math.abs(x - NICHE) < OPEN && y < HIGH + ARCH * 0.8))
}
/** `x`: along `r`; `y`: the bearing, from the middle to the wall; `z`: the height. */
export async function lightIn(half: readonly Row[], breathe: () => Promise<unknown> = async () => {}): Promise<{ room: Uint16Array; wall: Uint16Array }> {
  /** Never more than a few milliseconds at a stretch: the visitor may still be walking in the room before. */
  let since = performance.now(); const rest = async () => { if (performance.now() - since < STRETCH) return; await breathe(); since = performance.now() }
  const all = mirrored(half, [1]), n = all.length, h = THREE.DataUtils.toHalfFloat, [X, Y, Z] = ROOM, [W, H] = WALL, room = new Uint16Array(X * Y * Z * 4), wall = new Uint16Array(W * H * SIDES * 4)
  const list = flamesOf(all), fx = new Float64Array(n), fy = new Float64Array(n), fz = new Float64Array(n), nx = Float64Array.from(all, (l) => l.nx), nz = Float64Array.from(all, (l) => l.nz), old = Float64Array.from(all, (l) => l.old); for (let f = 0; f < n; f++) { fx[f] = list[f * 4]; fy[f] = list[f * 4 + 1] + 0.05; fz[f] = list[f * 4 + 2] }
  for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) {
    await rest()
    for (let i = 0; i < X; i++) {
      const r = IN[0] + (IN[1] * i) / (X - 1), a = (BEARING * j) / (Y - 1), px = r * Math.sin(a), pz = r * Math.cos(a), py = FLOOR + (TOP * k) / (Z - 1); let vx = 0, vy = 0, vz = 0, s = 0
      for (let f = 0; f < n; f++) { const dx = fx[f] - px, dy = fy[f] - py, dz = fz[f] - pz; if (dx * nx[f] + dz * nz[f] >= 0 || (pz > FACE || fz[f] > FACE) && hidden(px, py, pz, fx[f], fy[f], fz[f])) continue; const q = dx * dx + dy * dy + dz * dz, d = Math.sqrt(q) + 1e-4, e = past(-dy / d) / ((q + 0.12) * d); vx += dx * e; vy += dy * e; vz += dz * e; s += e * d }
      const o = ((k * Y + j) * X + i) * 4; room[o] = h(vx); room[o + 1] = h(vy); room[o + 2] = h(vz); room[o + 3] = h(s)
    }
  }
  /* On a wall: the lamps near by at every point, those farther off, whose light is even, at every eighth. */
  const NEAR = 2.4, X8 = Math.ceil(W / 8) + 1, Y8 = Math.ceil(H / 8) + 1, far = new Float64Array(X8 * Y8), soot = [0]
  const at = (side: number, i: number, j: number, near: boolean) => {
    const u = i / (W - 1), py = FLOOR + (TOP * j) / (H - 1), r = IN[0] + IN[1] * u, px = side === 0 ? r * S : side === 1 ? 4.5 * u : side === 2 ? GATE - 1e-3 : 1.8 * u, pz = side === 0 ? r * C : side === 1 ? FACE - 1e-3 : side === 2 ? FACE + 1e-3 + 1.549 * u : 22.55, wx = side === 0 ? -C : side === 2 ? -1 : 0, wz = side === 0 ? S : side === 2 ? 0 : -1; let e = 0, s = 0
    for (let f = 0; f < n; f++) {
      const dy = fy[f] - py; if (near && dy * dy > NEAR) continue; const dx = fx[f] - px, dz = fz[f] - pz, nl = dx * wx + dz * wz, q = dx * dx + dy * dy + dz * dz; if (nl <= 0 || (near ? q >= NEAR : q < NEAR / 2)) continue
      if (near && nl < 0.2 && dy < 0 && dy > -0.9 && old[f] > 0) { const wide = 0.045 - 0.07 * dy; s += old[f] * Math.exp(-(q - nl * nl - dy * dy) / (wide * wide)) * Math.min(1, -dy / 0.1) * (1 + dy / 0.9) }
      if ((pz > FACE || fz[f] > FACE) && hidden(px, py, pz, fx[f], fy[f], fz[f])) continue
      const share = q >= NEAR ? 1 : q <= NEAR / 2 ? 0 : (2 * q) / NEAR - 1, d = Math.sqrt(q); e += ((near ? 1 - share : share) * nl * past(-dy / d)) / (d * (q + 0.002))
    }
    soot[0] = s; return e
  }
  for (let side = 0; side < SIDES; side++) {
    for (let j = 0; j < Y8; j++) { await rest(); for (let i = 0; i < X8; i++) far[j * X8 + i] = at(side, i * 8, j * 8, false) }
    for (let j = 0; j < H; j++) {
      await rest(); const v = j / 8, j0 = Math.floor(v), b = v - j0
      for (let i = 0; i < W; i++) { const u = i / 8, i0 = Math.floor(u), a = u - i0, q = j0 * X8 + i0, wide = (far[q] * (1 - a) + far[q + 1] * a) * (1 - b) + (far[q + X8] * (1 - a) + far[q + X8 + 1] * a) * b, o = ((side * H + j) * W + i) * 4; wall[o] = h(at(side, i, j, true) + wide); wall[o + 1] = h(Math.min(0.62, soot[0])) }
    }
  }
  return { room, wall }
}
/** How many values the two pictures of the light hold. */
export const SIZES = { room: ROOM[0] * ROOM[1] * ROOM[2] * 4, wall: WALL[0] * WALL[1] * SIDES * 4 }
/** How bright one lamp is, and its colour. */
export const ROWS_TONE: readonly [number, number, number] = [0.042, 0.0245, 0.0108]
export async function rowsLight(half: readonly Row[], rest?: () => Promise<unknown>): Promise<Uniforms & { uRows: THREE.IUniform; uRowsWall: THREE.IUniform; uRowsTone: THREE.IUniform }> {
  const { room, wall } = (await fetched(SIZES, rest)) ?? (await lightIn(half, rest)), set = <T extends THREE.Texture>(t: T) => { t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t }
  return { uRows: { value: set(new THREE.Data3DTexture(room, ...ROOM)) }, uRowsWall: { value: set(new THREE.DataArrayTexture(wall, ...WALL, SIDES)) }, uRowsTone: { value: new THREE.Vector3(...ROWS_TONE) } }
}

/* ---- The bowls and the laths: one drawing. ---- */
const VS = `${HEAD}in vec3 position;in vec3 normal;in float of;in vec4 at;in vec4 way;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform mat4 uFrame;out vec3 vP;out vec3 vN;out vec3 vO;flat out float vOf;
#if defined(NEAR)||defined(FAR)
uniform vec3 cameraPosition;
#endif
#ifdef NEAR
in vec4 coarse;in float sides;
#endif
void main(){vec3 n=vec3(way.x,0.,way.y),a=vec3(n.z,0.,-n.x),p=position,t=normal;
#if defined(NEAR)||defined(FAR)
  float off=distance((modelMatrix*vec4(at.xyz,1.)).xyz,cameraPosition);
#endif
#ifdef FAR
  if(of<.5&&off<2.58)p=vec3(0.);
#endif
#ifdef NEAR
  if(coarse.x>0.){float k=1.-smoothstep(1.95,2.5,off),e=3.14159265/sides;vec2 h=normalize(position.xz);float c=cos(e)/cos(mod(atan(h.x,h.y),2.*e)-e);p=mix(vec3(h.x*coarse.x*c,coarse.y,h.y*coarse.x*c),p,k);t=mix(vec3(h.x*coarse.z,coarse.w,h.y*coarse.z),t,k);}
  if(off>2.6)p=vec3(0.);
#endif
  if(of>1.5)p.y*=way.w;else if(of>.5)p*=vec3(way.z/${STEP},step(.01,way.z),step(.01,way.z));if(of>1.5)p*=step(.01,way.w);vec4 w=modelMatrix*vec4(at.xyz+a*p.x+n*p.z+vec3(0.,p.y,0.),1.);vP=(uFrame*w).xyz;vN=mat3(uFrame)*(mat3(modelMatrix)*(a*t.x+n*t.z+vec3(0.,t.y,0.)));vO=vec3(p.x+at.w,p.yz);vOf=of;gl_Position=projectionMatrix*viewMatrix*w;}`
/** Brass that mirrors the room and the wall of flames across, and dark teak; both are lit by the flame that burns on them. */
const FS = `${HEAD}in vec3 vP;in vec3 vN;in vec3 vO;flat in float vOf;out vec4 o;uniform vec3 cameraPosition;${GIVE}${LOOK}${ROWS_ON}
void main(){vec3 v=normalize((uFrame*vec4(cameraPosition,1.)).xyz-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;float nv=max(dot(n,v),.04);vec3 all=rowsOn(vP,n,n),r=reflect(-v,n);
  if(vOf>.5){float g=vOf>1.5?vO.y*3.:vO.x*3.,s=vOf>1.5?vO.x:vO.y;g=.5+.22*sin(s*330.+sin(g*3.1+s*40.)*2.3)+.16*sin(s*790.+sin(g*7.3)*1.9+g*2.)+.12*sin(g*4.7+s*90.);o=give(mix(vec3(.052,.024,.010),vec3(.115,.056,.024),g)*(all*1.1+textureLod(uCap,n,7.).rgb*.5));return;}
  float wide;vec3 base=vec3(.78,.53,.24),L=image(vP,r,.05,wide)+rowsOn(vP+r*.6,r,r)*.55;float up=smoothstep(-.055,.004,vO.y);
  vec3 fire=vec3(-vO.x,.050-vO.y,.040-vO.z);float d=dot(fire,fire);L+=uRowsTone*(up*max(vO.y>-.03?1.:.25,0.)*.12/(d+.004));
  float f=pow(1.-nv,5.);o=give((base+(1.-base)*f)*L);}`
interface Shape { position: number[]; normal: number[]; of: number[]; index: number[] }
function bowl(s: Shape, sides: number) {
  const line = sides < 8 ? [[0.01, -0.06], [0.05, -0.03], [0.056, -0.004]] : sides < 20 ? [[0.01, -0.06], [0.04, -0.044], [0.055, -0.014], [0.056, -0.004], [0.05, -0.004], [0.001, -0.021]] : [[0.01, -0.06], [0.026, -0.055], [0.044, -0.04], [0.055, -0.014], [0.056, -0.004], [0.05, -0.004], [0.036, -0.018], [0.001, -0.021]], n0 = s.position.length / 3
  line.forEach(([r, y], i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], dy = b[1] - y + (y - a[1]), dr = b[0] - a[0], k = Math.hypot(dy, dr) || 1; for (let j = 0; j <= sides; j++) { const g = (2 * Math.PI * j) / sides, c = Math.cos(g), z = Math.sin(g); s.position.push(r * z, y, r * c); s.normal.push((dy / k) * z, -dr / k, (dy / k) * c); s.of.push(0) } })
  for (let i = 0; i < line.length - 1; i++) for (let j = 0; j < sides; j++) { const a = n0 + i * (sides + 1) + j, b = a + sides + 1; s.index.push(a, a + 1, b, b, a + 1, b + 1) }
}
/** A box from corner to corner; the faces listed are left out: nobody sees the back of a lath. */
function box(s: Shape, low: readonly number[], high: readonly number[], of: number, faces: readonly number[]) {
  for (const f of faces) { const a = f >> 1, up = f & 1, b = (a + 1) % 3, c = (a + 2) % 3, n0 = s.position.length / 3; for (let i = 0; i < 4; i++) { const p = [0, 0, 0], n = [0, 0, 0]; p[a] = up ? high[a] : low[a]; p[b] = i & 1 ? high[b] : low[b]; p[c] = i & 2 ? high[c] : low[c]; n[a] = up ? 1 : -1; s.position.push(...p); s.normal.push(...n); s.of.push(of) } s.index.push(...(up ? [n0, n0 + 1, n0 + 2, n0 + 2, n0 + 1, n0 + 3] : [n0, n0 + 2, n0 + 1, n0 + 1, n0 + 2, n0 + 3])) }
}
const atOf = (l: Row) => [l.x + l.nx * OFF, FLOOR + l.y, l.z + l.nz * OFF, Math.hypot(l.x, l.z)], wayOf = (l: Row) => [l.nx, l.nz, l.lath, l.post]
export function lampShape(rows: readonly Row[], sides: number): THREE.InstancedBufferGeometry {
  const s: Shape = { position: [], normal: [], of: [], index: [] }; bowl(s, sides)
  box(s, [-0.007, -0.07, -OFF + 0.03], [0.007, -0.054, 0.004], 0, [0, 1, 2, 3])
  box(s, [-STEP / 2, -0.086, -OFF + 0.018], [STEP / 2, -0.044, -OFF + 0.034], 1, [2, 3, 5]); box(s, [-0.016, -1, -OFF + 0.002], [0.016, 0, -OFF + 0.018], 2, [0, 1, 5])
  const g = new THREE.InstancedBufferGeometry(), put = (k: string, a: number[] | Float32Array, n: number) => g.setAttribute(k, new THREE.BufferAttribute(Float32Array.from(a), n)), per = (k: string, a: number[]) => g.setAttribute(k, new THREE.InstancedBufferAttribute(Float32Array.from(a), 4)); put('position', s.position, 3); put('normal', s.normal, 3); put('of', s.of, 1); g.setIndex(s.index)
  per('at', rows.flatMap(atOf)); per('way', rows.flatMap(wayOf)); g.instanceCount = rows.length
  const b = new THREE.Box3(), v = new THREE.Vector3(); for (const l of rows) b.expandByPoint(v.set(l.x, FLOOR + l.y, l.z)); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 0.9; return g
}
/** The lamps of one hall, so that the other is left out when nobody sees it. */
export function rowsMesh(rows: readonly Row[], u: Uniforms, light: Lighting, sides: number, far = false): THREE.Mesh {
  const m = new THREE.Mesh(lampShape(rows, sides), raw(VS, FS, { ...u, ...light }, { defines: { ...(far && { FAR: '' }), ...(light.uCap2 && { TWO: '' }), ...(light.uCap3 && { THREE_: '' }), ...(light.uDisc && { DISC: '' }) }, side: THREE.DoubleSide })); m.name = 'rows of lamps'; m.renderOrder = 2; return m
}

/** The bowls near the visitor on the smallest step of quality, where one would see the corners of the others: full and round. At the change, two and a half metres away, each stands exactly as the simpler one that it takes the place of, and grows round while one comes nearer. */
const SIDES_NEAR = 24, NEAR_BY = 2.6
/** The outline of the simpler bowl, how many pieces each of its lines becomes, and where their ends lie on the true curve. */
const SIMPLE = [[0.01, -0.06], [0.04, -0.044], [0.055, -0.014], [0.056, -0.004], [0.05, -0.004], [0.001, -0.021]], ROUND = [[[0.0215, -0.0572], [0.0315, -0.0515]], [[0.0472, -0.0345], [0.052, -0.0245]], [], [], []]
const upright = (line: readonly (readonly number[])[]) => line.map((_, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], dy = b[1] - a[1], dr = b[0] - a[0], k = Math.hypot(dy, dr) || 1; return [dy / k, -dr / k] })
export function nearShape(rows: readonly Row[]): THREE.InstancedBufferGeometry {
  const s: Shape = { position: [], normal: [], of: [], index: [] }, line: number[][] = [], simple: number[][] = [], N = upright(SIMPLE)
  SIMPLE.forEach((p, i) => { line.push(p); simple.push([...p, ...N[i]]); const q = SIMPLE[i + 1], between = ROUND[i] ?? []; between.forEach((r, j) => { const t = (j + 1) / (between.length + 1), m = (a: number, c: number) => a + (c - a) * t; line.push(r); simple.push([m(p[0], q[0]), m(p[1], q[1]), m(N[i][0], N[i + 1][0]), m(N[i][1], N[i + 1][1])]) }) })
  const M = upright(line), coarse: number[] = []
  line.forEach(([r, y], i) => { for (let j = 0; j <= SIDES_NEAR; j++) { const g = (2 * Math.PI * j) / SIDES_NEAR, x = Math.sin(g), z = Math.cos(g); s.position.push(r * x, y, r * z); s.normal.push(M[i][0] * x, M[i][1], M[i][0] * z); s.of.push(0); coarse.push(...simple[i]) } })
  for (let i = 0; i < line.length - 1; i++) for (let j = 0; j < SIDES_NEAR; j++) { const a = i * (SIDES_NEAR + 1) + j, b = a + SIDES_NEAR + 1; s.index.push(a, a + 1, b, b, a + 1, b + 1) }
  box(s, [-0.007, -0.07, -OFF + 0.03], [0.007, -0.054, 0.004], 0, [0, 1, 2, 3]); while (coarse.length < s.of.length * 4) coarse.push(0)
  const g = new THREE.InstancedBufferGeometry(), put = (k: string, a: number[], n: number) => g.setAttribute(k, new THREE.BufferAttribute(Float32Array.from(a), n)); put('position', s.position, 3); put('normal', s.normal, 3); put('of', s.of, 1); put('coarse', coarse, 4); g.setIndex(s.index)
  for (const [k, n] of [['at', 4], ['way', 4], ['sides', 1]] as const) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(rows.length * n), n).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; return g
}
/** Which lamps those are: near the eye and in its picture, both with a little to spare. */
export function nearOf(at: readonly (readonly number[])[], camera: THREE.Camera, view: THREE.Frustum): number[] {
  const e = camera.matrixWorld.elements, out: number[] = []; at.forEach((p, i) => { if (Math.hypot(p[0] - e[12], p[1] - e[13], p[2] - e[14]) < NEAR_BY + 0.12 && view.intersectsSphere(ball.set(spot.set(p[0], p[1], p[2]), 0.3))) out.push(i) }); return out
}
const ball = new THREE.Sphere(), spot = new THREE.Vector3(), seen = new THREE.Matrix4(), view = new THREE.Frustum()
export function rowsNear(walls: readonly (readonly Row[])[], u: Uniforms, light: Lighting): THREE.Mesh {
  const rows = walls.flat(), at = rows.map(atOf), way = rows.map(wayOf), sides = walls.flatMap((w) => w.map(() => (isHigh(w) ? 10 : 18))), g = nearShape(rows), m = new THREE.Mesh(g, rowsMesh([], u, light, 18).material), was = new THREE.Matrix4(), a = (k: string) => g.getAttribute(k) as THREE.InstancedBufferAttribute
  const stuff = m.material as THREE.RawShaderMaterial; stuff.defines = { ...stuff.defines, NEAR: '' }; m.name = 'rows of lamps near by'; m.renderOrder = 2; m.frustumCulled = false; m.raycast = () => {}
  m.userData.fullBowls = (c: THREE.Camera) => {
    c.updateMatrixWorld(); seen.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); if (seen.equals(was)) return; was.copy(seen)
    const l = nearOf(at, c, view.setFromProjectionMatrix(seen)); l.forEach((i, n) => { a('at').set(at[i], n * 4); a('way').set(way[i], n * 4); a('sides').set([sides[i]], n) }); g.instanceCount = l.length
    if (l.length) for (const [k, n] of [['at', 4], ['way', 4], ['sides', 1]] as const) { const q = a(k); q.clearUpdateRanges(); q.addUpdateRange(0, l.length * n); q.needsUpdate = true }
  }
  return m
}

/** The same lamps as the oil shows them: turned over and dark, so that they stand before the wall that stands in it. */
const UNDER_VS = VS.replace('uniform mat4 uFrame;', 'uniform mat4 uFrame;uniform vec3 cameraPosition;uniform vec4 uStill;out vec3 vW;').replace('gl_Position=projectionMatrix*viewMatrix*w;', `vW=w.xyz;{${TURN_OVER}}`)
const UNDER_FS = `${HEAD}in vec3 vP;in vec3 vN;in vec3 vO;in vec3 vW;flat in float vOf;out vec4 o;uniform vec3 cameraPosition;uniform vec4 uStill;uniform vec2 uMiddle;uniform vec3 uShows;${GIVE}${ROWS_ON}
void main(){${OVER_CUT}float steep=(eye+up)/length(vec3(go.xz,eye+up)),k=mix(uShows.x,uShows.y,pow(1.-steep,3.))*exp(-up/uShows.z);vec3 n=normalize(vN);
  o=vec4(give((vOf>.5?vec3(.08,.038,.016):vec3(.5,.32,.13))*(rowsOn(vP,n,n)*1.5+uRowsTone*3.)).rgb*k,.7*(1.-smoothstep(3.,7.,up)));}`
export function rowsUnder(all: readonly Row[], u: Uniforms, light: Lighting): THREE.Mesh {
  const s = STILL.lamp, rows = all.filter((l) => l.y < 5.6) /* what hangs higher the oil no longer shows */, m = new THREE.Mesh(lampShape(rows, 6), raw(UNDER_VS, UNDER_FS, { ...u, ...light, uStill: { value: new THREE.Vector4(s.y, s.from, s.to, s.core) }, uMiddle: { value: new THREE.Vector2(...TURNED.lamp.middle) }, uShows: { value: new THREE.Vector3(...TURNED.lamp.shows) } }, { side: THREE.DoubleSide, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.name = 'rows of lamps under the oil'; m.renderOrder = 11.6; { const b = m.geometry.boundingSphere!; b.radius += b.center.y - FLOOR; b.center.y = FLOOR } m.raycast = () => {}; return m
}
