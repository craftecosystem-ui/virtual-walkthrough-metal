import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { Collider } from './collide'
import { GATE_WIDE, SILL, type Gong } from './gong'
import { turning, type Ground, type Layout, type Place } from './layout'
import { outline, polar, type Outline, type Pt } from './outline'

type V3 = [number, number, number]
export interface Rough { places: Float32Array; of: string[]; from: number[]; /** Above every low wall, unseen: a jump lifts the feet by 1.09 m and would carry them over a railing. */ rails: Float32Array }
const PARAPET = 1.1, HEAD = 2.2, OPENING = 2.6

export interface Shaft { r: number; wall: number; low: number; high: number; gong: Gong; stops: { id: string; y: number }[] }

export function roughOf(g: Ground, shaft?: Shaft): Rough {
  const l: Layout = g.layout, tris: number[] = [], rails: number[] = [], of: string[] = [], from: number[] = [], doors = g.spaces.filter((s) => s.kind === 'door' && !s.open), gates = g.spaces.filter((s) => s.kind === 'door' && s.open), inner = l.rooms.filter((r) => r.within).map((r) => outline(r.shape)), stairs = (l.stairs ?? []).map((s) => ({ s, t: turning(s) }))
  const part = (id: string) => { of.push(id); from.push(tris.length / 9) }
  const quad = (a: V3, b: V3, c: V3, d: V3, into = tris) => { into.push(...a, ...b, ...c, ...a, ...c, ...d) }
  const sheet = (rings: Pt[][], y: (p: Pt) => number) => { const v = rings.map((q) => q.map(([x, z]) => new THREE.Vector2(x, z))); if (THREE.ShapeUtils.isClockWise(v[0])) v[0].reverse(); for (const h of v.slice(1)) if (!THREE.ShapeUtils.isClockWise(h)) h.reverse(); const all = v.flat(); for (const f of THREE.ShapeUtils.triangulateShape(v[0], v.slice(1))) for (const i of [f[0], f[2], f[1]]) tris.push(all[i].x, y([all[i].x, all[i].y]), all[i].y) }
  const fence = (o: Outline, y0: number, top: (x: number, z: number) => number, open: (x: number, z: number) => boolean, into = tris) => { for (const q of o.rings()) q.forEach((a, i) => { const b = q[(i + 1) % q.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.12), at = (k: number): Pt => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]; let start = -1
    for (let k = 0; k <= n; k++) { const m = at(k + 0.5), shut = k < n && !open(m[0], m[1]); if (shut && start < 0) start = k; if (!shut && start >= 0) { const p = at(start), r = at(k), a1 = Math.max(y0, top(...p)), b1 = Math.max(y0, top(...r)); if (a1 > y0 || b1 > y0) quad([p[0], y0, p[1]], [r[0], y0, r[1]], [r[0], b1, r[1]], [p[0], a1, p[1]], into); start = -1 } } }) }
  const passes = [...doors, ...gates], doorAt = (y: number) => (x: number, z: number) => passes.some((d) => { const f = d.out.holds(x, z) ? d.floors(x, z)[0] : Infinity; return y + 0.5 > f && y < f + HEAD })
  const wall = (o: Outline, y0: number, y1: number, but: (x: number, z: number) => boolean = () => false, clear?: (x: number, z: number) => number) => { const cuts = [y0, ...(y1 - y0 > HEAD ? [y0 + HEAD] : []), y1]; for (let i = 0; i + 1 < cuts.length; i++) fence(o, cuts[i], (x, z) => Math.min(cuts[i + 1], clear ? y0 + clear(x, z) : Infinity), (x, z) => but(x, z) || (i === 0 && doorAt(cuts[i] + 0.2)(x, z))); if (y1 - y0 < HEAD) fence(o, y1, (x, z) => y0 + Math.min(HEAD, clear ? clear(x, z) : HEAD), (x, z) => but(x, z) || doorAt(y0 + 0.2)(x, z), rails) }

  // whoever runs down a stair and jumps rises above it by more than on a level floor, and its rails are higher by that
  const steep = (line: readonly Place[]) => Math.max(...line.slice(1).map((p, i) => Math.abs(p.y - line[i].y) / Math.max(0.01, Math.hypot(p.x - line[i].x, p.z - line[i].z)))) * 6, slopes = l.rooms.flatMap((r) => (r.line ? [{ out: outline(r.shape), line: r.line, more: steep(r.line) }] : []))
  const railAt = (x: number, y: number, z: number) => HEAD + Math.max(0, ...slopes.filter((q) => q.out.holds(x, z, 0.5) && q.line.some((p) => Math.hypot(p.x - x, p.z - z) < 3 && Math.abs(p.y - y) < 1.5)).map((q) => q.more))
  for (const r of l.rooms) {
    if (r.id === 'gong') continue
    part(r.id); const o = outline(r.shape)
    if (r.line) {
      const line = r.line, half = Math.max(...line.map((p) => o.depth(p.x, p.z))), side = (k: number, s: number): V3 => { const a = line[Math.max(0, k - 1)], b = line[Math.min(line.length - 1, k + 1)], L = Math.hypot(b.x - a.x, b.z - a.z), p = line[k]; return [p.x + ((b.z - a.z) / L) * half * s, p.y, p.z - ((b.x - a.x) / L) * half * s] }, up = (p: V3, h: number): V3 => [p[0], p[1] + h, p[2]], h = r.h ?? PARAPET, top = HEAD + steep(line)
      for (let k = 0; k + 1 < line.length; k++) { const a = side(k, 1), b = side(k + 1, 1), c = side(k + 1, -1), d = side(k, -1); quad(a, d, c, b); quad(a, b, up(b, h), up(a, h)); quad(d, up(d, h), up(c, h), c); if (h < top) { quad(up(a, h), up(b, h), up(b, top), up(a, top), rails); quad(up(d, h), up(d, top), up(c, top), up(c, h), rails) } }
      // across both ends of a flight, wherever no other floor goes on: a door is narrower than the flight behind it
      for (const [k, on] of [[0, 1], [line.length - 1, line.length - 2]]) {
        const p = side(k, 1), q = side(k, -1), L = Math.hypot(line[k].x - line[on].x, line[k].z - line[on].z), ox = ((line[k].x - line[on].x) / L) * 0.2, oz = ((line[k].z - line[on].z) / L) * 0.2, n = Math.ceil((2 * half) / 0.1), at = (i: number): V3 => [p[0] + ((q[0] - p[0]) * i) / n, p[1], p[2] + ((q[2] - p[2]) * i) / n]
        for (let i = 0; i < n; i++) { const m = at(i + 0.5), goes = g.spaces.some((s) => s.id !== r.id && [[0, 0], [ox, oz]].some(([x, z]) => s.out.holds(m[0] + x, m[2] + z) && s.floors(m[0] + x, m[2] + z).some((v) => Math.abs(v - m[1]) < 1))); if (!goes) quad(at(i), at(i + 1), up(at(i + 1), top), up(at(i), top), rails) }
      }
      continue
    }
    if (typeof r.y === 'function') continue
    const y = r.y ?? 0, wells = stairs.filter(({ s }) => y > s.y0 + 1 && o.depth(...s.c) > s.r).map(({ s }) => outline({ k: 'circle', c: s.c, r: s.r }).rings()[0])
    sheet([...o.rings(), ...wells], () => y); wall(o, y, y + (r.h ?? PARAPET), undefined, r.clear)
  }
  for (const d of doors) {
    if (d.out.shape.k !== 'strip') continue
    part(d.id); const f = (p: Pt) => d.floors(...p)[0], { p: P, q: Q, w } = d.out.shape, L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), nx = ((Q[1] - P[1]) / L) * (w / 2), nz = (-(Q[0] - P[0]) / L) * (w / 2), q: Pt[] = [[P[0] + nx, P[1] + nz], [Q[0] + nx, Q[1] + nz], [Q[0] - nx, Q[1] - nz], [P[0] - nx, P[1] - nz]], end = q.map((p): V3 => [p[0], f(p) - 0.002, p[1]]); quad(end[0], end[3], end[2], end[1])
    const h = d.h < 4 ? HEAD : PARAPET, hole = (x: number, z: number) => g.spaces.some((s) => s !== d && s.kind !== 'door' && s.out.holds(x, z) && s.floors(x, z).some((v) => Math.abs(v - f([x, z])) < 1.5)), n = 60, rail = Math.max(...[P, Q].map(([x, z]) => railAt(x, f([x, z]), z)))
    for (const [a, b] of [[q[0], q[1]], [q[3], q[2]]]) for (let k = 0; k < n; k++) { const p = [0, 1].map((e): Pt => [a[0] + ((b[0] - a[0]) * (k + e)) / n, a[1] + ((b[1] - a[1]) * (k + e)) / n]), m: Pt = [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2]; if (hole(...m)) continue; const up = (k: number, y: number): V3 => [p[k][0], f(p[k]) + y, p[k][1]]; quad(up(0, 0), up(1, 0), up(1, h), up(0, h)); if (h < rail) quad(up(0, h), up(1, h), up(1, rail), up(0, rail), rails) }
  }
  for (const { s, t } of stairs) {
    part(s.id); const steps = Math.ceil((s.y1 - s.y0) / 0.18), tread = (t.sweep - 60) / steps, at = (u: number, r: number, y: number): V3 => { const p = polar(s.c, r, s.foot + t.dir * u); return [p[0], y, p[1]] }
    const slab = (u0: number, u1: number, y: number) => { const n = Math.ceil((u1 - u0) / 10); for (let k = 0; k < n; k++) { const a = u0 + ((u1 - u0) * k) / n, b = u0 + ((u1 - u0) * (k + 1)) / n; quad(at(a, t.core, y), at(b, t.core, y), at(b, s.r, y), at(a, s.r, y)) } }
    slab(-30, 30, s.y0); slab(t.sweep - 30, t.sweep + 30, s.y1)
    for (let k = 0; k < steps; k++) { const u = 30 + k * tread, y = s.y0 + ((k + 1) / steps) * (s.y1 - s.y0), d = y - (s.y1 - s.y0) / steps; slab(u, u + tread, y); quad(at(u, t.core, d), at(u, s.r, d), at(u, s.r, y), at(u, t.core, y)) }
  }
  for (const s of l.solids ?? []) { part('solid'); wall(outline(s.shape), 0, 3, (x, z) => inner.some((o) => o.holds(x, z))) }
  if (shaft) {
    part('shaft'); const { r, wall: thick, low, high, stops } = shaft, w = GATE_WIDE / 2, out = r + thick + 0.25, ring = (a: number): Pt => polar([0, 0], r, a), edge = (Math.asin(w / r) * 180) / Math.PI
    const plate = (a0: number, a1: number, y0: number, y1: number) => { const [ax, az] = ring(a0), [bx, bz] = ring(a1); quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]) }
    for (const mid of [0, 180]) {
      const n = 44, a0 = mid + edge, a1 = mid + 180 - edge; for (let k = 0; k < n; k++) plate(a0 + ((a1 - a0) * k) / n, a0 + ((a1 - a0) * (k + 1)) / n, low, high)
      let y = low; for (const s of [...stops].sort((a, b) => a.y - b.y)) { if (s.y > y) for (let k = 0; k < 4; k++) plate(mid - edge + (k * edge) / 2, mid - edge + ((k + 1) * edge) / 2, y, s.y - 0.02); y = s.y + OPENING }
      for (let k = 0; k < 4; k++) plate(mid - edge + (k * edge) / 2, mid - edge + ((k + 1) * edge) / 2, y, high)
      const v = mid ? 1 : -1, inside = shaft.gong.form.edge + 0.05
      for (const s of stops) { quad([-w, s.y, v * inside], [-w, s.y, v * out], [w, s.y, v * out], [w, s.y, v * inside]); for (const u of [-w, w]) quad([u, s.y, v * (r - 0.02)], [u, s.y, v * out], [u, s.y + OPENING, v * out], [u, s.y + OPENING, v * (r - 0.02)]); quad([-w, s.y + OPENING, v * (r - 0.02)], [-w, s.y + OPENING, v * out], [w, s.y + OPENING, v * out], [w, s.y + OPENING, v * (r - 0.02)]) }
    }
  }
  return { places: new Float32Array(tris), of, from, rails: new Float32Array(rails) }
}

export function colliderOf(r: Rough): Collider {
  const tree = (l: Float32Array) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(l, 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: l.length / 3 }, (_, i) => i), 1)); return new MeshBVH(g) }
  return new Collider(tree(r.places), r.rails.length ? tree(r.rails) : null)
}
export const nearest = (line: readonly Place[], p: Place) => line.reduce((b, q) => (Math.hypot(q.x - p.x, q.z - p.z, q.y - p.y) < Math.hypot(b.x - p.x, b.z - p.z, b.y - p.y) ? q : b))
export { SILL }
