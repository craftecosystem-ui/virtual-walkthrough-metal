import type { Blow } from '../world/gong'

export const DRAW = { rest: 180, full: 1100, least: 0.35, tap: 0.55 }
export function drawn(ms: number): number {
  if (!(ms > DRAW.rest)) return DRAW.tap
  const u = Math.min(1, (ms - DRAW.rest) / (DRAW.full - DRAW.rest)); return DRAW.tap + (1 - DRAW.tap) * u * u * (3 - 2 * u)
}
export const sideOf = (p: { x: number; z: number }) => (p.x < 0 ? -1 : 1)
export function onDisc(x: number, y: number, r: number): number { return Math.min(1, Math.hypot(x, y) / Math.max(1, r)) }
export const byHand = (ms: number, place: number, p: { x: number; z: number }): Blow => ({ hard: drawn(ms), place, side: sideOf(p) })

type V3 = readonly [number, number, number]
export const SWING = { reach: 0.42, near: 0.34, soft: 0.5, full: 4.5, window: 0.09 }
export class Swing {
  private was: { t: number; p: V3 }[] = []
  private free = true
  step(t: number, hand: V3, dir: V3, boss: V3): number | null {
    const l = Math.hypot(...dir) || 1, p: V3 = [hand[0] + (dir[0] / l) * SWING.reach, hand[1] + (dir[1] / l) * SWING.reach, hand[2] + (dir[2] / l) * SWING.reach]
    const last = this.was.at(-1); if (last && (t <= last.t || t - last.t > 0.2 || Math.hypot(p[0] - last.p[0], p[1] - last.p[1], p[2] - last.p[2]) > 0.8)) this.was = []
    this.was.push({ t, p }); while (this.was.length > 2 && t - this.was[0].t > SWING.window) this.was.shift()
    const d = Math.hypot(p[0] - boss[0], p[1] - boss[1], p[2] - boss[2]); if (!this.free) { if (d > SWING.near * 1.4) { this.free = true; this.was = [{ t, p }] } return null }
    const a = this.was[0]; if (this.was.length < 2) return null
    const k = 1 / (t - a.t), v: V3 = [(p[0] - a.p[0]) * k, (p[1] - a.p[1]) * k, (p[2] - a.p[2]) * k], u = d || 1, to = -(v[0] * (p[0] - boss[0]) + v[1] * (p[1] - boss[1]) + v[2] * (p[2] - boss[2])) / u
    const w: V3 = [boss[0] - a.p[0], boss[1] - a.p[1], boss[2] - a.p[2]], q: V3 = [p[0] - a.p[0], p[1] - a.p[1], p[2] - a.p[2]], s = Math.min(1, Math.max(0, (w[0] * q[0] + w[1] * q[1] + w[2] * q[2]) / (q[0] ** 2 + q[1] ** 2 + q[2] ** 2 || 1)))
    const miss = Math.hypot(w[0] - q[0] * s, w[1] - q[1] * s, w[2] - q[2] * s), speed = Math.hypot(...v)
    if (miss > SWING.near || speed < SWING.soft || (d < SWING.near && to < 0 && s < 0.02)) return null
    this.free = false; return Math.min(1, 0.2 + (0.8 * (speed - SWING.soft)) / (SWING.full - SWING.soft))
  }
}
