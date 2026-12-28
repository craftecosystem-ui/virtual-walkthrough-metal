import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'

export interface Bell { hull: { axis: [number, number]; profile: [number, number][] }; outer: { of: string; walls?: { of: string[] } } }
interface Faces { at: Float32Array; skin: Uint16Array; names: string[] }
type V = [number, number, number]
/** Below this height the engine gives a wall no outer face (`turnedOut` in src/metal/world/shell.ts). */
const LOW = 1.9
/** What hangs or runs round at the rim, cloths and hoops, is no wall. */
const RIM = 2.6
/** So much further in than an unnamed wall the next drawn face has to lie before it counts as a look inside. */
const BEHIND = 1.2
const OUTSIDE = 'its outer face'

export async function faces(file: string): Promise<Faces> {
  await MeshoptDecoder.ready; const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(file), at: number[] = [], skin: number[] = [], names: string[] = [], e: number[] = []
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(), m = node.getWorldMatrix(); if (!mesh) continue
    for (const p of mesh.listPrimitives()) {
      const a = p.getAttribute('POSITION')!, ix = p.getIndices(), name = p.getMaterial()?.getName() ?? ''; let k = names.indexOf(name); if (k < 0) k = names.push(name) - 1
      const n = ix ? ix.getCount() : a.getCount(); for (let i = 0; i < n; i++) { a.getElement(ix ? ix.getScalar(i) : i, e); const [x, y, z] = e; at.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]); if (i % 3 === 0) skin.push(k) }
    }
  }
  return { at: Float32Array.from(at), skin: Uint16Array.from(skin), names }
}

/** The shape with the outer faces that the engine gives the named walls: each turned round, once for every layer, so far out along its own normal. */
function dressed(f: Faces, named: ReadonlySet<string>, layers: readonly number[]): Faces {
  const at: number[] = [], skin: number[] = [], names = [...f.names, OUTSIDE], a = f.at
  for (let i = 0; i < f.skin.length; i++) {
    const o = i * 9; if (!named.has(f.names[f.skin[i]]) || a[o + 1] + a[o + 4] + a[o + 7] <= 3 * LOW) continue
    const ux = a[o + 3] - a[o], uy = a[o + 4] - a[o + 1], uz = a[o + 5] - a[o + 2], vx = a[o + 6] - a[o], vy = a[o + 7] - a[o + 1], vz = a[o + 8] - a[o + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n) || 1
    for (const by of layers) { for (const k of [0, 2, 1]) for (let j = 0; j < 3; j++) at.push(a[o + k * 3 + j] - (n[j] / l) * by); skin.push(names.length - 1) }
  }
  const all = new Float32Array(a.length + at.length); all.set(a); all.set(at, a.length); const who = new Uint16Array(f.skin.length + skin.length); who.set(f.skin); who.set(skin, f.skin.length); return { at: all, skin: who, names }
}

const radius = (h: Bell['hull'], y: number) => { const p = h.profile; let i = 0; while (i + 2 < p.length && y > p[i + 1][1]) i++; const [r0, y0] = p[i], [r1, y1] = p[i + 1]; return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0) }

