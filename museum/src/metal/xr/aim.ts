import { NEAR, type Disc, type Ground } from '../world/layout'
import { MUSEUM, SLOT_BY_ID, zoneUnder } from '../world/plan'

export type V3 = [number, number, number]
export const SNAP = Math.PI / 6
export interface Floor { x: number; y: number; z: number; turn: number }
export const toMuseum = (f: Floor, p: { x: number; y: number; z: number }): V3 => { const c = Math.cos(f.turn), s = Math.sin(f.turn); return [f.x + c * p.x + s * p.z, f.y + p.y, f.z - s * p.x + c * p.z] }
export const standOn = (f: Floor, head: { x: number; y: number; z: number }, [x, y, z]: V3): Floor => { const [hx, , hz] = toMuseum(f, head); return { ...f, x: f.x + x - hx, z: f.z + z - hz, y } }
export const turnBy = (f: Floor, head: { x: number; y: number; z: number }, a: number): Floor => { const [hx, , hz] = toMuseum(f, head), g = { ...f, turn: f.turn + a }, [nx, , nz] = toMuseum(g, head); return { ...g, x: g.x + hx - nx, z: g.z + hz - nz } }

export function arc(from: V3, dir: V3, obstacles: readonly Disc[], speed = 7.5, plan: Pick<Ground, 'groundY' | 'walkable' | 'between'> = MUSEUM): { path: V3[]; land: V3 | null } {
  const path: V3[] = [from], g = 9.8, dt = 0.03; let [x, y, z] = from, vy = dir[1] * speed
  for (let i = 0; i < 90; i++) {
    const was = y; x += dir[0] * speed * dt; z += dir[2] * speed * dt; vy -= g * dt; y += vy * dt
    if (y > was && plan.between(x, z, was, y - 0.1)) return { path, land: null }
    const f = plan.groundY(x, z, Math.max(was, y) - NEAR), walks = (q: number, r: number, o?: readonly Disc[]) => plan.walkable(q, r, plan.groundY(q, r, f), o)
    if (!Number.isFinite(f)) return { path, land: null }
    if (y <= f) { path.push([x, f, z]); return { path, land: walks(x, z, obstacles) ? [x, f, z] : null } }
    if (y < f + 2.2 && !walks(x, z) && i > 2 && y - f > 0.6 && !walks(x + dir[0] * 0.8, z + dir[2] * 0.8)) return { path: [...path, [x, y, z]], land: null }
    if (i % 3 === 0) path.push([x, y, z])
  }
  return { path, land: null }
}

export interface Target { id: string; slot: string; height: number; radius: number; x?: number; y?: number; z?: number }
export function pointedAt(from: V3, dir: V3, works: Iterable<Target>, reach = 14): string | null {
  const here = zoneUnder(from[0], from[2], from[1]); let best: { id: string; slot: string; t: number; miss: number } | null = null
  for (const w of works) {
    const s = SLOT_BY_ID[w.slot]; if (!s || s.zone !== here) continue
    const r = Math.max(0.3, w.radius * 1.15, w.height / 7), x = w.x ?? s.x, z = w.z ?? s.z; let t0 = reach, miss = Infinity
    for (let k = 0; k <= 4; k++) { const y = (w.y ?? s.y) + (w.height * k) / 4, ox = x - from[0], oy = y - from[1], oz = z - from[2], t = ox * dir[0] + oy * dir[1] + oz * dir[2], m = Math.hypot(ox - dir[0] * t, oy - dir[1] * t, oz - dir[2] * t); if (t > 0.2 && t < reach && m < r) { t0 = Math.min(t0, t); miss = Math.min(miss, m) } }
    if (miss < Infinity && (!best || (best.slot === w.slot ? miss < best.miss : t0 < best.t))) best = { id: w.id, slot: w.slot, t: t0, miss }
  }
  return best?.id ?? null
}
