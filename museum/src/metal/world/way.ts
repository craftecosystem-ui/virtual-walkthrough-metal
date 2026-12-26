import { STEP, TALL, type Ask, type Body } from './body'
import { setting } from '../sutradhar/lines'
import type { Collider, Post } from './collide'
import type { Ground } from './layout'
import { FLIGHTS, MUSEUM, poolAt, STATIONS } from './plan'

export interface Spot { x: number; y: number; z: number }
export interface Route { path: Spot[]; whole: boolean }
const NONE: Post[] = [], G = 0.4, STOREY = 1.2
const MOST = 30000, VAIN = 14000
const CLEAR = 0.34, ROUND: [number, number][] = [[0.28, 0], [-0.28, 0], [0, 0.28], [0, -0.28]]
const EIGHT: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]]
const away = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z) + 1.5 * Math.abs(a.y - b.y)

export class Way {
  private known = new Map<number, number>()
  private posts: unknown = null
  private state = NaN
  private near = new Map<number, Post[]>()
  constructor(private c: Collider, private plan: Pick<Ground, 'groundY' | 'walkable' | 'ways' | 'state'> = MUSEUM, private flights: readonly (readonly Spot[])[] = plan === MUSEUM ? FLIGHTS : []) {}
  private on(p: Spot): readonly Spot[] | null {
    for (const f of this.flights) { const a = f[f.length - 2], b = f[f.length - 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz, t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2; if (t > 0 && t < 1 && Math.abs((p.x - a.x) * dz - (p.z - a.z) * dx) / Math.sqrt(l2) < 0.6 && Math.abs(a.y + (b.y - a.y) * t - p.y) < 0.6) return f } return null
  }
  private around(x: number, z: number): Post[] {
    const s = this.plan.state(); if (s !== this.state) { this.state = s; this.known.clear() }
    if (this.posts !== this.c.posts) { this.posts = this.c.posts; this.known.clear(); this.near.clear(); for (const p of this.c.posts) for (let i = Math.floor((p.x - p.r - 0.7) / 4); i <= Math.floor((p.x + p.r + 0.7) / 4); i++) for (let j = Math.floor((p.z - p.r - 0.7) / 4); j <= Math.floor((p.z + p.r + 0.7) / 4); j++) { const k = i * 1000 + j, l = this.near.get(k); if (l) l.push(p); else this.near.set(k, [p]) } }
    return this.near.get(Math.floor(x / 4) * 1000 + Math.floor(z / 4)) ?? NONE
  }

  stand(x: number, z: number, y: number): number {
    const { plan } = this, g = plan.groundY(x, z, y), o = this.around(x, z); if (Math.abs(g - y) < 0.9 && plan.walkable(x, z, g, o) && ROUND.every(([a, b]) => plan.walkable(x + a, z + b, g, o)) && this.c.free(x, g, z, STEP, TALL, CLEAR)) return g
    for (const s of STATIONS) if (y < s.y + 3 && y > s.y - 1 && Math.hypot(x - s.x, z - s.z) < s.r + 0.3) return NaN
    const f = this.c.floor(x, y + 0.95, z, 1.9); if (f === -Infinity) return NaN
    const w = poolAt(x, z, y); if (w && f < w.y - 0.02) return NaN
    for (const [a, b] of ROUND) if (this.c.floor(x + a, f + STEP, z + b, 2 * STEP + 0.05) === -Infinity) return NaN
    return this.c.free(x, f, z, STEP, TALL, CLEAR) ? f : NaN
  }
  clear(a: Spot, b: Spot): boolean {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / 0.2)); let y = a.y
    for (let i = 1; i <= n; i++) { const f = this.stand(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, y); if (!(Math.abs(f - y) <= STEP)) return false; y = f }
    return Math.abs(y - b.y) < 0.8
  }
  beside(p: Spot, far = 1.6): Spot | null {
    for (let r = 0; r <= far; r += 0.2) for (let k = 0, n = r ? Math.ceil(r * 16) : 1; k < n; k++) { const x = p.x + Math.sin((k / n) * 6.2832) * r, z = p.z + Math.cos((k / n) * 6.2832) * r, y = this.stand(x, z, p.y); if (Math.abs(y - p.y) < 0.7) return { x, y, z } }
    return null
  }
  private cell(i: number, j: number, y: number) {
    const k = ((i + 1024) * 2048 + j + 1024) * 128 + Math.round(y / STOREY) + 40; let f = this.known.get(k)
    if (f === undefined) { f = this.stand(i * G, j * G, y); if (this.known.size > 120000) this.known.clear(); this.known.set(k, f) } return f
  }

  *search(from: Spot, asked: Spot): Generator<void, Route | null> {
    const legs = this.plan.ways(from, asked), path: Spot[] = []; let a = from
    if (!legs.length || away(from, asked) < 25) { const r = yield* this.either(from, asked); if (!legs.length || r?.whole) return r }
    for (const { path: steps } of legs) {
      if (away(a, steps[0]) > 0.8) { const leg = yield* this.either(a, steps[0]); if (!leg?.whole) return leg ? { path: [...path, ...leg.path], whole: false } : path.length ? { path, whole: false } : null; path.push(...leg.path, ...steps.slice(1)) } else path.push(...steps)
      a = path[path.length - 1]
    }
    if (away(a, asked) < 0.05) return { path, whole: true }
    const last = yield* this.either(a, asked); return last ? { path: [...path, ...last.path], whole: last.whole } : { path, whole: false }
  }
  private *either(from: Spot, asked: Spot): Generator<void, Route | null> {
    const r = yield* this.across(from, asked), goal = r && !r.whole ? this.beside(asked) : null; if (!goal) return r
    const back = yield* this.across(goal, from); if (!back?.whole) return r
    const last = back.path[back.path.length - 1]; return Math.hypot(last.x - from.x, last.z - from.z) > 0.7 ? r : { path: [...back.path.slice(0, -1).reverse(), goal], whole: true }
  }
  private *across(from: Spot, asked: Spot): Generator<void, Route | null> {
    this.around(from.x, from.z); const goal = this.beside(asked) ?? asked, whole = goal !== asked || !Number.isNaN(this.stand(asked.x, asked.z, asked.y))
    if (whole && this.clear(from, goal)) return { path: [goal], whole }
    yield
    const X: number[] = [], Z: number[] = [], Y: number[] = [], cost: number[] = [], back: number[] = [], done: boolean[] = [], at = new Map<number, number>(), heap: number[] = [], rank: number[] = []
    const lift = (n: number, r: number) => { let k = heap.length; heap.push(n); rank.push(r); while (k) { const u = (k - 1) >> 1; if (rank[u] <= r) break; heap[k] = heap[u]; rank[k] = rank[u]; k = u } heap[k] = n; rank[k] = r }
    const take = () => { const top = heap[0], n = heap.pop()!, r = rank.pop()!, m = heap.length; if (m) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= m) break; if (c + 1 < m && rank[c + 1] < rank[c]) c++; if (rank[c] >= r) break; heap[k] = heap[c]; rank[k] = rank[c]; k = c } heap[k] = n; rank[k] = r } return top }
    const spot = (n: number): Spot => ({ x: X[n] * G, y: Y[n], z: Z[n] * G })
    const meet = (i: number, j: number, y: number, g: number, from: number) => {
      const k = ((i + 1024) * 2048 + j + 1024) * 128 + Math.round(y / STOREY) + 40; let n = at.get(k)
      if (n === undefined) { n = X.length; at.set(k, n); X.push(i); Z.push(j); Y.push(y); cost.push(Infinity); back.push(-1); done.push(false) }
      if (done[n] || g >= cost[n] - 1e-6) return; cost[n] = g; back[n] = from; const dx = Math.abs(i * G - goal.x), dz = Math.abs(j * G - goal.z); lift(n, g + 1.2 * (Math.max(dx, dz) + 0.4142 * Math.min(dx, dz)))
    }
    const put = (p: Spot, g: number, from: number) => { X.push(p.x / G); Z.push(p.z / G); Y.push(p.y); cost.push(g); back.push(from); done.push(true); return X.length - 1 }, far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z)
    const off = (p: Spot, n: number) => { const i = Math.round(p.x / G), j = Math.round(p.z / G); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const y = this.cell(i + a, j + b, p.y), q = { x: (i + a) * G, y, z: (j + b) * G }; if (Math.abs(y - p.y) <= STEP && this.clear(p, q)) meet(i + a, j + b, y, cost[n] + far(p, q), n) } }
    const target = this.on(goal), here = this.on(from), used = new Set<readonly Spot[]>(); if (here && here !== target) for (const l of [here, [...here].reverse()]) { let n = -1, p = from, g = 0; for (const q of l === here ? l.slice(-1) : l.slice(1)) { g += far(p, q); n = put(q, g, n); p = q } off(p, n) }
    const i0 = Math.round(from.x / G), j0 = Math.round(from.z / G); for (const R of [1, 3]) { for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) { const y = this.cell(i0 + i, j0 + j, from.y); if (Math.abs(y - from.y) <= 2 * STEP && (R > 1 || this.clear(from, { x: (i0 + i) * G, y, z: (j0 + j) * G }))) meet(i0 + i, j0 + j, y, Math.hypot((i0 + i) * G - from.x, (j0 + j) * G - from.z), -1) } if (heap.length) break }
    if (!heap.length) return null
    let best = heap[0], near = Infinity, last = 0, end = -1
    for (let seen = 0; heap.length && seen < MOST && seen - last < VAIN; ) {
      const n = take(); if (done[n]) continue; done[n] = true; seen++; const p = spot(n), d = away(p, goal)
      if (d < near - 0.05) { near = d; best = n; last = seen }
      if (whole && Math.abs(p.x - goal.x) < G * 1.5 && Math.abs(p.z - goal.z) < G * 1.5 && Math.abs(p.y - goal.y) < 0.8 && this.clear(p, goal)) { end = n; break }
      for (const f of this.flights) for (const up of [false, true]) { const a = f[up ? f.length - 1 : 0]; if (Math.abs(a.x - p.x) > 1 || Math.abs(a.z - p.z) > 1 || Math.abs(a.y - p.y) > STEP || used.has(f)) continue
        const l = up ? [...f].reverse() : f; if (!this.clear(p, a)) continue; used.add(f); let q = p, m = n, g = cost[n]; for (const s of target === f ? l.slice(0, up ? 1 : 2) : l) { g += far(q, s); m = put(s, g, m); q = s } if (target === f) end = m; else off(q, m) }
      if (end >= 0) break
      const open = EIGHT.map(([a, b]) => { const y = this.cell(X[n] + a, Z[n] + b, p.y); const h = Math.abs(y - p.y); return h <= STEP || (h < 2.4 * STEP * Math.max(1, Math.hypot(a, b)) && this.clear(p, { x: (X[n] + a) * G, y, z: (Z[n] + b) * G })) ? y : NaN })
      EIGHT.forEach(([a, b, l], q) => { const y = open[q]; if (Number.isNaN(y) || (q > 3 && (Number.isNaN(open[a > 0 ? 0 : 1]) || Number.isNaN(open[b > 0 ? 2 : 3])))) return; meet(X[n] + a, Z[n] + b, y, cost[n] + l * G * (open.some(Number.isNaN) ? 1.25 : 1), n) })
      if (seen % 8 === 0) yield
    }
    const raw: Spot[] = end >= 0 ? [goal] : []; for (let n = end >= 0 ? end : best; n >= 0; n = back[n]) raw.push(spot(n)); raw.reverse()
    const path: Spot[] = []; let a = from
    for (let i = 0; i < raw.length; ) { let k = i; for (let j = i + 1; j < Math.min(raw.length, i + 70); j += 1 + ((j - i) >> 3)) { yield; if (!this.clear(a, raw[j])) break; k = j } path.push(raw[k]); a = raw[k]; i = k + 1 }
    return { path, whole: end >= 0 }
  }
  find(from: Spot, to: Spot): Route | null { const s = this.search(from, to); for (;;) { const r = s.next(); if (r.done) return r.value } }
}

