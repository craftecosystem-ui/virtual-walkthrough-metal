import * as THREE from 'three'

type V3 = [number, number, number]
export interface Beam { at: V3; to: V3; power: V3; /** A lamp that shines to all sides: how wide it is. */ round?: number; size?: [number, number]; spread?: number; cone?: number; blend?: number; axis?: V3 }
export interface Grid { vector: THREE.Data3DTexture; colour: THREE.Data3DTexture; low: THREE.Vector3; per: THREE.Vector3 }
const RAD = Math.PI / 180, less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], long = (a: V3) => Math.hypot(a[0], a[1], a[2]), one = (a: V3): V3 => { const l = long(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

interface Spark { p: V3; d: V3; c: V3; lum: number; half: number; gain: number; tan: number; inner: number; outer: number; spot: boolean; /** Half its length times half its width, m². */ wide: number }
export function sparksOf(beams: readonly Beam[]): Spark[] {
  return beams.flatMap((b): Spark[] => {
    const d = one(less(b.to, b.at)), lum = 0.2126 * b.power[0] + 0.7152 * b.power[1] + 0.0722 * b.power[2], c: V3 = [b.power[0] / lum, b.power[1] / lum, b.power[2] / lum]
    if (b.cone) { const outer = Math.cos((b.cone * RAD) / 2), inner = outer + (1 - outer) * (b.blend ?? 0.5); return [{ p: b.at, d, c, lum: lum / (4 * Math.PI), half: 0, gain: 1, tan: 0, inner, outer, spot: true, wide: 0.0025 }] }
    const [l, w] = b.size ?? [0.3, 0.3], half = Math.min(89, (b.spread ?? 180) / 2) * RAD, tan = Math.tan(half), gain = 1 / Math.max(1e-3, tan - half), side = b.axis ? one(b.axis) : one(cross(Math.abs(d[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0], d)), n = l > 1 ? 5 : 1, over = one(cross(d, side)), rows = w >= 2 ? 3 : 1, all = n * rows
    return Array.from({ length: all }, (_, i) => { const k = (((i % n) + 0.5) / n - 0.5) * l, q = ((Math.floor(i / n) + 0.5) / rows - 0.5) * w; return { p: [0, 1, 2].map((m) => b.at[m] + side[m] * k + (rows > 1 ? over[m] * q : 0)) as V3, d, c, lum: (0.25 * lum) / all, half, gain: (b.spread ?? 180) >= 179 ? 0 : gain, tan, inner: 0, outer: 0, spot: false, wide: Math.max(0.0025, (l * w) / (4 * all)) } })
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
/** For the highlights only: every cell names the lamps that light it most, wherever in the cell their light falls, and places left over go to those its neighbours name; `list` holds each lamp as it is. The rest stays in the grid of one direction. With each name goes a bit for every corner of the cell (x, then y, then z): whether all cells that meet there and have a surface turned to the lamp name it, lit or in shade: in shade too its share must run out and not break off. Between the corners its share runs smoothly, so that no lamp ends at the wall of a cell. */
export const DRAWN = 6
/** How many lamps each cell names, the strongest first. A smooth surface seen at a flat angle mirrors lamps that are far from being its strongest: in the Lamp's vault 24 names hold 98 % of what it mirrors, and six as little as 2 %. */
export const NAMED = 24
/** The numbers of a cell: eight with three names each, then six with the corners of four names each, and two that say nothing. */
export const WORDS = 16
/** Texels of the table that make one cell: they lie side by side along x. */
export const TEXELS = WORDS / 4
const BITS = 8
export interface Apart { who: THREE.Data3DTexture; list: THREE.DataTexture; seen: number[][] | null }
export const cellsIn = (box: THREE.Box3, cell = 0.5) => { const low = box.min.clone().subScalar(0.25), size = box.max.clone().addScalar(0.25).sub(low), [X, Y, Z] = [size.x, size.y, size.z].map((s) => Math.min(56, Math.max(4, Math.ceil(s / cell)))); return { low, size, cells: [X, Y, Z] as V3 } }
const lampsWhole = (beams: readonly Beam[]) => beams.map((b) => { const l = sparksOf([b]), s = l[0], [a, w] = s.spot ? [0, 0] : (b.size ?? [0.3, 0.3]), long_ = l.length > 1 || a > 4 * w ? a / 2 : 0, side = !long_ ? ([1, 0, 0] as V3) : b.axis ? one(b.axis) : one(cross(Math.abs(s.d[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0], s.d)); return { ...s, p: b.at, lum: s.lum * l.length, side, a: long_, w: s.spot ? Math.max(0.05, b.round ?? 0) : long_ ? w / 2 : Math.sqrt(a * w) / 2, reach: long_ ** 2 } })
type Whole = ReturnType<typeof lampsWhole>[number]
const listOf = (all: readonly Whole[]) => { const n = all.length, list = new Float32Array(n * 16); all.forEach((s, i) => { list.set([...s.p, s.spot ? 1 : s.gain ? 0 : -1], i * 4); list.set([...s.d, s.spot ? s.inner : s.tan], (n + i) * 4); list.set([...s.c.map((v) => v * s.lum), s.spot ? s.outer : s.gain], (2 * n + i) * 4); list.set([...s.side.map((v) => v * s.a), s.w], (3 * n + i) * 4) }); /* a file cannot tell -0 from 0, and the sum below would */ for (let i = 0; i < list.length; i++) list[i] += 0; return list }
const sumOf = (list: Float32Array) => { let s = 2166136262; for (const v of new Uint32Array(list.buffer)) s = Math.imul(s ^ v, 16777619); return s >>> 0 }
/** What the packer has chosen: the names in all cells, how many cells there are, and a sum over the lamps they were chosen from. */
export interface Named { who: Uint32Array; cells: V3; of: number; /** Cell after cell how many more lamps it sees than it names, and which. Empty where nobody asked what a cell sees. */ more: Uint16Array }
/** `seen`: whether anything in a cell sees a lamp, `faces`: whether a surface there is turned to it. The packer knows the walls; without it a lamp behind a wall is named too. */
export function namesOf(beams: readonly Beam[], box: THREE.Box3, seen?: (lamp: number, cell: number, faces?: boolean) => boolean): Named {
  const { low, size, cells: [X, Y, Z] } = cellsIn(box), all = lampsWhole(beams)
  const half = [size.x / X / 2, size.y / Y / 2, size.z / Z / 2], [hx, hy, hz] = half, big = Math.hypot(hx, hy, hz), near = (v: number, h: number) => (v > h ? h : v < -h ? -h : v)
  const at = (s: Whole, dx: number, dy: number, dz: number) => { const q = Math.max(0.04, dx * dx + dy * dy + dz * dz + s.reach), r = Math.sqrt(q); return (s.lum * fall(s, Math.min(1, (dx * s.d[0] + dy * s.d[1] + dz * s.d[2] + 0.6 * Math.sqrt(s.reach)) / r))) / q }
  /** The most a lamp gives in a cell: at its middle, or where the axis of the lamp comes nearest to it. */
  const most_ = (s: Whole, x: number, y: number, z: number) => {
    const dx = x - s.p[0], dy = y - s.p[1], dz = z - s.p[2], t = Math.max(0, dx * s.d[0] + dy * s.d[1] + dz * s.d[2]), ax = near(s.d[0] * t - dx, hx), ay = near(s.d[1] * t - dy, hy), az = near(s.d[2] * t - dz, hz), far = Math.max(0.2, Math.hypot(dx, dy, dz) - big)
    return s.lum / (far * far) <= floor_ ? 0 : Math.max(at(s, dx, dy, dz), at(s, dx + ax, dy + ay, dz + az))
  }
  let floor_ = 0; const count = X * Y * Z, own = new Int16Array(count * NAMED).fill(-1), gives = new Float32Array(count * NAMED)
  const enter = (to: Int16Array, how: Float32Array, i: number, n: number, e: number) => { let m = NAMED - 1; while (m > 0 && e > how[i + m - 1]) { how[i + m] = how[i + m - 1]; to[i + m] = to[i + m - 1]; m-- } how[i + m] = e; to[i + m] = n }
  for (let k = 0, c = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let l = 0; l < X; l++, c++) {
    const i = c * NAMED, x = low.x + ((l + 0.5) / X) * size.x, y = low.y + ((j + 0.5) / Y) * size.y, z = low.z + ((k + 0.5) / Z) * size.z
    for (let n = 0; n < all.length; n++) { const e = ((floor_ = gives[i + NAMED - 1]), most_(all[n], x, y, z)); if (e > gives[i + NAMED - 1] && (!seen || seen(n, c))) enter(own, gives, i, n, e) }
  }
  const told = own.slice(), has = new Uint8Array(count * all.length), kept = new Uint8Array(count * all.length), named = (c: number, n: number) => has[c * all.length + n] === 1; told.forEach((n, i) => { if (n >= 0) has[Math.floor(i / NAMED) * all.length + n] = 1 })
  const faces = (c: number, n: number) => { const key = c * all.length + n; const v = kept[key]; if (v) return v === 2; { floor_ = 0; const l = c % X, j = Math.floor(c / X) % Y, k = Math.floor(c / X / Y); const y = seen ? seen(n, c, true) : most_(all[n], low.x + ((l + 0.5) / X) * size.x, low.y + ((j + 0.5) / Y) * size.y, low.z + ((k + 0.5) / Z) * size.z) > 0; kept[key] = y ? 2 : 1; return y } }
  for (let k = 0, c = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let l = 0; l < X; l++, c++) {
    const i = c * NAMED; let free = own.subarray(i, i + NAMED).indexOf(-1); if (free < 0) continue; const more = new Map<number, number>()
    for (let z = Math.max(0, k - 1); z <= Math.min(Z - 1, k + 1); z++) for (let y = Math.max(0, j - 1); y <= Math.min(Y - 1, j + 1); y++) for (let x = Math.max(0, l - 1); x <= Math.min(X - 1, l + 1); x++) for (let o = ((z * Y + y) * X + x) * NAMED, m = 0; m < NAMED && own[o + m] >= 0; m++) if (gives[o + m] > (more.get(own[o + m]) ?? 0)) more.set(own[o + m], gives[o + m])
    for (const [n] of [...more].sort((a, b) => b[1] - a[1] || a[0] - b[0])) { if (free === NAMED) break; if (!named(c, n) && faces(c, n)) { told[i + free++] = n; has[c * all.length + n] = 1 } }
  }
  const who = new Uint32Array(count * WORDS)
  for (let k = 0, c = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let l = 0; l < X; l++, c++) for (let m = 0; m < NAMED; m++) {
    const n = told[c * NAMED + m]; who[c * WORDS + ((m / 3) | 0)] |= (n < 0 ? 1023 : n) << (10 * (m % 3)); if (n < 0) continue; let by = 0
    for (let q = 0; q < 8; q++) { let all_ = true; for (let r = 1; r < 8 && all_; r++) { const x = r & 1 ? l + (q & 1 ? 1 : -1) : l, y = r & 2 ? j + (q & 2 ? 1 : -1) : j, z = r & 4 ? k + (q & 4 ? 1 : -1) : k; if (x >= 0 && y >= 0 && z >= 0 && x < X && y < Y && z < Z && !named((z * Y + y) * X + x, n) && faces((z * Y + y) * X + x, n)) all_ = false } if (all_) by |= 1 << q }
    who[c * WORDS + BITS + (m >> 2)] |= by << (8 * (m & 3))
  }
  const more: number[] = []; if (seen) for (let c = 0; c < count; c++) {
    const i = c * NAMED, l: number[] = []; if (told[i + NAMED - 1] >= 0) { let sum = 0; for (let m = 0; m < NAMED; m++) sum += gives[i + m]; const x = low.x + (((c % X) + 0.5) / X) * size.x, y = low.y + (((Math.floor(c / X) % Y) + 0.5) / Y) * size.y, z = low.z + ((Math.floor(c / X / Y) + 0.5) / Z) * size.z; floor_ = sum * 0.01; for (let n = 0; n < all.length; n++) if (!named(c, n) && most_(all[n], x, y, z) > floor_ && seen(n, c)) l.push(n) }
    more.push(l.length, ...l)
  }
  return { who, cells: [X, Y, Z], of: sumOf(listOf(all)), more: Uint16Array.from(more) }
}
/** The lamps that light each cell, named or not; without word of what a cell sees, null. */
export function seenIn(n: Named): number[][] | null {
  if (!n.more.length) return null
  let at = 0; return Array.from({ length: n.who.length / WORDS }, (_, c) => { const l: number[] = []; for (let m = 0; m < NAMED; m++) { const k = (n.who[c * WORDS + ((m / 3) | 0)] >>> (10 * (m % 3))) & 1023; if (k === 1023) break; l.push(k) } for (let left = n.more[at++]; left > 0; left--) l.push(n.more[at++]); return l })
}
/** The file of the packer: four numbers, the names and the lamps beyond them. */
export function namesFile(n: Named) { const o = new Uint8Array(16 + n.who.byteLength + n.more.byteLength); new Uint32Array(o.buffer, 0, 4).set([...n.cells, n.of]); o.set(new Uint8Array(n.who.buffer), 16); o.set(new Uint8Array(n.more.buffer), 16 + n.who.byteLength); return o }
export function namesFrom(b: ArrayBuffer): Named { const [x, y, z, of] = new Uint32Array(b, 0, 4); const names = x * y * z * WORDS; return { who: new Uint32Array(b, 16, names), cells: [x, y, z], of, more: new Uint16Array(b, 16 + names * 4) } }
export function apartOf(beams: readonly Beam[], box: THREE.Box3, given?: Named | null): Apart | null {
  if (!beams.length || beams.length > 1000) return null
  const list = listOf(lampsWhole(beams)), n = beams.length, fits = !!given && given.of === sumOf(list) && given.cells.join() === cellsIn(box).cells.join() && given.who.length === given.cells[0] * given.cells[1] * given.cells[2] * WORDS
  if (given && !fits) console.warn('[metal] the names of the lamps belong to another list; they are reckoned here')
  const got = fits ? given! : namesOf(beams, box), { who, cells: [X, Y, Z] } = got
  const w = block(who, X * TEXELS, Y, Z, THREE.UnsignedIntType), t = new THREE.DataTexture(list, n, 4, THREE.RGBAFormat, THREE.FloatType); w.format = THREE.RGBAIntegerFormat; w.internalFormat = 'RGBA32UI'; w.minFilter = w.magFilter = THREE.NearestFilter; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return { who: w, list: t, seen: seenIn(got) }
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
const block = (data: Uint16Array | Uint32Array | Uint8Array | Float32Array, X: number, Y: number, Z: number, type: THREE.TextureDataType) => { const t = new THREE.Data3DTexture(data as never, X, Y, Z); t.type = type; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 4; t.needsUpdate = true; return t }
export const beamsAt = (beams: readonly Beam[], x: number, y: number, z: number) => gather(sparksOf(beams), x, y, z)

/** The lamps that light the works of a room: those its metal mirrors, and those marked for the works alone (`forWorks`), which nothing else may read. `less`: how much of a mirrored lamp reaches the works, by its number. */
export const lampsForWorks = (i: { beams?: readonly Beam[]; forWorks?: readonly Beam[]; less?: Readonly<Record<string, number>> }): readonly Beam[] => {
  const { less } = i, own = less ? (i.beams ?? []).map((b, n) => (less[n] === undefined ? b : { ...b, power: b.power.map((v) => v * less[n]) as V3 })) : (i.beams ?? [])
  return i.forWorks?.length ? [...own, ...i.forWorks] : own
}
const APART = Math.cos(35 * RAD)
/** The two lights that a room throws on a work standing at a place: the strongest lamp and the strongest from another side, each with what comes from near its own direction. */
export function pairAt(beams: readonly Beam[], x: number, y: number, z: number): { from: V3; light: V3 }[] {
  const all = sparksOf(beams).map((s) => gather([s], x, y, z)).filter((g) => g.all > 0).sort((a, b) => b.all - a.all), cos = (a: V3, b: V3) => (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (long(a) * long(b) || 1)
  const first = all[0]; if (!first) return []; const other = all.find((g) => cos(g.v, first.v) < APART), heads = other ? [first, other] : [first], sums = heads.map(() => ({ from: [0, 0, 0] as V3, light: [0, 0, 0] as V3 }))
  for (const g of all) { const k = heads.length > 1 && cos(g.v, heads[1].v) > cos(g.v, heads[0].v) ? 1 : 0; for (let i = 0; i < 3; i++) { sums[k].from[i] += g.v[i]; sums[k].light[i] += g.c[i] * g.all } }
  return sums.map((s) => ({ from: one(s.from), light: s.light }))
}
/** How strong the lamps are at a place, each counted to that of the given directions it comes nearest to. */
export function shareAt(beams: readonly Beam[], x: number, y: number, z: number, heads: readonly V3[]): number[] {
  const sum = heads.map(() => 0), cos = (a: V3, b: V3) => (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (long(a) * long(b) || 1)
  for (const s of sparksOf(beams)) { const g = gather([s], x, y, z); if (g.all > 0) sum[heads.length > 1 && cos(g.v, heads[1]) > cos(g.v, heads[0]) ? 1 : 0] += g.all }
  return sum
}
function meanOf(wide: readonly Spark[], few: readonly Spark[], x: number, y: number, z: number, half: V3) {
  const a = gather(wide, x, y, z), v = [...a.v] as V3, c: V3 = [a.c[0] * a.all, a.c[1] * a.all, a.c[2] * a.all]; let all = a.all; if (!few.length) return a
  for (let i = 0; i < 27; i++) { const b = gather(few, x + ((i % 3) - 1) * half[0] * (2 / 3), y + ((Math.floor(i / 3) % 3) - 1) * half[1] * (2 / 3), z + (Math.floor(i / 9) - 1) * half[2] * (2 / 3)); if (!b.all) continue; all += b.all / 27; for (let m = 0; m < 3; m++) { v[m] += b.v[m] / 27; c[m] += (b.c[m] * b.all) / 27 } }
  return { v, all, c: (all ? c.map((q) => q / all) : [1, 1, 1]) as V3 }
}
/** `even`: a lamp whose cone is narrow counts with its mean over the cell and not with what falls on the middle of it. `seen`: the lamps each cell is lit by; all others stay out of its sum. */
function* gridRows(beams: readonly Beam[], box: THREE.Box3, cell = 0.5, even = false, seen: readonly (readonly number[])[] | null = null): Generator<void, Grid> {
  const list = sparksOf(beams), low = box.min.clone().subScalar(0.25), size = box.max.clone().addScalar(0.25).sub(low), n = [size.x, size.y, size.z].map((s) => Math.min(56, Math.max(4, Math.ceil(s / cell)))), [X, Y, Z] = n, v = new Uint16Array(X * Y * Z * 4), c = new Uint8Array(X * Y * Z * 4), h = THREE.DataUtils.toHalfFloat, half: V3 = [size.x / X / 2, size.y / Y / 2, size.z / Z / 2], thin = (s: Spark) => (s.spot ? s.outer > 0.7 : s.gain > 0 && s.half < 0.8), sorted = (l: Spark[]) => ({ few: even ? l.filter(thin) : null, wide: even ? l.filter((s) => !thin(s)) : l }), every = sorted(list), each = seen && beams.map((b) => sorted(sparksOf([b]))), big = Math.hypot(...half)
  const meets = (s: Spark, x: number, y: number, z: number) => { const d: V3 = [x - s.p[0], y - s.p[1], z - s.p[2]], t = d[0] * s.d[0] + d[1] * s.d[1] + d[2] * s.d[2], off = Math.sqrt(Math.max(0, d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - t * t)), tan = s.spot ? Math.sqrt(1 - s.outer ** 2) / s.outer : s.tan; return t > -big && off < (Math.max(0, t) + big) * tan + big }
  for (let k = 0, i = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let l = 0; l < X; l++, i += 4) {
    if (!(i & 31)) yield
    const x = low.x + ((l + 0.5) / X) * size.x, y = low.y + ((j + 0.5) / Y) * size.y, z = low.z + ((k + 0.5) / Z) * size.z, here = seen?.[i / 4].map((b) => each![b]), few = here ? (even ? here.flatMap((s) => s.few!) : null) : every.few, wide = here ? here.flatMap((s) => s.wide) : every.wide, q = few ? meanOf(wide, few.filter((s) => meets(s, x, y, z)), x, y, z, half) : gather(wide, x, y, z), s = long(q.v), top = Math.max(...q.c)
    for (let m = 0; m < 3; m++) { v[i + m] = h(q.v[m]); c[i + m] = Math.round((255 * q.c[m]) / top) } v[i + 3] = h(q.all ? 1 - s / q.all : 0); c[i + 3] = 255
  }
  return { vector: block(v, X, Y, Z, THREE.HalfFloatType), colour: block(c, X, Y, Z, THREE.UnsignedByteType), low, per: new THREE.Vector3(1 / size.x, 1 / size.y, 1 / size.z) }
}
export function gridOf(...of: Parameters<typeof gridRows>): Grid { const rows = gridRows(...of); for (;;) { const r = rows.next(); if (r.done) return r.value } }
/** The longest the grid may hold the page at a time, in ms: in the open, where in one piece the picture would stand still for half a second, and under the cover. */
export const SLICE = { open: 8, covered: 30 } as const
/** The same grid in short pieces, with a rest between them; `over`: nobody wants it any more; `seen`: whether the visitor sees the museum just now. Under the cover nobody sees a stutter, and the room is sooner here. */
export async function gridSliced(rest: () => Promise<unknown>, over: () => boolean, seen: () => boolean, ...of: Parameters<typeof gridRows>): Promise<Grid | null> {
  const rows = gridRows(...of); for (let from = performance.now(); ; ) { const r = rows.next(); if (r.done) return r.value; if (performance.now() - from < (seen() ? SLICE.open : SLICE.covered)) continue; await rest(); if (over()) return null; from = performance.now() }
}
/** How many lamps of a place give a highlight of their own, and into how many points along and across a long one is divided; all others share one. Null: all share one. Only the high step has them: a surface asks all 24 names of its place, and on a small chip that alone took the Lamp from 21 to 163 ms a picture. `asked`: `gleam=own` or `gleam=one` in the address, to see either on any step. */
export const ownGleam = (tier: string, asked: string | null = null): V3 | null => asked === 'one' ? null : asked === 'own' || tier === 'high' ? [DRAWN, 2, 2] : null
/** The hall about the gong has lamps above and below its wall. Their mean direction points at the visitor, where no lamp is. */
export const opposed = (room: string) => room === 'gong' || room === 'round'
/** Skins whose roughness is drawn together where all lamps share one highlight: round the first number, to the second's part of its spread. That highlight is wide on rough metal and narrow on smooth, so on a skin with both side by side the smooth spots miss it and stand there as dark patches. Where every lamp has its own (High) nothing changes. */
const EVENED: Record<string, readonly [number, number]> = { 'fire/castgold': [0.38, 0.25] }
export const evenOf = (room: string, skin: string) => EVENED[`${room}/${skin.split('@')[0]}`]
/** Skins of which each piece shows two lamps singly on the middle step, though the rest of its room shares one highlight; the shared one keeps all others. Written out for every side a piece can have: before or behind the axis of the shaft, turned away from it or towards it, left or right. So a lamp belongs to the piece and not to the visitor, and nothing changes while one walks. The leaves and the worn silver beside the gates were flat and brown without. */
export const PAIRS: Readonly<Record<string, { skins: readonly string[]; at: readonly (readonly [V3, V3])[] }>> = { 'shaft-mouth': { skins: ['shaft-reveal'], at: [
  [[-8.409, -6.55, -19.07], [10.92, -3, -18.914]], [[-8.409, -6.55, -19.07], [10.92, -3, -18.914]], [[-2.437, 0.97, 13.329], [-14.039, -3, 16.73]], [[2.437, 0.97, 13.329], [10.92, -3, 18.914]],
  [[-2.437, 0.97, -13.329], [-8.409, -6.55, -19.07]], [[2.437, 0.97, -13.329], [10.92, -3, -18.914]], [[-14.039, -3, 16.73], [10.92, -3, 18.914]], [[10.92, -3, 18.914], [13.036, -7.63, 15.535]] ] } }
/** The two lamps of each side, side after side, or null where one of them does not stand where it was: then the skin keeps the shared light. */
export function pairsOf(room: string, beams: readonly Beam[]): THREE.DataTexture | null {
  const found = PAIRS[room]?.at.flat().map((p) => beams.find((b) => Math.hypot(b.at[0] - p[0], b.at[1] - p[1], b.at[2] - p[2]) < 0.02)); if (!found?.length || found.some((b) => !b)) return null
  const t = new THREE.DataTexture(listOf(lampsWhole(found as Beam[])), found.length, 4, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t
}
/** Whether very smooth skins leave out the highlight that all lamps share: 1 in a room whose lamps have names but are not shown singly. The picture of the room already holds its lamps, and one spot for all of them lay on a mirror as a haze. Where lamps are shown singly, or have no names, nothing changes. */
export const calmOf = (named: boolean, singly: boolean) => (named && !singly ? 1 : 0)
