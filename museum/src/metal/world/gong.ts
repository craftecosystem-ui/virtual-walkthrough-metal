import type { Mover } from './collide'

export interface Stop { id: string; y: number }
export interface GongForm { hole: number; table: number; walkFrom: number; walkTo: number; edge: number; tableHigh: number; rim: number }
export type Side = 'north' | 'south'
export type GongState = 'open' | 'closing' | 'moving' | 'opening'

const GATE = 1.4, THIN = 0.35
export const GATE_WIDE = 2.4, SILL = { from: 9.2, to: 11.6, wall: 10.8 }

export class Gong implements Mover {
  y: number
  dy = 0
  v = 0
  state: GongState = 'open'
  gate = 1
  /** How fast it goes, of what it was made with (Sutradhar); the engine says it. */
  pace = 1
  at: number
  to: number
  /** An order that came while it was under way or its gates were opening: it goes there next. */
  after: number | null = null
  /** An order is taken, but it stands with open gates until its way is ready for whoever rides. */
  waits = false
  constructor(readonly stops: readonly Stop[], readonly form: GongForm, start = 0, readonly dock: number | null = null) { this.at = this.to = start; this.y = stops[start].y }

  private high(k: number) { return k === this.stops.length ? this.dock! : this.stops[k].y }
  get aloft() { return this.at === this.stops.length }
  get still() { return this.state === 'open' && this.to === this.at }
  isOpen(id: string) { return this.state === 'open' && this.gate > 0.8 && this.stops[this.at]?.id === id }
  gateAt(id: string) { return this.state !== 'moving' && this.stops[this.at]?.id === id ? this.gate : 0 }
  /** How far its own two gates are down, 0 to 1. Under the Crown it is a piece of the floor, and gates standing on it would hide the Crown: they go down over the last way up. Nobody is on it then. */
  get leaf() { const up = this.dock === null ? 0 : Math.max(0, Math.min(1, 1 - (this.dock - this.y) / 1.5)); return this.state === 'moving' || this.aloft ? up : this.gate }
  /** Between which heights it goes now, or null while it has no order. */
  get way(): [number, number] | null { if (this.to === this.at) return null; const to = this.high(this.to); return [Math.min(this.y, to), Math.max(this.y, to)] }
  /** Where it will stand when all orders are carried out. */
  get goal() { return this.after ?? this.to }
  /** No order is lost: one that comes under way is carried out as soon as the gates have opened. False only for a floor where it does not stop. */
  send(id: string | 'dock'): boolean {
    const k = id === 'dock' ? (this.dock === null ? -1 : this.stops.length) : this.stops.findIndex((s) => s.id === id); if (k < 0) return false
    if (this.state === 'moving' || this.state === 'opening') { this.after = k === this.to ? null : k; return true }
    this.after = null; this.to = k; return true
  }
  set(id: string) { const k = this.stops.findIndex((s) => s.id === id); if (k < 0) return; this.at = this.to = k; this.after = null; this.dy = 0; this.y = this.stops[k].y; this.v = 0; this.gate = 1; this.state = 'open' }
  /** At once under the Crown, for whoever is set down up there: its place in the floor would be an open hole meanwhile. */
  lift() { if (this.dock === null) return; this.at = this.to = this.stops.length; this.after = null; this.y = this.dock; this.v = this.dy = this.gate = 0; this.state = 'open' }

  holds(x: number, z: number) { const q = Math.hypot(x, z); return q > this.form.hole && q < this.form.edge }
  aboard(p: { x: number; y: number; z: number }) { return Math.hypot(p.x, p.z) < this.form.edge && p.y > this.y - 0.6 && p.y < this.y + 3 }
  between(p: { x: number; y: number; z: number }) { const q = Math.hypot(p.x, p.z), s = this.stops[this.at]; return !!s && Math.abs(p.y - s.y) < 1.4 && q > this.form.walkTo - 0.25 && q < SILL.wall + 0.3 && Math.abs(p.x) < GATE_WIDE / 2 + 0.4 }

  /** `holds`: a storey on its way is not there yet, so it does not leave. */
  step(dt: number, who: { aboard: boolean; between: boolean; holds?: boolean }) {
    this.dy = 0; this.waits = false; const y0 = this.y
    if (this.state === 'open') { if (this.to !== this.at) { if (this.to === this.stops.length && who.aboard) { this.to = this.at; return } if (who.holds) { this.waits = true; return } this.state = 'closing' } else return }
    if (this.state === 'closing') { if (who.between) { this.gate = Math.min(1, this.gate + dt / GATE); return } if (this.to === this.stops.length && who.aboard) { this.to = this.at; this.state = 'opening'; return } this.gate = Math.max(0, this.gate - dt / GATE); if (this.gate === 0) { this.state = 'moving'; this.v = 0 } return }
    if (this.state === 'opening') { if (this.aloft) { this.state = 'open'; this.gate = 0 } else { this.gate = Math.min(1, this.gate + dt / GATE); if (this.gate === 1) this.state = 'open' } if (this.state === 'open' && this.after !== null) { this.to = this.after; this.after = null } return }
    const FAST = 3.2 * this.pace, GAIN = 0.8 * this.pace, goal = this.high(this.to), left = goal - this.y, way = Math.sign(left), stop = (this.v * this.v) / (2 * GAIN)
    this.v = Math.abs(left) <= stop + Math.abs(this.v) * dt ? Math.max(0.05, Math.abs(this.v) - GAIN * dt) : Math.min(FAST, Math.abs(this.v) + GAIN * dt)
    const go = Math.min(Math.abs(left), this.v * dt); this.y += way * go; this.v *= way || 1; this.dy = this.y - y0
    if (Math.abs(goal - this.y) < 0.004) { this.dy += goal - this.y; this.y = goal; this.v = 0; this.at = this.to; this.state = 'opening' }
  }

  shove(p: { x: number; y: number; z: number }, lo: number, hi: number, r: number): { dep: number; x: number; z: number } | null {
    const q = Math.hypot(p.x, p.z), f = this.form; if (q > SILL.to + r + 0.6) return null
    const ux = q > 1e-4 ? p.x / q : 1, uz = q > 1e-4 ? p.z / q : 0; let dep = 0, s = 1
    // under way nobody jumps over its rail or its table
    const over = this.state === 'moving' ? 2 : 0, on = p.y + hi > this.y && p.y + lo < this.y + f.rim + over && q < f.edge + 0.3
    if (p.y + hi > this.y - THIN && p.y + lo < this.y + f.tableHigh + over && q < f.table + r) { dep = f.table + r - q; s = 1 }
    else if (on && q > f.walkTo - r) {
      const inward = q - (f.walkTo - r), side = Math.abs(p.x) - (GATE_WIDE / 2 - r)
      if (this.state !== 'moving' && this.gate > 0.8 && Math.abs(p.z) > 5 && side < 0.6) { if (side <= 0) return null; if (side < inward) return { dep: side, x: -Math.sign(p.x), z: 0 } }
      dep = inward; s = -1
    }
    else if (!on || q > f.edge) {
      const stop = this.stops.find((k) => Math.abs(p.y - k.y) < 1.4)
      if (stop && !this.isOpen(stop.id) && Math.abs(p.x) < GATE_WIDE / 2 + r && q < SILL.wall + r && q > SILL.wall - 1.2) { dep = SILL.wall + r - q; s = 1 }
    }
    return dep > 0 ? { dep, x: ux * s, z: uz * s } : null
  }
}
