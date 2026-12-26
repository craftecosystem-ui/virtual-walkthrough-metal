import * as THREE from 'three'

type V3 = [number, number, number]
export interface Beam { at: V3; to: V3; power: V3; /** A lamp that shines to all sides: how wide it is. */ round?: number; size?: [number, number]; spread?: number; cone?: number; blend?: number; axis?: V3 }
export interface Grid { vector: THREE.Data3DTexture; colour: THREE.Data3DTexture; low: THREE.Vector3; per: THREE.Vector3 }
const RAD = Math.PI / 180, less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], long = (a: V3) => Math.hypot(a[0], a[1], a[2]), one = (a: V3): V3 => { const l = long(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

interface Spark { p: V3; d: V3; c: V3; lum: number; half: number; gain: number; tan: number; inner: number; outer: number; spot: boolean }
function sparksOf(beams: readonly Beam[]): Spark[] {
  return beams.flatMap((b): Spark[] => {
    const d = one(less(b.to, b.at)), lum = 0.2126 * b.power[0] + 0.7152 * b.power[1] + 0.0722 * b.power[2], c: V3 = [b.power[0] / lum, b.power[1] / lum, b.power[2] / lum]
    if (b.cone) { const outer = Math.cos((b.cone * RAD) / 2), inner = outer + (1 - outer) * (b.blend ?? 0.5); return [{ p: b.at, d, c, lum: lum / (4 * Math.PI), half: 0, gain: 1, tan: 0, inner, outer, spot: true }] }
    const [l] = b.size ?? [0.3, 0.3], half = Math.min(89, (b.spread ?? 180) / 2) * RAD, tan = Math.tan(half), gain = 1 / Math.max(1e-3, tan - half), side = b.axis ? one(b.axis) : one(cross(Math.abs(d[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0], d)), n = l > 1 ? 5 : 1
    return Array.from({ length: n }, (_, i) => { const k = ((i + 0.5) / n - 0.5) * l; return { p: [b.at[0] + side[0] * k, b.at[1] + side[1] * k, b.at[2] + side[2] * k] as V3, d, c, lum: (0.25 * lum) / n, half, gain: (b.spread ?? 180) >= 179 ? 0 : gain, tan, inner: 0, outer: 0, spot: false } })
  })
}
function fall(s: Spark, cos: number) {
  if (s.spot) { const k = Math.min(1, Math.max(0, (cos - s.outer) / Math.max(1e-4, s.inner - s.outer))); return k * k * (3 - 2 * k) }
  if (cos <= 0) return 0; if (!s.gain) return cos; const t = Math.sqrt(Math.max(0, 1 - cos * cos)) / cos; return cos * Math.max(0, (s.tan - t) * s.gain)
}
export function gather(list: readonly Spark[], x: number, y: number, z: number) {
  let vx = 0, vy = 0, vz = 0, all = 0, r = 0, g = 0, b = 0
  for (const s of list) { const dx = s.p[0] - x, dy = s.p[1] - y, dz = s.p[2] - z, q = Math.max(0.04, dx * dx + dy * dy + dz * dz), l = Math.sqrt(q), cos = -(dx * s.d[0] + dy * s.d[1] + dz * s.d[2]) / l, e = (s.lum * fall(s, cos)) / q; if (e <= 0) continue; vx += (dx / l) * e; vy += (dy / l) * e; vz += (dz / l) * e; all += e; r += s.c[0] * e; g += s.c[1] * e; b += s.c[2] * e }
  return { v: [vx, vy, vz] as V3, all, c: (all ? [r / all, g / all, b / all] : [1, 1, 1]) as V3 }
}
/** For a place with many round lamps far apart, such as the open air about the Bell: every cell names the four that light it most, and each is reckoned from its own place. One direction for all of them would lose their highlights. */
export const lampsOnly = (beams: readonly Beam[] | undefined): beams is readonly Beam[] => !!beams?.length && beams.length < 255 && beams.every((b) => b.round !== undefined)
export function strongest(lamps: readonly { at: V3; lum: number }[], x: number, y: number, z: number, soft: number): [number, number, number, number] {
  const who: [number, number, number, number] = [255, 255, 255, 255], most = [0, 0, 0, 0]
  for (let i = 0; i < lamps.length; i++) { const p = lamps[i].at, e = lamps[i].lum / ((p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2 + soft); if (e <= most[3]) continue; let k = 3; while (k > 0 && e > most[k - 1]) { most[k] = most[k - 1]; who[k] = who[k - 1]; k-- } most[k] = e; who[k] = i }
  return who
}
export function lampsOf(beams: readonly Beam[], box: THREE.Box3, cell = 4): Grid {
  const low = box.min.clone().subScalar(0.25), size = box.max.clone().addScalar(0.25).sub(low), [X, Y, Z] = [size.x, size.y, size.z].map((s) => Math.min(48, Math.max(2, Math.ceil(s / cell)))), who = new Uint8Array(X * Y * Z * 4), soft = ((size.x / X) ** 2 + (size.y / Y) ** 2 + (size.z / Z) ** 2) / 12
  const lamps = beams.map((b) => ({ at: b.at, lum: 0.2126 * b.power[0] + 0.7152 * b.power[1] + 0.0722 * b.power[2] }))
  for (let k = 0, i = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let l = 0; l < X; l++, i += 4) who.set(strongest(lamps, low.x + ((l + 0.5) / X) * size.x, low.y + ((j + 0.5) / Y) * size.y, low.z + ((k + 0.5) / Z) * size.z, soft), i)
  const n = beams.length, list = new Float32Array(n * 8); beams.forEach((b, i) => { list.set([...b.at, (b.round ?? 0) ** 2], i * 4); list.set(b.power.map((v) => v / (4 * Math.PI)), (n + i) * 4) })
  const near = (t: THREE.Data3DTexture) => { t.minFilter = t.magFilter = THREE.NearestFilter; return t }
  return { vector: near(block(who, X, Y, Z, THREE.UnsignedByteType)), colour: near(block(list, n, 2, 1, THREE.FloatType)), low, per: new THREE.Vector3(1 / size.x, 1 / size.y, 1 / size.z) }
}
export const MERGED = 10
/** A rough floor seen at a flat angle mirrors lamps that are far ahead, and there are more of them than four. Neighbours are merged, those first that lie closest together as seen from the floor, until a few wide lamps are left that stand for all. */
export function merged(lamps: readonly Beam[], from: readonly V3[], n = MERGED): { at: V3; tone: V3; wide: number }[] {
  const c = lamps.map((b) => ({ at: [...b.at] as V3, tone: b.power.map((v) => v / (4 * Math.PI)) as V3, lum: (0.2126 * b.power[0] + 0.7152 * b.power[1] + 0.0722 * b.power[2]) / (4 * Math.PI), wide: (b.round ?? 0) ** 2 }))
  while (c.length > n) {
    const seen = from.map((p) => { const l = c.map((x) => { const d = less(x.at, p), q = Math.max(1, d[0] ** 2 + d[1] ** 2 + d[2] ** 2); return { u: one(d), e: x.lum / q } }), all = l.reduce((s, x) => s + x.e, 0); for (const x of l) x.e /= all; return l }); let least = Infinity, i = 0, k = 1
    for (let a = 0; a < c.length; a++) for (let b = a + 1; b < c.length; b++) { let cost = 0; for (const l of seen) { const x = l[a], y = l[b]; cost += ((1 - x.u[0] * y.u[0] - x.u[1] * y.u[1] - x.u[2] * y.u[2]) * x.e * y.e) / (x.e + y.e) } if (cost < least) { least = cost; i = a; k = b } }
    const a = c[i], b = c[k], lum = a.lum + b.lum, at = a.at.map((v, m) => (v * a.lum + b.at[m] * b.lum) / lum) as V3, far = (x: V3) => (4 / 3) * long(less(x, at)) ** 2
    c[i] = { at, tone: a.tone.map((v, m) => v + b.tone[m]) as V3, lum, wide: (a.lum * (a.wide + far(a.at)) + b.lum * (b.wide + far(b.at))) / lum }; c.splice(k, 1)
  }
  return c.map(({ at, tone, wide }) => ({ at, tone, wide }))
}
const FLAME: V3 = [1, 0.6, 0.25], FLAME_POWER = 12.3
export function nearOf(list: Float32Array, reach = 1.6, cell = 0.25): Grid & { tone: THREE.Vector3 } {
  const box = new THREE.Box3(), at = new THREE.Vector3(); for (let i = 0; i < list.length; i += 4) box.expandByPoint(at.set(list[i], list[i + 1] + list[i + 3] * 0.5, list[i + 2])); box.expandByScalar(reach)
  const low = box.min, size = box.getSize(new THREE.Vector3()), n = [size.x, size.y, size.z].map((s) => Math.min(128, Math.max(4, Math.ceil(s / cell)))), [X, Y, Z] = n, sum = new Float32Array(X * Y * Z * 4), step = [size.x / X, size.y / Y, size.z / Z], from = (v: number, k: number) => Math.max(0, Math.floor(v / step[k] - 0.5)), to = (v: number, k: number) => Math.min(n[k] - 1, Math.ceil(v / step[k] - 0.5))
  for (let f = 0; f < list.length; f += 4) {
    const px = list[f] - low.x, py = list[f + 1] + list[f + 3] * 0.5 - low.y, pz = list[f + 2] - low.z, power = FLAME_POWER * list[f + 3] ** 2, z1 = to(pz + reach, 2), y1 = to(py + reach, 1), x1 = to(px + reach, 0), x0 = from(px - reach, 0), y0 = from(py - reach, 1)
    for (let k = from(pz - reach, 2); k <= z1; k++) for (let j = y0; j <= y1; j++) for (let l = x0; l <= x1; l++) { const dx = px - (l + 0.5) * step[0], dy = py - (j + 0.5) * step[1], dz = pz - (k + 0.5) * step[2], q = dx * dx + dy * dy + dz * dz, w = 1 - q / (reach * reach); if (w <= 0) continue; const e = (power * w * w) / (q + 0.01), d = e / Math.sqrt(q + 1e-6), i = ((k * Y + j) * X + l) * 4; sum[i] += dx * d; sum[i + 1] += dy * d; sum[i + 2] += dz * d; sum[i + 3] += e }
  }
  const v = new Uint16Array(sum.length), h = THREE.DataUtils.toHalfFloat; for (let i = 0; i < sum.length; i += 4) { const all = sum[i + 3]; if (!all) continue; v[i] = h(sum[i]); v[i + 1] = h(sum[i + 1]); v[i + 2] = h(sum[i + 2]); v[i + 3] = h(Math.max(0, 1 - Math.hypot(sum[i], sum[i + 1], sum[i + 2]) / all)) }
  const vector = block(v, X, Y, Z, THREE.HalfFloatType); return { vector, colour: vector, low, per: new THREE.Vector3(1 / size.x, 1 / size.y, 1 / size.z), tone: new THREE.Vector3(...FLAME) }
}
const block = (data: Uint16Array | Uint8Array | Float32Array, X: number, Y: number, Z: number, type: THREE.TextureDataType) => { const t = new THREE.Data3DTexture(data as never, X, Y, Z); t.type = type; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 4; t.needsUpdate = true; return t }
export const beamsAt = (beams: readonly Beam[], x: number, y: number, z: number) => gather(sparksOf(beams), x, y, z)

const APART = Math.cos(35 * RAD)
/** The two lights that a room throws on a work standing at a place: the strongest lamp and the strongest from another side, each with what comes from near its own direction. */
export function pairAt(beams: readonly Beam[], x: number, y: number, z: number): { from: V3; light: V3 }[] {
  const all = sparksOf(beams).map((s) => gather([s], x, y, z)).filter((g) => g.all > 0).sort((a, b) => b.all - a.all), cos = (a: V3, b: V3) => (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (long(a) * long(b) || 1)
  const first = all[0]; if (!first) return []; const other = all.find((g) => cos(g.v, first.v) < APART), heads = other ? [first, other] : [first], sums = heads.map(() => ({ from: [0, 0, 0] as V3, light: [0, 0, 0] as V3 }))
  for (const g of all) { const k = heads.length > 1 && cos(g.v, heads[1].v) > cos(g.v, heads[0].v) ? 1 : 0; for (let i = 0; i < 3; i++) { sums[k].from[i] += g.v[i]; sums[k].light[i] += g.c[i] * g.all } }
  return sums.map((s) => ({ from: one(s.from), light: s.light }))
}
export function gridOf(beams: readonly Beam[], box: THREE.Box3, cell = 0.5): Grid {
  const list = sparksOf(beams), low = box.min.clone().subScalar(0.25), size = box.max.clone().addScalar(0.25).sub(low), n = [size.x, size.y, size.z].map((s) => Math.min(56, Math.max(4, Math.ceil(s / cell)))), [X, Y, Z] = n, v = new Uint16Array(X * Y * Z * 4), c = new Uint8Array(X * Y * Z * 4), h = THREE.DataUtils.toHalfFloat
  for (let k = 0, i = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let l = 0; l < X; l++, i += 4) {
    const q = gather(list, low.x + ((l + 0.5) / X) * size.x, low.y + ((j + 0.5) / Y) * size.y, low.z + ((k + 0.5) / Z) * size.z), s = long(q.v), top = Math.max(...q.c)
    for (let m = 0; m < 3; m++) { v[i + m] = h(q.v[m]); c[i + m] = Math.round((255 * q.c[m]) / top) } v[i + 3] = h(q.all ? 1 - s / q.all : 0); c[i + 3] = 255
  }
  return { vector: block(v, X, Y, Z, THREE.HalfFloatType), colour: block(c, X, Y, Z, THREE.UnsignedByteType), low, per: new THREE.Vector3(1 / size.x, 1 / size.y, 1 / size.z) }
}
