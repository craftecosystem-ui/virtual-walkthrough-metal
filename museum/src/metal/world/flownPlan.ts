import { GATE_WIDE } from './gong'
import * as P from './plan'

export interface Blocked { x: number; z: number; r: number; y0: number; y1: number }
export const gongForm = () => ({ ...P.GONG, gate: GATE_WIDE })
/** The middle of every doorway of the plan, the way through it, and its floor. The gates of the shaft are told by the gong. */
export const storeyDoors = () => P.LAYOUT.doors.filter((d) => d.a !== 'gong' && d.b !== 'gong').map((d) => { const x = (d.p[0] + d.q[0]) / 2, z = (d.p[1] + d.q[1]) / 2, l = Math.hypot(d.q[0] - d.p[0], d.q[1] - d.p[1]) || 1; return { a: d.a, b: d.b, x, z, w: d.w, y: d.y ? Math.min(...d.y) : (P.FLOORS as Record<string, number>)[d.level ?? 'mouth'] ?? 0, out: [(d.q[0] - d.p[0]) / l, (d.q[1] - d.p[1]) / l] as const } })