export class Stroll {
  private i = 0
  private least = Infinity
  private still = 0
  private rest: number[]
  readonly long: number
  constructor(readonly path: Spot[], from: Spot, private t = 0) {
    this.rest = path.map(() => 0); for (let k = path.length - 2; k >= 0; k--) this.rest[k] = this.rest[k + 1] + Math.hypot(path[k + 1].x - path[k].x, path[k + 1].z - path[k].z)
    this.long = this.rest[0] + Math.hypot(path[0].x - from.x, path[0].z - from.z)
  }
  get end() { return this.path[this.path.length - 1] }
  get time() { return this.t }
  left(b: Body) { const p = this.path[this.i]; return Math.hypot(p.x - b.p.x, p.z - b.p.z) + this.rest[this.i] }
  get last() { return this.i >= this.path.length - 1 }
  ahead(b: Body): Spot { const p = this.path[this.i]; return this.last || Math.hypot(p.x - b.p.x, p.z - b.p.z) > 1.6 ? p : this.path[this.i + 1] }
  step(b: Body, dt: number, ask: Ask): 'go' | 'there' | 'stuck' {
    this.t += dt; let p = this.path[this.i], dx = p.x - b.p.x, dz = p.z - b.p.z, d = Math.hypot(dx, dz)
    while (!this.last && d < 0.3) { this.i++; p = this.path[this.i]; dx = p.x - b.p.x; dz = p.z - b.p.z; d = Math.hypot(dx, dz) }
    const left = d + this.rest[this.i]; if (left < 0.1) return 'there'
    if (left < this.least - 0.05) { this.least = left; this.still = 0 } else if ((this.still += dt) > 0.8) return left < 0.4 ? 'there' : 'stuck'
    const WALK = setting('walking', 'speed'), RUN = setting('walking', 'run'), k = Math.min(1, Math.max(0, (this.long - 12) / 16)), top = WALK + 1.5 * k * k * (3 - 2 * k); let v = top * Math.min(1, 0.25 + this.t / 0.45) * Math.min(1, left / (top * 0.47))
    if (!this.last && d < 1.8) { const n = this.path[this.i + 1], ex = n.x - p.x, ez = n.z - p.z, turn = 1 - (ex * dx + ez * dz) / ((Math.hypot(ex, ez) || 1) * (d || 1)); v = Math.min(v, Math.max(1.5, WALK - 1.6 * turn) + d) }
    v = Math.max(0.3, v); ask.run = v > WALK; const s = Math.min(1, v / (ask.run ? RUN : WALK)); ask.x = (dx / d) * s; ask.z = (dz / d) * s; ask.pitch = 0
    return 'go'
  }
}
