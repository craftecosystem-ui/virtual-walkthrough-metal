import * as THREE from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { ExtendedTriangle, MeshBVH, type SerializedBVH } from 'three-mesh-bvh'
import { outOf, type Corner } from './plot'

const V = THREE.Vector3
export interface Post { x: number; z: number; r: number; y0: number; y1: number; poly?: readonly Corner[]; /** The true top, where nobody shall jump onto it and `y1` is higher. */ top?: number }
export interface Mover {
  readonly y: number; readonly dy: number
  holds(x: number, z: number): boolean
  shove(p: { x: number; y: number; z: number }, lo: number, hi: number, r: number): { dep: number; x: number; z: number } | null
}
export interface Touch { n: THREE.Vector3; depth: number }
export const FLOOR = 0.64

const WIDER = 1e-4
export function grown(shape: Uint8Array, idx: Uint32Array, pos: Float32Array): ArrayBuffer {
  const n = shape.length, out = new ArrayBuffer(n * 32), f = new Float32Array(out), u = new Uint32Array(out), s = new Uint16Array(out), open: number[] = []
  for (let k = 0, at = 0; k < n; k++) {
    if (shape[k] < 4) { u[k * 8 + 7] = shape[k]; open.push(k); continue }
    u[k * 8 + 6] = at; s[k * 16 + 14] = shape[k] - 4; s[k * 16 + 15] = 0xffff; at += shape[k] - 4; const up = open.pop(); if (up !== undefined) u[up * 8 + 6] = k + 1 - up
  }
  for (let k = n - 1; k >= 0; k--) { const o = k * 8
    for (let a = 0; a < 3; a++) { let lo = Infinity, hi = -Infinity
      if (shape[k] < 4) { const l = o + 8 + a, r = o + u[o + 6] * 8 + a; lo = Math.min(f[l], f[r]); hi = Math.max(f[l + 3], f[r + 3]) }
      else { for (let i = u[o + 6] * 3, e = i + (shape[k] - 4) * 3; i < e; i++) { const v = pos[idx[i] * 3 + a]; if (v < lo) lo = v; if (v > hi) hi = v }
        lo -= WIDER; hi += WIDER }
      f[o + a] = lo; f[o + a + 3] = hi } }
  return out
}

interface Head { lo: number[]; ext: number; verts: number; tris: number; nodes: number; version: number; idx?: number; pos?: number }
export async function openCollider(buf: ArrayBuffer): Promise<Collider> {
  const raw = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const n = new DataView(raw).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))) as Head, pos = new Float32Array(h.verts * 3)
  let o = 4 + n, idx: Uint32Array, root: ArrayBuffer
  if (h.idx) {
    await MeshoptDecoder.ready; idx = new Uint32Array(h.tris * 3); const at = new Uint8Array(h.verts * 8), q = new Uint16Array(at.buffer)
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(idx.buffer), h.tris * 3, 4, new Uint8Array(raw, o, h.idx)); o += h.idx!; MeshoptDecoder.decodeVertexBuffer(at, h.verts, 8, new Uint8Array(raw, o, h.pos)); o += h.pos!
    for (let i = 0; i < h.verts; i++) for (let a = 0; a < 3; a++) pos[i * 3 + a] = h.lo[a] + (q[i * 4 + a] / 65535) * h.ext
    root = grown(new Uint8Array(raw, o, h.nodes), idx, pos)
  } else {
    idx = new Uint32Array(raw, o, h.tris * 3); o += idx.byteLength; root = raw.slice(o, o + h.nodes); o += h.nodes
    const q = new Uint16Array(raw, o, h.verts * 3); for (let i = 0; i < pos.length; i++) pos[i] = h.lo[i % 3] + (q[i] / 65535) * h.ext
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1))
  return new Collider(MeshBVH.deserialize({ version: h.version, roots: [root], index: idx, indirectBuffer: null } as unknown as SerializedBVH, g))
}

export class Collider {
  posts: Post[] = []
  movers: Mover[] = []
  private ray = new THREE.Ray()
  private seg = new THREE.Line3()
  private box = new THREE.Box3()
  private a = new V()
  private b = new V()
  private fn = new V()
  /** `rails`: what only the feet feel. No ray meets it, so one looks and points through it. */
  constructor(readonly bvh: MeshBVH, public rails: MeshBVH | null = null) {}

