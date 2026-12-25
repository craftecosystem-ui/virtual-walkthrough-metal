import type { Mover } from './collide'
import { course, EMPTY, heightAt, speedAt, type Course } from './ride'

export interface Stop { id: string; y: number }
export interface GongForm { hole: number; table: number; walkFrom: number; walkTo: number; edge: number; tableHigh: number; rim: number }
export type Side = 'north' | 'south'
export type GongState = 'open' | 'closing' | 'hush' | 'moving' | 'opening'
export interface Blow { hard: number; place: number; side: number }
export interface Who { aboard: boolean; between: boolean }
type Spot = { x: number; y: number; z: number }

const GATE = 1.4, THIN = 0.35
export const RING = 2.6, HUSH = 0.9, PATIENCE = 10
export const GATE_WIDE = 2.4, SILL = { from: 9.2, to: 11.6, wall: 10.8 }
export const BOSS = { r: 9.985, high: 0.11, wide: 0.23 }
export const TAP: Blow = { hard: 0.55, place: 0, side: 1 }

export class Gong implements Mover {
  y: number
  dy = 0
  v = 0
  state: GongState = 'open'
  gate = 1
  at: number
  to: number
  blow: Blow = TAP
  way: Course | null = null
  tall = 4
  private clock = 0
  private waited = 0
  constructor(readonly stops: readonly Stop[], readonly form: GongForm, start = 0, readonly dock: number | null = null) { this.at = this.to = start; this.y = stops[start].y }

  private high(k: number) { return k === this.stops.length ? this.dock! : this.stops[k].y }
  get aloft() { return this.at === this.stops.length }
  get still() { return this.state === 'open' && this.to === this.at }
  isOpen(id: string) { return this.state === 'open' && this.gate > 0.8 && this.stops[this.at]?.id === id }
  gateAt(id: string) { return this.state !== 'moving' && this.stops[this.at]?.id === id ? this.gate : 0 }
  send(id: string | 'dock', blow: Blow = TAP): boolean {
    const k = id === 'dock' ? (this.dock === null ? -1 : this.stops.length) : this.stops.findIndex((s) => s.id === id); if (k < 0) return false
    if (this.state === 'moving' || this.state === 'hush') return false
    this.to = k; this.blow = blow; return true
  }
  set(id: string) { const k = this.stops.findIndex((s) => s.id === id); if (k < 0) return; this.at = this.to = k; this.dy = 0; this.y = this.stops[k].y; this.v = this.clock = this.waited = 0; this.way = null; this.gate = 1; this.state = 'open' }

  holds(x: number, z: number) { const q = Math.hypot(x, z); return q > this.form.hole && q < this.form.edge }
  aboard(p: Spot) { return Math.hypot(p.x, p.z) < this.form.edge && p.y > this.y - 0.6 && p.y < this.y + this.tall }
  between(p: Spot) { const q = Math.hypot(p.x, p.z), s = this.stops[this.at]; return !!s && Math.abs(p.y - s.y) < 1.4 && q > this.form.walkTo - 0.25 && q < SILL.wall + 0.26 && Math.abs(p.x) < GATE_WIDE / 2 + 0.4 }
  who(all: Iterable<Spot>): Who { const w = { aboard: false, between: false }; for (const p of all) { w.aboard ||= this.aboard(p); w.between ||= this.between(p) } return w }
  boss(near: { x: number }): Spot { return { x: near.x < 0 ? -BOSS.r : BOSS.r, y: this.y + BOSS.high, z: 0 } }

  private refuse(who: Who) { return this.to === this.stops.length && who.aboard }
  step(dt: number, who: Who) {
    this.dy = 0; const y0 = this.y
    if (this.state === 'open') { if (this.to === this.at) return; if (this.refuse(who)) { this.to = this.at; return } this.state = 'closing'; this.clock = this.waited = 0 }
    if (this.state === 'closing') {
      this.clock += dt
      if (this.refuse(who)) { this.to = this.at; this.state = 'opening'; return }
      if (who.between) { this.waited += dt; this.gate = Math.min(1, this.gate + dt / GATE); if (this.waited > PATIENCE) { this.to = this.at; this.state = 'opening' } return }
      this.gate = Math.max(0, this.gate - dt / GATE)
      if (this.gate > 0) return
      if (!who.aboard) this.leave(EMPTY); else if (this.clock >= RING) { this.state = 'hush'; this.clock = 0 }
      return
    }
    if (this.state === 'hush') { this.clock += dt; if (this.clock >= HUSH) this.leave(1); return }
    if (this.state === 'opening') { if (this.aloft) { this.state = 'open'; this.gate = 0; return } this.gate = Math.min(1, this.gate + dt / GATE); if (this.gate === 1) this.state = 'open'; return }
    const c = this.way!; this.clock += dt; this.y = heightAt(c, this.clock); this.v = speedAt(c, this.clock)
    if (this.clock >= c.seconds) { this.at = this.to; this.way = null; this.state = 'opening' }
    this.dy = this.y - y0
  }
  private leave(haste: number) { this.way = course(this.y, this.high(this.to), haste); this.clock = this.v = 0; this.state = 'moving' }

  shove(p: Spot, lo: number, hi: number, r: number): { dep: number; x: number; z: number } | null {
    const q = Math.hypot(p.x, p.z), f = this.form; if (q > SILL.to + r + 0.6) return null
    const ux = q > 1e-4 ? p.x / q : 1, uz = q > 1e-4 ? p.z / q : 0; let dep = 0, s = 1
    const on = p.y + hi > this.y && p.y + lo < this.y + this.tall && q < f.edge + 0.3
    if (p.y + hi > this.y - THIN && p.y + lo < this.y + this.tall && q < f.table + r) { dep = f.table + r - q; s = 1 }
    else if (on && q > f.walkTo - r) {
      const inward = q - (f.walkTo - r), side = Math.abs(p.x) - (GATE_WIDE / 2 - r)
      if (this.state !== 'moving' && this.gate > 0.8 && Math.abs(p.z) > 5 && side < 0.6) { if (side <= 0) return null; if (side < inward) return { dep: side, x: -Math.sign(p.x), z: 0 } }
      dep = inward; s = -1
    }
    else if (!on || q > f.edge) {
      const stop = this.stops.find((k) => Math.abs(p.y - k.y) < 1.4)
      if (stop && this.gateAt(stop.id) <= 0.8 && Math.abs(p.x) < GATE_WIDE / 2 + r && q < SILL.wall + r && q > SILL.wall - 1.2) { dep = SILL.wall + r - q; s = 1 }
    }
    return dep > 0 ? { dep, x: ux * s, z: uz * s } : null
  }
}
