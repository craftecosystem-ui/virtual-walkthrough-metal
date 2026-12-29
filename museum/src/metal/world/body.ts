import * as THREE from 'three'
import { setting } from '../sutradhar/lines'
import { COUNTRY, EYE, poolAt, type Pool } from './plan'
import { type Collider, FLOOR, type Mover, type Touch } from './collide'
import type { Moment, Surface, Wet } from '../engine/events'

const V = THREE.Vector3
export const TALL = 1.78, WIDE = 0.27, STEP = 0.46
const G = 11.5, JUMP = 5.0, FLOAT = EYE - 0.13, STRIDE = 0.78
export const HARD = 17.5
/** Nobody falls further than this (a jump down the stairs to the lip is up to 3.1 m above them): whoever comes down with no floor under them within it stands at once where they last stood well. Down a stair one jump may well end lower than that, and is no fall. */
export const NET = 4

export interface Ask { x: number; z: number; run: boolean; jump: boolean; down: boolean; pitch: number }
export const REST: Ask = { x: 0, z: 0, run: false, jump: false, down: false, pitch: 0 }

export class Body {
  p = new V()
  v = new V()
  onFloor = false
  wet: Wet = 'dry'
  pool: Pool | null = null
  depth = 0
  climb = -1
  fell = 0
  walked = 0
  lost = 0
  lostAt = new V()
  ride: Mover | null = null
  carried = 0
  wind = new V()
  tell: (m: Moment) => void = () => {}
  surface: (x: number, y: number, z: number) => Surface = () => 'plate'
  /** Whether a place lies on a floor of the plan that is built: only such a place is kept to go back to. */
  stands: (x: number, y: number, z: number) => boolean = () => true
  private from = new V()
  private to = new V()
  private air = 0
  private hung = 0
  private lastY = 0
  private ask = 0
  private held = false
  private foot: 0 | 1 = 0
  private stroke = 0
  private safe = new V()
  private calm = 0
  private jam = 0
  private t: Touch[] = []
  private n = new V()
  private o = new V()
  private d = new V()
  constructor(public c: Collider) {}

  place(x: number, y: number, z: number) {
    const f = this.c.floor(x, y + 1.2, z, 6); this.p.set(x, f > -Infinity ? f : y, z); this.v.set(0, 0, 0); this.climb = -1; this.fell = 0; this.air = 0; this.calm = 0; this.jam = 0; this.onFloor = f > -Infinity; this.wind.set(0, 0, 0); this.safe.copy(this.p); this.water()
  }
  recover() { this.lost++; this.lostAt.copy(this.p); this.place(this.safe.x, this.safe.y, this.safe.z) }
  get safePlace(): Readonly<THREE.Vector3> { return this.safe }

  step(dt: number, a: Ask) {
    dt = Math.min(dt, 0.1); const n = Math.min(12, Math.max(1, Math.ceil(Math.max(dt / 0.0125, (this.v.length() * dt) / 0.16)))), h = dt / n
    if (a.jump && !this.held) this.ask = 0.14
    this.held = a.jump
    this.carried = 0; if (this.ride && this.onFloor && this.ride.holds(this.p.x, this.p.z) && Math.abs(this.p.y + this.ride.dy - this.ride.y) < 0.12) { this.carried = this.ride.y - this.p.y; this.p.y = this.ride.y }
    // whoever jumps on it goes along with it in the air too: the height of the jump is that above the table
    else if (this.ride && this.aloft()) this.p.y += this.ride.dy
    for (let k = 0; k < n; k++) { this.sub(h, a); if (!this.onFloor && this.climb < 0 && this.v.y > 0.05 && this.wet === 'dry') this.v.y = Math.min(this.v.y, Math.max(0.05, this.lofts())) }
    this.ride = this.onFloor ? this.c.carrier(this.p.x, this.p.y, this.p.z) : this.aloft() ? this.ride : null
    this.guard(dt)
  }

