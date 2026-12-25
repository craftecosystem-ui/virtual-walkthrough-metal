import { Matrix4 } from 'three'

/** How a work stands on its stand, from `stands` in room.json: `pose` is a turn, 3 x 3, rows first; `shift` in metres after it; `scale` before both. */
export interface Hold { scale?: number; pose?: number[][]; shift?: number[] }
export const isTurn = (p: unknown): p is number[][] => {
  if (!Array.isArray(p) || p.length !== 3 || p.some((r) => !Array.isArray(r) || r.length !== 3 || !r.every(Number.isFinite))) return false
  const m = p as number[][], dot = (a: number, b: number) => m[a][0] * m[b][0] + m[a][1] * m[b][1] + m[a][2] * m[b][2]
  for (let a = 0; a < 3; a++) for (let b = a; b < 3; b++) if (Math.abs(dot(a, b) - (a === b ? 1 : 0)) > 2e-3) return false
  return m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]) > 0
}
/** The matrix for the shape itself. The group around it is scaled by `grown`, turned and placed; so the shift, meant in true metres, is divided by it. Null: nothing to do, or no true turn. */
export function holdOf(h: Hold | undefined, grown = 1): Matrix4 | null {
  if (!h || (!h.pose && !h.shift && !h.scale)) return null; if (h.pose && !isTurn(h.pose)) return null
  const [a, b, c] = h.pose ?? [[1, 0, 0], [0, 1, 0], [0, 0, 1]], k = h.scale ?? 1, [x, y, z] = (h.shift ?? [0, 0, 0]).map((v) => v / grown)
  return new Matrix4().set(a[0] * k, a[1] * k, a[2] * k, x, b[0] * k, b[1] * k, b[2] * k, y, c[0] * k, c[1] * k, c[2] * k, z, 0, 0, 0, 1)
}
/** Width, height and depth of a work once it is posed. */
export function sizeOf(w: number, h: number, d: number, q?: Hold): [number, number, number] {
  const k = q?.scale ?? 1, p = q?.pose && isTurn(q.pose) ? q.pose : null; if (!p) return [w * k, h * k, d * k]
  return p.map((r) => (Math.abs(r[0]) * w + Math.abs(r[1]) * h + Math.abs(r[2]) * d) * k) as [number, number, number]
}
