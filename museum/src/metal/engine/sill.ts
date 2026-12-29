import { GATE_WIDE, SILL } from '../world/gong'
import { GONG, THE_GONG } from '../world/plan'

interface At { x: number; y: number; z: number }
/** Where one stands on the gong before it is struck, and where one waits for it before its gate, metres from the middle. */
export const BOARD = 7.4, WAIT = 13
/** The sill between the hall and the plate, 1.4 m deep and of the same metal: whoever stands on it is not on the gong yet, and it goes without them. */
export const onSill = (p: At) => { const r = Math.hypot(p.x, p.z); return r >= GONG.edge - 0.55 && r <= SILL.to + 0.2 && Math.abs(p.x) < GATE_WIDE / 2 + 0.2 }
/** A click on the sill means the other side of it: the gong for whoever comes from the hall, the hall for whoever comes from the gong. Only where the gong stands with open gates. */
export function overSill(to: At, from: At, gong = THE_GONG): At {
  const stop = gong.stops.find((s) => Math.abs(s.y - to.y) < 0.6); if (!stop || !gong.isOpen(stop.id) || Math.abs(from.y - stop.y) > 1.2 || !onSill(to)) return to
  const r = Math.hypot(from.x, from.z), out = r < GONG.edge - 0.55; if (out && Math.hypot(to.x, to.z) < GONG.edge) return to
  return { x: to.x * 0.6, y: stop.y, z: Math.sign(to.z) * (out ? WAIT : BOARD) }
}
