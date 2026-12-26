export type Pt = readonly [number, number]
export type Shape =
  | { k: 'box'; x0: number; z0: number; x1: number; z1: number }
  | { k: 'block'; c: Pt; hx: number; hz: number }
  | { k: 'circle'; c: Pt; r: number }
  | { k: 'ring'; c: Pt; r0: number; r1: number }
  | { k: 'frame'; c: Pt; r0: number; r1: number }
  | { k: 'sector'; c: Pt; r0: number; r1: number; a0: number; a1: number }
  | { k: 'star'; c: Pt; r: number; turns: number; off?: number }
  | { k: 'poly'; p: readonly Pt[]; holes?: readonly (readonly Pt[])[] }
  | { k: 'strip'; p: Pt; q: Pt; w: number }
  | { k: 'cut'; z0: number; z1: number; mid: (z: number) => number; half: (z: number) => number }

export interface Box { x0: number; x1: number; z0: number; z1: number }
export interface Outline {
  readonly shape: Shape
  readonly box: Box
  holds(x: number, z: number, pad?: number): boolean
  depth(x: number, z: number): number
  rings(): Pt[][]
  d(): string
}

export const rad = (a: number) => (a * Math.PI) / 180
export const polar = (c: Pt, r: number, az: number): Pt => [c[0] + r * Math.sin(rad(az)), c[1] - r * Math.cos(rad(az))]
export const azimuth = (from: Pt, to: Pt) => ((Math.atan2(to[0] - from[0], from[1] - to[1]) * 180) / Math.PI + 360) % 360
export const arc = (c: Pt, r: number, a0: number, a1: number, n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 2.5))): Pt[] => [...Array(n + 1)].map((_, k) => polar(c, r, a0 + ((a1 - a0) * k) / n))
const round = (c: Pt, r: number): Pt[] => arc(c, r, 0, 360).slice(0, -1)
export const starPoints = (c: Pt, r: number, turns: number, off = 0): Pt[] => { const n = turns * 4, inn = (r * Math.SQRT1_2) / Math.cos(rad(45 - 45 / turns)); return [...Array(n * 2)].map((_, k) => polar(c, k % 2 ? inn : r, off + (k * 180) / n)) }
export const box = (x0: number, z0: number, x1: number, z1: number): Shape => ({ k: 'box', x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) })
export const block = (x: number, z: number, hx: number, hz = hx): Shape => ({ k: 'block', c: [x, z], hx, hz })
export const disc = (x: number, z: number, r: number): Shape => ({ k: 'circle', c: [x, z], r })

const toEdge = (x: number, z: number, a: Pt, b: Pt) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) }
const crossed = (q: readonly Pt[], x: number, z: number) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const a = q[i], b = q[j]; if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c } return c }
const boxOf = (p: readonly Pt[]): Box => { const b = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity }; for (const [x, z] of p) { b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z) } return b }
const line = (p: readonly Pt[]) => `M${p.map(([x, z]) => `${+x.toFixed(2)} ${+z.toFixed(2)}`).join('L')}Z`
const rect = (b: Box) => `M${b.x0} ${b.z0}H${b.x1}V${b.z1}H${b.x0}Z`
const ringed = ([x, z]: Pt, r: number, hole = false) => `M${x - r} ${z}a${r} ${r} 0 1 ${hole ? 1 : 0} ${r * 2} 0a${r} ${r} 0 1 ${hole ? 1 : 0} ${-r * 2} 0Z`
const corners = (b: Box): Pt[] => [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]]

function polygon(shape: Shape, all: readonly (readonly Pt[])[], d?: string): Outline {
  const b = boxOf(all[0])
  const near = (x: number, z: number) => { let m = Infinity; for (const q of all) for (let i = 0, j = q.length - 1; i < q.length; j = i++) m = Math.min(m, toEdge(x, z, q[j], q[i])); return m }
  const inside = (x: number, z: number) => crossed(all[0], x, z) && !all.slice(1).some((h) => crossed(h, x, z))
  return {
    shape, box: b, depth: (x, z) => (inside(x, z) ? near(x, z) : -near(x, z)),
    holds: (x, z, pad = 0) => { if (x < b.x0 + pad || x > b.x1 - pad || z < b.z0 + pad || z > b.z1 - pad) return false; const i = inside(x, z); return pad > 0 ? i && near(x, z) > pad : i || (pad < 0 && near(x, z) < -pad) },
    rings: () => all.map((q) => [...q]), d: () => d ?? all.map(line).join(''),
  }
}