/** Looks at a bell from outside along parallel lines, from `round` sides at each of the `heights` (degrees, 90 is from straight above), and says in square metres through the back of which skins one sees its inside: the wall is one layer, its back is not drawn, and only the skins that `outer` names get a face outside. Joints between two pieces that have one are not asked for here. */
export function seenThrough(whole: Faces, bell: Bell, { layers = [0.05] as readonly number[], round = 12, heights = [-25, 0, 25, 55, 90], cell = 0.12, both = [] as string[] } = {}): Map<string, { most: number; from: [number, number]; at: V }> {
  const named = new Set(bell.outer.walls?.of ?? []), f = dressed(whole, named, layers), wall = f.names.map((n) => n === bell.outer.of), two = f.names.map((n) => both.includes(n)), [cx, cz] = bell.hull.axis, out = new Map<string, { most: number; from: [number, number]; at: V }>(), n = f.skin.length, N = Math.ceil(44 / cell)
  const drawn = new Float32Array(N * N), back = new Float32Array(N * N), who = new Uint16Array(N * N)
  for (const up of heights) for (let s = 0; s < (up === 90 ? 1 : round); s++) {
    const t = (s / round) * 2 * Math.PI, c = Math.cos((up * Math.PI) / 180), d: V = [-Math.cos(t) * c, -Math.sin((up * Math.PI) / 180), -Math.sin(t) * c], u: V = [-Math.sin(t), 0, Math.cos(t)], w: V = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]
    drawn.fill(1e9); back.fill(1e9)
    for (let i = 0; i < n; i++) {
      const o = i * 9, a = f.at, ax = a[o] - cx, ay = a[o + 1] - 8, az = a[o + 2] - cz, bx = a[o + 3] - cx, by = a[o + 4] - 8, bz = a[o + 5] - cz, qx = a[o + 6] - cx, qy = a[o + 7] - 8, qz = a[o + 8] - cz, k = f.skin[i]
      const nx = (by - ay) * (qz - az) - (bz - az) * (qy - ay), ny = (bz - az) * (qx - ax) - (bx - ax) * (qz - az), nz = (bx - ax) * (qy - ay) - (by - ay) * (qx - ax), away = nx * d[0] + ny * d[1] + nz * d[2] > 0, y = (ay + by + qy) / 3 + 8, shown = !away || two[k] || wall[k] || k === f.names.length - 1
      if (!shown) { const x = (ax + bx + qx) / 3, z = (az + bz + qz) / 3, r = Math.hypot(x, z), top = bell.hull.profile[bell.hull.profile.length - 1][1]; if (named.has(f.names[k]) || y < RIM || (y < top - 1 && r < radius(bell.hull, y) - 1.5) || (nx * x + nz * z) > 0.2 * Math.hypot(nx, nz) * r && ny > 0) continue }
      const au = ax * u[0] + ay * u[1] + az * u[2], av = ax * w[0] + ay * w[1] + az * w[2], ad = ax * d[0] + ay * d[1] + az * d[2], bu = bx * u[0] + by * u[1] + bz * u[2], bv = bx * w[0] + by * w[1] + bz * w[2], bd = bx * d[0] + by * d[1] + bz * d[2], qu = qx * u[0] + qy * u[1] + qz * u[2], qv = qx * w[0] + qy * w[1] + qz * w[2], qd = qx * d[0] + qy * d[1] + qz * d[2], area = (bu - au) * (qv - av) - (bv - av) * (qu - au); if (Math.abs(area) < 1e-9) continue
      const x0 = Math.max(0, Math.ceil((Math.min(au, bu, qu) + 22) / cell)), x1 = Math.min(N - 1, Math.floor((Math.max(au, bu, qu) + 22) / cell)), y0 = Math.max(0, Math.ceil((Math.min(av, bv, qv) + 22) / cell)), y1 = Math.min(N - 1, Math.floor((Math.max(av, bv, qv) + 22) / cell))
      for (let j = y0; j <= y1; j++) for (let g = x0; g <= x1; g++) {
        const pu = g * cell - 22, pv = j * cell - 22, B = ((pu - au) * (qv - av) - (pv - av) * (qu - au)) / area, C = ((bu - au) * (pv - av) - (bv - av) * (pu - au)) / area; if (B < -1e-4 || C < -1e-4 || B + C > 1.0001) continue
        const z = ad + B * (bd - ad) + C * (qd - ad), m = j * N + g; if (shown) { if (z < drawn[m]) drawn[m] = z } else if (z < back[m]) { back[m] = z; who[m] = k }
      }
    }
    const sum = new Map<number, [number, number]>(); for (let m = 0; m < N * N; m++) if (back[m] < 1e8 && drawn[m] > back[m] + BEHIND) { const q = sum.get(who[m]) ?? [0, m]; q[0] += cell * cell; sum.set(who[m], q) }
    for (const [k, [m2, m]] of sum) { const name = f.names[k], was = out.get(name); if (was && was.most >= m2) continue; const pu = (m % N) * cell - 22, pv = Math.floor(m / N) * cell - 22, z = back[m]; out.set(name, { most: m2, from: [Math.round((t * 180) / Math.PI), up], at: [0, 1, 2].map((i) => +(u[i] * pu + w[i] * pv + d[i] * z + [cx, 8, cz][i]).toFixed(1)) as V }) }
  }
  return out
}
