import type { Mover } from './collide'

export interface Bar { at: readonly [number, number]; out: readonly [number, number]; wide: number; floor: number; pit?: boolean; early?: boolean; to?: string }
/** From where to where a closed way is barred, counted from the end of the room outwards. It begins before the leaves of the door (`REACH` in shut.ts), so that whoever is pressed against it still has them before the eyes. */
export const BARS = { from: 0.2, to: 1.55, high: 3.6, spare: 0.5 }
/** Whether a leaf that turns at a place hangs in a closed way: it stays shut, for behind it is nothing. */
export const inBar = (bars: readonly Bar[], x: number, y: number, z: number): boolean => bars.some((b) => { const dx = x - b.at[0], dz = z - b.at[1], out = dx * b.out[0] + dz * b.out[1]; return out > -0.5 && out < 2.5 && Math.abs(dz * b.out[0] - dx * b.out[1]) < b.wide / 2 + 0.4 && Math.abs(y - b.floor) < 2.5 })
/** Before a pit the feet stop at the railing and not behind it. */
export const BRINK = { from: -0.1, to: 0.5 }
/** Where a way leaves the opened plan its door belongs to the room and stands inside it, so the feet stop sooner: else the eye would be in the leaves. */
export const EARLY = { from: -0.25, to: BARS.to }
const spanOf = (b: Bar) => (b.pit ? BRINK : b.early ? EARLY : BARS)
/** Whether a place lies in a closed way, behind the end of its room: nobody can walk there, so nobody is set down there either. Where feet are stopped from inside the room is not meant, and neither is the floor of a room that is there (`stands`): a way may end close beside another room. */
export const behindBar = (bars: readonly Bar[], x: number, y: number, z: number, stands: (x: number, y: number, z: number) => boolean): boolean => !stands(x, y, z) && bars.some((b) => { const dx = x - b.at[0], dz = z - b.at[1], k = dx * b.out[0] + dz * b.out[1], { from, to } = spanOf(b); return k > from && k < to + BARS.spare && Math.abs(dz * b.out[0] - dx * b.out[1]) < b.wide / 2 + BARS.spare && Math.abs(y - b.floor) < 1.4 })
/** The closed ways to rooms that are not built stop the feet from both sides, as the gates of the gong do. */
export class Barred implements Mover {
  readonly y = -Infinity
  readonly dy = 0
  bars: readonly Bar[] = []
  /** Told which way is closed when someone walks against it, once in a while and not at every step. */
  touched: ((to: string) => void) | null = null
  private last = -1e9
  holds() { return false }
  shove(p: { x: number; y: number; z: number }, lo: number, hi: number, r: number): { dep: number; x: number; z: number } | null {
    for (const bar of this.bars) {
      const { at, out, wide, floor, to: room } = bar, { from, to } = spanOf(bar)
      if (p.y + hi < floor || p.y + lo > floor + BARS.high) continue; const x = p.x - at[0], z = p.z - at[1], k = x * out[0] + z * out[1], s = z * out[0] - x * out[1]; if (Math.abs(s) > wide / 2 + BARS.spare || k <= from - r || k >= to + r) continue
      if (room && this.touched) { const now = performance.now(); if (now - this.last > 4000) { this.last = now; this.touched(room) } }
      const near = k - (from - r), far = to + r - k; return near <= far ? { dep: near, x: -out[0], z: -out[1] } : { dep: far, x: out[0], z: out[1] }
    }
    return null
  }
}