  cast(o: THREE.Vector3, d: THREE.Vector3, far: number, n?: THREE.Vector3): number {
    this.ray.origin.copy(o); this.ray.direction.copy(d); const h = this.bvh.raycastFirst(this.ray, THREE.DoubleSide, 0, far); let best = h?.face ? h.distance : Infinity
    if (n && h?.face) { n.copy(h.face.normal); if (n.dot(d) > 0) n.negate() }
    for (const m of this.movers) { if (Math.abs(d.y) < 1e-6) continue; const k = (m.y - o.y) / d.y; if (k > 0 && k <= far && k < best && m.holds(o.x + d.x * k, o.z + d.z * k)) { best = k; n?.set(0, d.y < 0 ? 1 : -1, 0) } }
    return best
  }
  carrier(x: number, y: number, z: number): Mover | null { for (const m of this.movers) if (Math.abs(m.y - y) < 0.06 && m.holds(x, z)) return m; return null }
  floor(x: number, y: number, z: number, drop: number): number {
    this.a.set(x, y, z); const d = this.cast(this.a, DOWN, drop, this.fn); return d === Infinity || this.fn.y < FLOOR ? -Infinity : y - d
  }
  /** Out of all that stands in the way. Walls come before stands: a stand close to a rim, on which somebody comes down after a jump, may press him against the rail and over it. Then only the walls count, and he stands a moment in the edge of the stand. */
  push(p: THREE.Vector3, lo: number, hi: number, r: number, out: Touch[], turns = 4): void {
    const x = p.x, y = p.y, z = p.z, n = out.length; if (!this.shove(p, lo, hi, r, out, turns)) return
    const into: Touch[] = []; this.shove(this.probe.copy(p), lo, hi, r, into, 1, false); if ((into[0]?.depth ?? 0) < r * PRESSED && ![lo + r, (lo + hi) / 2].some((h) => this.crossed(x, y + h, z, p.x, p.z))) return
    p.set(x, y, z); out.length = n; this.shove(p, lo, hi, r, out, turns, false)
  }
  private probe = new V()
  private crossed(x: number, y: number, z: number, x1: number, z1: number) {
    const l = Math.hypot(x1 - x, z1 - z); if (l < 1e-6) return false; this.ray.origin.set(x, y, z); this.ray.direction.set((x1 - x) / l, 0, (z1 - z) / l)
    return [this.bvh, this.rails].some((w) => !!w?.raycastFirst(this.ray, THREE.DoubleSide, 0, l))
  }
  /** Whether a post had a part in it. */
  private shove(p: THREE.Vector3, lo: number, hi: number, r: number, out: Touch[], turns: number, stands = true): boolean {
    const s = this.seg, bx = this.box; let posts = false
    for (let k = 0; k < turns; k++) {
      s.start.set(p.x, p.y + lo + r, p.z); s.end.set(p.x, p.y + hi - r, p.z); bx.makeEmpty(); bx.expandByPoint(s.start); bx.expandByPoint(s.end); bx.expandByScalar(r)
      let best = 1e-4, nx = 0, ny = 0, nz = 0, post = false
      for (const walls of this.rails ? [this.bvh, this.rails] : [this.bvh]) walls.shapecast({
        intersectsBounds: (q) => q.intersectsBox(bx),
        intersectsTriangle: (t: ExtendedTriangle) => {
          const d = t.closestPointToSegment(s, this.a, this.b); if (d >= r) return false
          const dep = r - d; if (dep <= best) return false
          if (d > 1e-5) { const w = this.b.sub(this.a); nx = w.x / d; ny = w.y / d; nz = w.z / d } else { t.getNormal(this.fn); const c = this.fn.dot(this.b.set(p.x - this.a.x, p.y + (lo + hi) / 2 - this.a.y, p.z - this.a.z)) < 0 ? -1 : 1; nx = this.fn.x * c; ny = this.fn.y * c; nz = this.fn.z * c }
          best = dep; return false
        },
      })
      for (const c of stands ? this.posts : []) {
        if (p.y + hi < c.y0 || p.y > c.y1) continue
        const dx = p.x - c.x, dz = p.z - c.z, q = Math.hypot(dx, dz); let dep = c.r + r - q; if (c.poly) { if (dep <= best) continue; const o = outOf(c, p.x, p.z); dep = r - o.gap; if (dep > best) { best = dep; post = true; nx = o.nx; ny = 0; nz = o.nz } continue } if (dep > best) { best = dep; post = true; if (q > 1e-4) { nx = dx / q; nz = dz / q } else { nx = 1; nz = 0 } ny = 0 }
      }
      for (const m of this.movers) { const q = m.shove(p, lo, hi, r); if (q && q.dep > best) { best = q.dep; post = false; nx = q.x; ny = 0; nz = q.z } }
      if (best <= 1e-4) return posts
      posts ||= post
      p.x += nx * best; p.y += ny * best; p.z += nz * best; out.push({ n: new V(nx, ny, nz), depth: best })
    } return posts
  }
  free(x: number, y: number, z: number, lo: number, hi: number, r: number): boolean { const t: Touch[] = []; this.push(this.fnp.set(x, y, z), lo, hi, r, t, 1); return !t.length || t[0].depth < 0.02 }
  private fnp = new V()
  /** How far the nearest wall, floor or vault is from a point, up to `most`. */
  away(p: THREE.Vector3, most: number): number { return this.bvh.closestPointToPoint(p, undefined, 0, most)?.distance ?? most }
}
const DOWN = new V(0, -1, 0), /** The part of a body's own width that a stand may press into a wall. */ PRESSED = 0.3