export function outline(shape: Shape): Outline {
  const s = shape
  switch (s.k) {
    case 'box': { const b = { x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1 }
      return { shape, box: b, holds: (x, z, p = 0) => x > s.x0 + p && x < s.x1 - p && z > s.z0 + p && z < s.z1 - p, depth: (x, z) => Math.min(x - s.x0, s.x1 - x, z - s.z0, s.z1 - z), rings: () => [corners(b)], d: () => rect(b) } }
    case 'block': { const [cx, cz] = s.c, b = { x0: cx - s.hx, x1: cx + s.hx, z0: cz - s.hz, z1: cz + s.hz }
      return { shape, box: b, holds: (x, z, p = 0) => Math.abs(x - cx) < s.hx - p && Math.abs(z - cz) < s.hz - p, depth: (x, z) => Math.min(s.hx - Math.abs(x - cx), s.hz - Math.abs(z - cz)), rings: () => [corners(b)], d: () => rect(b) } }
    case 'circle': { const [cx, cz] = s.c
      return { shape, box: { x0: cx - s.r, x1: cx + s.r, z0: cz - s.r, z1: cz + s.r }, holds: (x, z, p = 0) => Math.hypot(x - cx, z - cz) < s.r - p, depth: (x, z) => s.r - Math.hypot(x - cx, z - cz), rings: () => [round(s.c, s.r)], d: () => ringed(s.c, s.r) } }
    case 'ring': { const [cx, cz] = s.c, depth = (x: number, z: number) => { const h = Math.hypot(x - cx, z - cz); return Math.min(h - s.r0, s.r1 - h) }
      return { shape, box: { x0: cx - s.r1, x1: cx + s.r1, z0: cz - s.r1, z1: cz + s.r1 }, depth, holds: (x, z, p = 0) => depth(x, z) > p, rings: () => [round(s.c, s.r1), round(s.c, s.r0)], d: () => ringed(s.c, s.r1) + ringed(s.c, s.r0, true) } }
    case 'frame': { const [cx, cz] = s.c, depth = (x: number, z: number) => { const m = Math.max(Math.abs(x - cx), Math.abs(z - cz)); return Math.min(m - s.r0, s.r1 - m) }, at = (r: number) => ({ x0: cx - r, x1: cx + r, z0: cz - r, z1: cz + r }), i = at(s.r0)
      return { shape, box: at(s.r1), depth, holds: (x, z, p = 0) => depth(x, z) > p, rings: () => [corners(at(s.r1)), corners(i)], d: () => rect(at(s.r1)) + `M${i.x0} ${i.z0}V${i.z1}H${i.x1}V${i.z0}Z` } }
    case 'sector': {
      const span = s.a1 - s.a0, mid = (s.a0 + s.a1) / 2, [cx, cz] = s.c, q = [...arc(s.c, s.r1, s.a0, s.a1), ...arc(s.c, s.r0, s.a1, s.a0)]
      const depth = (x: number, z: number) => { const h = Math.hypot(x - cx, z - cz), off = span / 2 - Math.abs(((azimuth(s.c, [x, z]) - mid + 540) % 360) - 180), end = off >= 90 ? h : off <= -90 ? -h : h * Math.sin(rad(off)); return Math.min(h - s.r0, s.r1 - h, end) }
      return { shape, box: boxOf(q), depth, holds: (x, z, p = 0) => depth(x, z) > p, rings: () => [q], d: () => line(q) } }
    case 'star': return polygon(shape, [starPoints(s.c, s.r, s.turns, s.off)])
    case 'poly': return polygon(shape, [s.p, ...(s.holes ?? [])])
    case 'strip': {
      const dx = s.q[0] - s.p[0], dz = s.q[1] - s.p[1], L = Math.hypot(dx, dz), u = dx / L, v = dz / L, h = s.w / 2, [px, pz] = s.p
      if (!dx || !dz) {
        const b = dz ? { x0: px - h, x1: px + h, z0: Math.min(pz, s.q[1]), z1: Math.max(pz, s.q[1]) } : { x0: Math.min(px, s.q[0]), x1: Math.max(px, s.q[0]), z0: pz - h, z1: pz + h }
        return { shape, box: b, holds: dz ? (x, z, p = 0) => x > b.x0 + p && x < b.x1 - p && z > b.z0 && z < b.z1 : (x, z, p = 0) => z > b.z0 + p && z < b.z1 - p && x > b.x0 && x < b.x1, depth: dz ? (x) => h - Math.abs(x - px) : (_, z) => h - Math.abs(z - pz), rings: () => [corners(b)], d: () => rect(b) }
      }
      const q: Pt[] = [[px + v * h, pz - u * h], [s.q[0] + v * h, s.q[1] - u * h], [s.q[0] - v * h, s.q[1] + u * h], [px - v * h, pz + u * h]], depth = (x: number, z: number) => h - Math.abs((x - px) * v - (z - pz) * u)
      return { shape, box: boxOf(q), depth, holds: (x, z, p = 0) => { const t = (x - px) * u + (z - pz) * v; return t > 0 && t < L && depth(x, z) > p }, rings: () => [q], d: () => line(q) } }
    case 'cut': {
      const depth = (x: number, z: number) => s.half(z) - Math.abs(x - s.mid(z)), edge = (step: number) => { const l: Pt[] = [], r: Pt[] = []; for (let z = s.z1; z >= s.z0; z -= step) { l.push([s.mid(z) - s.half(z), z]); r.unshift([s.mid(z) + s.half(z), z]) } return [...l, ...r] }
      let wide = { x0: -Infinity, x1: Infinity }; if (Number.isFinite(s.z0 + s.z1)) wide = boxOf(edge(0.5))
      return { shape, box: { x0: wide.x0 - 1, x1: wide.x1 + 1, z0: s.z0, z1: s.z1 }, depth, holds: (x, z, p = 0) => z > s.z0 && z < s.z1 && depth(x, z) > p, rings: () => [edge(1)], d: () => `M${edge(3).map(([x, z]) => `${x.toFixed(1)} ${z}`).join('L')}Z` } }
  }
}

export function roomLeft(o: Outline, x: number, z: number, ex: number, ez: number): number {
  const s = o.shape
  if (s.k === 'box') return Math.min(x - ex - s.x0, s.x1 - x - ex, z - ez - s.z0, s.z1 - z - ez)
  if (s.k === 'circle') return s.r - Math.hypot(Math.abs(x - s.c[0]) + ex, Math.abs(z - s.c[1]) + ez)
  let m = Infinity; for (const a of [-1, -0.5, 0, 0.5, 1]) for (const b of [-1, -0.5, 0, 0.5, 1]) { const u = x + a * ex, v = z + b * ez; if (Math.abs(a) === 1 || Math.abs(b) === 1) m = Math.min(m, o.holds(u, v) ? o.depth(u, v) : -Math.abs(o.depth(u, v))) }
  return m
}