  /** In the air over what carried it a moment ago, and no higher than a jump goes. */
  private aloft() { const { ride: r, p } = this; return !!r && !this.onFloor && this.climb < 0 && r.holds(p.x, p.z) && p.y > r.y - 0.4 && p.y < r.y + 2 }

  /** How fast one may still go up, so that the head stays under whatever hangs over the way of this jump: a lintel, a vault, the underside of a stair. Whoever sprang against one stood still in the air and came down before the door. */
  private lofts(): number {
    const { p, v, c } = this, go = Math.hypot(v.x, v.z), up = v.y, moves = go > 0.05, ux = moves ? v.x / go : 0, uz = moves ? v.z / go : 0, reach = TALL + (up * up) / (2 * G) + 0.04; let most = up
    const under = (free: number, s: number) => { if (free <= 0) return; const a = moves ? Math.max(0, s - WIDE - 0.12) / go : 0, b = moves ? (s + WIDE + 0.12) / go : 9, t = Math.max(a, Math.min(b, Math.sqrt((2 * free) / G))); if (t > 1e-3) most = Math.min(most, free / t + (G * t) / 2) }
    const ahead = (y: number, far: number) => { this.o.set(p.x, p.y + y, p.z); this.d.set(ux, 0, uz); return Math.min(far, c.cast(this.o, this.d, far, this.n)) }
    const end = moves ? ahead(0.9, Math.min(6, (go * 2 * up) / G) + WIDE) : 0
    // the face of a wall over a doorway, which has no underside
    if (moves) for (let y = reach; y > TALL - 0.1; y -= 0.1) { const s = ahead(y, end); if (s < end - 0.05) under(y - 0.1 - TALL - 0.04, s) }
    for (let s = 0; ; s = Math.min(end, s + 0.24)) { this.o.set(p.x + ux * s, p.y + 0.9, p.z + uz * s); this.d.set(0, 1, 0); under(c.cast(this.o, this.d, reach - 0.9, this.n) + 0.9 - TALL - 0.04, s); if (s >= end) return most }
  }

  private water() {
    const w = poolAt(this.p.x, this.p.z, this.p.y), was = this.wet; this.pool = w; this.depth = w ? Math.max(0, w.y - this.p.y) : 0
    const eye = this.p.y + EYE; this.wet = !w || this.depth <= 0.02 ? 'dry' : eye < w.y - 0.02 ? 'under' : this.depth > 1.28 ? 'swim' : 'wade'
    if (was !== this.wet) { if (w && (was === 'dry' || (this.v.y < -4 && was !== 'under' && this.wet !== 'wade'))) this.tell({ k: 'splash', speed: Math.max(0, -this.v.y), x: this.p.x, y: w.y, z: this.p.z, out: false }); else if (this.wet === 'dry') this.tell({ k: 'splash', speed: 0, x: this.p.x, y: this.p.y, z: this.p.z, out: true }); if ((was === 'under') !== (this.wet === 'under')) this.tell({ k: 'under', on: this.wet === 'under' }) }
  }

