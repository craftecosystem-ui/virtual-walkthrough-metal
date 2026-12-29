import { GATE_WIDE } from './gong'
import * as P from './plan'

export interface Blocked { x: number; z: number; r: number; y0: number; y1: number }
export const gongForm = () => ({ ...P.GONG, gate: GATE_WIDE })
export type Moves = Record<string, unknown>
/** The middle of every doorway in which leaves really hang (as the rooms are packed), the way through it, and its floor. The gates of the shaft are told by the gong. */
export const storeyDoors = (rooms: Record<string, { moves?: Moves }>) => hung(Object.values(rooms).flatMap((r) => Object.entries(r.moves ?? {}).flatMap(([name, how]) => { const at = (how as { at?: number[] } | null)?.at; return /door/.test(name) && Array.isArray(at) ? [at] : [] })))
const hung = (hinges: number[][]) => P.LAYOUT.doors.filter((d) => d.a !== 'gong' && d.b !== 'gong').map((d) => { const x = (d.p[0] + d.q[0]) / 2, z = (d.p[1] + d.q[1]) / 2, l = Math.hypot(d.q[0] - d.p[0], d.q[1] - d.p[1]) || 1; return { a: d.a, b: d.b, x, z, w: d.w, y: d.y ? Math.min(...d.y) : (P.FLOORS as Record<string, number>)[d.level ?? 'mouth'] ?? 0, out: [(d.q[0] - d.p[0]) / l, (d.q[1] - d.p[1]) / l] as const } }).flatMap((d) => { const h = hinges.find((q) => Math.hypot(q[0] - d.x, q[2] - d.z) < d.w / 2 + 0.6); return h ? [{ ...d, y: h[1] }] : [] })
