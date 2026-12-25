import { outline } from '../world/outline'
import { LAYOUT } from '../world/plan'
import type { Spot } from '../world/way'

export type Open = (space: string) => boolean
export const ALL: Open = () => true

export function openFrom(covers: Iterable<string>, closed: readonly string[] = []): Open {
  const has = new Set(covers), shut = new Set(closed), is = (s: string) => has.has(s) && !shut.has(s)
  return (s) => (s === 'gong' ? is('gong') && is('shaft') : s.startsWith('cross-') ? is(s) || is('round') : is(s))
}
const spaces = LAYOUT.rooms.filter((r) => r.id !== 'gong').map((r) => ({ id: r.id, out: outline(r.shape), y: r.y ?? 0 }))
export function spaceAt(p: Spot): string | null {
  let best: string | null = null, near = 1.2
  for (const s of spaces) { if (!s.out.holds(p.x, p.z)) continue; const d = Math.abs((typeof s.y === 'function' ? s.y(p.x, p.z) : s.y) - p.y); if (d < near) { near = d; best = s.id } }
  return best
}
const EVERY = 0.5
export function shutOn(from: Spot, path: readonly Spot[], open: Open): string | null {
  let a = from
  for (const b of path) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / EVERY)); for (let i = 0; i <= n; i++) { const k = i / n, s = spaceAt({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k }); if (s && !open(s)) return s } a = b }
  return null
}