  private sub(h: number, a: Ask) {
    const { p, v, c, t } = this, len = Math.min(1, Math.hypot(a.x, a.z))
    this.ask -= h
    if (this.climb >= 0) {
      const tall = this.to.y - this.from.y, T = 0.34 + 0.24 * Math.max(0.2, tall); this.climb += h / T; const k = Math.min(1, this.climb), up = Math.min(1, k / 0.72), over = Math.max(0, (k - 0.55) / 0.45), e = (q: number) => q * q * (3 - 2 * q)
      p.set(this.from.x + (this.to.x - this.from.x) * e(over), this.from.y + tall * e(up), this.from.z + (this.to.z - this.from.z) * e(over)); this.water()
      if (k >= 1) { this.climb = -1; v.set(0, 0, 0); this.onFloor = true; this.air = 0 } return
    }
    const swim = this.wet === 'swim' || this.wet === 'under', was = this.onFloor
    if (swim) this.swim(h, a, len)
    else {
      const drag = this.wet === 'wade' ? 1 - 0.55 * Math.min(1, this.depth / 1.2) : 1, sp = (a.run ? setting('walking', 'run') : setting('walking', 'speed')) * drag, k = was ? 1 - Math.exp(-h * (len > 0.05 ? 9 : 12)) : 1 - Math.exp(-h * 1.7)
      if (was || len > 0.05) { v.x += (a.x * sp - v.x) * k; v.z += (a.z * sp - v.z) * k }
      v.y -= G * h; v.y = Math.max(-38, v.y)
      if (this.ask > 0 && (was || this.air < 0.12) && v.y < 2) { this.ask = 0; v.y = JUMP * (this.wet === 'wade' ? 0.8 : 1); this.onFloor = false; this.air = 1; this.tell({ k: 'jump', surface: this.surface(p.x, p.y, p.z), depth: this.depth }) }
    }
    v.addScaledVector(this.wind, h)
    const x0 = p.x, z0 = p.z, y0 = p.y; p.addScaledVector(v, h)
    t.length = 0; const lo = swim ? 0.1 : STEP; c.push(p, lo, TALL, WIDE, t)
    let wall: THREE.Vector3 | null = null, hill = false
    for (const q of t) { const s = v.dot(q.n); if (s < 0) { v.addScaledVector(q.n, -s) } if (q.n.y > FLOOR) hill = true; if (Math.abs(q.n.y) < 0.5 && q.n.x * a.x + q.n.z * a.z < -0.25) wall = q.n }
    const falling = -v.y, reach = was && v.y <= 0.01 + 0 ? STEP : 0.03; let f = -Infinity
    if (v.y <= 0.02 || was || hill) { const top = STEP + 0.4; for (let k = 0; k < 5; k++) { const q = k ? 0.15 : 0, y = c.floor(p.x + (k === 1 ? q : k === 2 ? -q : 0), p.y + top, p.z + (k === 3 ? q : k === 4 ? -q : 0), top + Math.max(reach, (y0 - p.y) + 0.03)); if (y > f && y <= p.y + STEP + 0.02) f = y } }
    if (f > -Infinity && (v.y <= 0.02 || hill) && !(swim && f < p.y - 0.02)) {
      if (!was) { const deep = this.pool ? this.pool.y - f : 0; if (falling > 2.2) this.tell({ k: 'land', surface: this.surface(p.x, f, p.z), speed: falling, depth: Math.max(0, deep) }); if (falling > HARD && deep < 0.7) this.fell = falling; if (falling > 5) { v.x *= 0.45; v.z *= 0.45 } }
      p.y = swim ? Math.max(p.y, f) : f; if (!swim || f >= p.y - 0.01) v.y = hill && !swim ? 0 : Math.max(0, v.y); this.onFloor = true; this.air = 0
    } else { this.onFloor = false; this.air = swim ? 0 : this.air + h }
    this.hung = !swim && !this.onFloor && Math.abs(p.y - this.lastY) < 0.4 * h ? this.hung + h : 0; this.lastY = p.y; if (this.hung > 0.3) { this.onFloor = true; this.air = 0; v.y = Math.max(0, v.y) }
    this.water()
    // only out of the water: who could climb a rail would stand on it and drop off outside
    if (wall && len > 0.2 && swim) this.reach(a.x / len, a.z / len)
    const moved = Math.hypot(p.x - x0, p.z - z0); if (this.onFloor && !swim) { const b = Math.floor(this.walked / STRIDE); this.walked += moved; if (Math.floor(this.walked / STRIDE) !== b) { this.foot = this.foot ? 0 : 1; this.tell({ k: 'step', surface: this.surface(p.x, p.y, p.z), speed: moved / h, depth: this.depth, foot: this.foot }) } }
    this.jam = len > 0.5 && moved < h * 0.15 ? this.jam + h : Math.max(0, this.jam - h * 3)
  }
  get jammed() { return this.jam }

