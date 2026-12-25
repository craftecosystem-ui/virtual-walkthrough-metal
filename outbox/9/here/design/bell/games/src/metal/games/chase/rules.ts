export const W = 40, H = 40, TEAR = 0.55, HARDER = 0.06, DEEP = 0.5
export type Side = 'back' | 'front'
export interface Plate { side: Side; pitch: boolean; up: Float32Array; hard: Float32Array; torn: boolean }
export const plate = (): Plate => ({ side: 'back', pitch: true, up: new Float32Array(W * H), hard: new Float32Array(W * H), torn: false })
export const seen = (side: Side, x: number) => (side === 'back' ? W - 1 - x : x)
export function thinnest(p: Plate): number {
  let most = 0
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { const i = y * W + x; most = Math.max(most, (p.up[i + 1] - p.up[i]) ** 2 + (p.up[i + W] - p.up[i]) ** 2) }
  return 1 / Math.sqrt(1 + most)
}
export type Answer = 'pressed' | 'slides' | 'hard' | 'torn'
export function punch(p: Plate, x: number, y: number, r: number): { plate: Plate; answer: Answer } {
  if (p.torn) return { plate: p, answer: 'torn' }
  if (!p.pitch) return { plate: p, answer: 'slides' }
  const cx = seen(p.side, x), up = p.up.slice(), hard = p.hard.slice(), way = p.side === 'back' ? 1 : -1; let moved = 0
  for (let j = Math.max(0, y - 2 * r); j <= Math.min(H - 1, y + 2 * r); j++) for (let i = Math.max(0, cx - 2 * r); i <= Math.min(W - 1, cx + 2 * r); i++) {
    const g = Math.exp(-((i - cx) ** 2 + (j - y) ** 2) / (r * r)), k = j * W + i, soft = Math.max(0, 1 - p.hard[k]); up[k] += way * DEEP * g * soft; hard[k] = Math.min(1, hard[k] + HARDER * g * 3); moved = Math.max(moved, g * soft)
  }
  const next = { ...p, up, hard }; if (moved < 0.15) return { plate: p, answer: 'hard' }
  return thinnest(next) < TEAR ? { plate: { ...next, torn: true }, answer: 'torn' } : { plate: next, answer: 'pressed' }
}
export const lift = (p: Plate): Plate => ({ ...p, pitch: false })
export const anneal = (p: Plate): Plate => (p.pitch ? p : { ...p, hard: new Float32Array(W * H) })
export const turn = (p: Plate): Plate => (p.pitch ? p : { ...p, side: p.side === 'back' ? 'front' : 'back' })
export const lay = (p: Plate): Plate => ({ ...p, pitch: true })
export const height = (p: Plate, x: number, y: number) => (p.side === 'front' ? 1 : -1) * p.up[y * W + seen(p.side, x)]
