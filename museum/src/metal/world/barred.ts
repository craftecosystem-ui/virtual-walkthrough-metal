import type { Mover } from './collide'

export interface Bar { at: readonly [number, number]; out: readonly [number, number]; wide: number; floor: number; pit?: boolean; to?: string }
export const BARS = { from: 0.95, to: 1.55, high: 3.6, spare: 0.5 }
/** Before a pit the feet stop at the railing and not behind it. */
export const BRINK = { from: -0.1, to: 0.5 }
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
    for (const { at, out, wide, floor, pit, to: room } of this.bars) {
      const { from, to } = pit ? BRINK : BARS
      if (p.y + hi < floor || p.y + lo > floor + BARS.high) continue; const x = p.x - at[0], z = p.z - at[1], k = x * out[0] + z * out[1], s = z * out[0] - x * out[1]; if (Math.abs(s) > wide / 2 + BARS.spare || k <= from - r || k >= to + r) continue
      if (room && this.touched) { const now = performance.now(); if (now - this.last > 4000) { this.last = now; this.touched(room) } }
      const near = k - (from - r), far = to + r - k; return near <= far ? { dep: near, x: -out[0], z: -out[1] } : { dep: far, x: out[0], z: out[1] }
    }
    return null
  }
}