  private swim(h: number, a: Ask, len: number) {
    const { p, v } = this, w = this.pool!, under = this.wet === 'under', sp = a.run ? 2.7 : 1.75, dive = under || a.pitch < -0.45, cp = dive ? Math.cos(a.pitch) : 1, k = 1 - Math.exp(-h * 2.6)
    v.x += (a.x * sp * cp - v.x) * k; v.z += (a.z * sp * cp - v.z) * k
    const rest = w.y - FLOAT; let vy = Math.max(-1.6, Math.min(1.7, (rest - p.y) * 1.7)); const ahead = len > 0.1 ? Math.sin(a.pitch) * sp * len : 0
    if (dive && ahead) vy = ahead; if (a.down) vy = -sp; if (a.jump) vy = under || p.y < rest - 0.05 ? sp : 0
    const plunge = Math.max(0, -v.y - 3) * 0.9; v.y += (vy - v.y) * (1 - Math.exp(-h * (plunge > 0 ? 2.4 : 3.4)))
    if (v.y > 0 && p.y + v.y * h > rest) { p.y = Math.min(p.y, Math.max(rest, p.y)); v.y = Math.min(v.y, Math.max(0, (rest - p.y) * 4)) }
    this.stroke += h * (0.35 + v.length()); if (this.stroke > 1.55 && len > 0.1) { this.stroke = 0; this.tell({ k: 'stroke', under, speed: v.length() }) }
  }

  private reach(dx: number, dz: number) {
    const { p, c } = this, top = 2.35, x = p.x + dx * (WIDE + 0.32), z = p.z + dz * (WIDE + 0.32)
    this.d.set(0, -1, 0); this.o.set(x, p.y + top, z); const q = c.cast(this.o, this.d, top - STEP * 0.6, this.n); if (q === Infinity || this.n.y < 0.72) return
    const y = p.y + top - q; if (y - p.y < 0.05) return
    if (!c.free(x, y, z, 0.12, TALL, WIDE * 0.95)) return
    this.d.set(0, 1, 0); this.o.set(p.x, p.y + 1.2, p.z); if (c.cast(this.o, this.d, y - p.y + TALL - 1.2) !== Infinity) return
    for (const up of [0.25, 1.0, TALL - 0.2]) { this.d.set(dx, 0, dz); this.o.set(p.x, y + up, p.z); if (c.cast(this.o, this.d, WIDE + 0.32) !== Infinity) return }
    this.from.copy(p); this.to.set(x, y, z); this.climb = 0; this.ask = 0; this.onFloor = false; this.tell({ k: 'climb', height: y - p.y })
  }

  /** Coming down with nothing under any part of the feet. A jump over a gap is no fall, and neither is one on the gong. */
  private falls() {
    const { p, v, c } = this; if (this.onFloor || this.climb >= 0 || this.wet !== 'dry' || v.y >= 0 || this.aloft()) return false
    for (const [a, b] of [[0, 0], [WIDE, 0], [-WIDE, 0], [0, WIDE], [0, -WIDE]]) if (c.floor(p.x + a, p.y + STEP, p.z + b, STEP + NET) > -Infinity) return false
    return true
  }

  private guard(dt: number) {
    const { p, v } = this
    for (const [k, lo, hi] of [['x', -COUNTRY.x, COUNTRY.x], ['z', COUNTRY.z0, COUNTRY.z1]] as const) { if (p[k] < lo) { p[k] = lo; v[k] = Math.max(0, v[k]) } if (p[k] > hi) { p[k] = hi; v[k] = Math.min(0, v[k]) } }
    if (!Number.isFinite(p.x + p.y + p.z) || p.y < -24 || p.y > 120) return this.recover()
    if (this.falls()) return this.recover()
    if (this.onFloor && !this.ride && this.wet === 'dry' && Math.abs(v.y) < 0.1) { this.calm += dt; if (this.calm > 0.4 && this.stands(p.x, p.y, p.z) && this.c.free(p.x, p.y, p.z, STEP, TALL, WIDE)) { this.safe.copy(p); this.calm = 0 } } else this.calm = 0
    if (this.air > 9) this.recover()
  }
}

