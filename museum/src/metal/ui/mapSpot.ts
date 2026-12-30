/**
 * Where on a map a click fell, in the units of its drawing, and where one comes to stand for it: on that very spot if anybody can stand there,
 * and otherwise (a pillar, a wall, a pool) as near to it as the room allows.
 */
import type { Disc, Ground } from '../world/layout'

/** A click made with the pointer; null for one made with a key or by a reader of the page, which means the room and no spot in it. */
export function pointOn(svg: SVGSVGElement | null, e: { clientX: number; clientY: number; detail: number }): { x: number; y: number } | null {
  if (!svg || !e.detail) return null
  // older browsers give the box of a thing that is zoomed in its own units, not in the window's
  let zoom = 1; if ((svg as { currentCSSZoom?: number }).currentCSSZoom === undefined) for (let n: Element | null = svg; n; n = n.parentElement) zoom *= Number.parseFloat(getComputedStyle(n).getPropertyValue('zoom')) || 1
  const b = svg.getBoundingClientRect(), v = svg.viewBox.baseVal, k = Math.min(b.width / v.width, b.height / v.height) * zoom; if (!(k > 0)) return null
  // the drawing lies in the middle of its box
  return { x: v.x + v.width / 2 + (e.clientX - (b.left + b.width / 2) * zoom) / k, y: v.y + v.height / 2 + (e.clientY - (b.top + b.height / 2) * zoom) / k }
}

const FAR = 14, STEP = 0.3
/** `fits`: the floor at that height is on the drawing that was clicked, in a room that is open and not deep under water. */
export function spotOn<Z extends string>(plan: Ground<Z>, zone: Z, x: number, z: number, fits: (x: number, z: number, y: number) => boolean, obstacles: readonly Disc[] = []): { x: number; y: number; z: number } | null {
  const meant = plan.meant.groundY(x, z), of = (u: number, v: number, own: boolean) => {
    // of floors over one another, the room that was clicked comes first, then the floor the plan means there
    const l = plan.floorsAt(u, v, obstacles).filter((f) => fits(u, v, f) && plan.walkable(u, v, f, obstacles) && (!own || plan.zoneAt(u, v, f) === zone)).sort((a, b) => Number(plan.zoneAt(u, v, b) === zone) - Number(plan.zoneAt(u, v, a) === zone) || Math.abs(a - meant) - Math.abs(b - meant))
    return l.length ? { x: u, y: plan.groundY(u, v, l[0]), z: v } : null
  }
  const there = of(x, z, false); if (there) return there
  for (let r = STEP; r <= FAR; r += STEP) for (let i = 0, n = Math.ceil((2 * Math.PI * r) / STEP); i < n; i++) { const a = (i / n) * 2 * Math.PI, at = of(x + Math.sin(a) * r, z - Math.cos(a) * r, true); if (at) return at }
  return null
}
/** Which way one looks there, in degrees: as before, unless that would be straight at a wall; then the nearest way to it that is open. */
export function lookFrom(plan: Pick<Ground, 'walkable' | 'groundY'>, at: { x: number; y: number; z: number }, yaw: number): number {
  const open = (deg: number) => { const a = (deg * Math.PI) / 180; let d = 0, y = at.y; for (; d < 3; d += 0.5) { const x = at.x + Math.sin(a) * (d + 0.5), z = at.z - Math.cos(a) * (d + 0.5), f = plan.groundY(x, z, y); if (Math.abs(f - y) > 0.6 || !plan.walkable(x, z, f)) break; y = f } return d }
  let best = yaw, far = open(yaw); if (far >= 2) return yaw
  for (const turn of [30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180]) { const d = open(yaw + turn); if (d >= 2) return yaw + turn; if (d > far) { far = d; best = yaw + turn } }
  return best
}
