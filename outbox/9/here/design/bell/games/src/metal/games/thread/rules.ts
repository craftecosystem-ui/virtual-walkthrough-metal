export type P = readonly [turn: number, height: number]
export interface Thread { a: P; b: P }
export const TOUCH = 0.012, ROUND = 2.6
const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1], less = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]]
const flat = (p: P): P => [p[0] * ROUND, p[1]]
function toLine(p: P, a: P, b: P) { const ab = less(b, a), t = Math.max(0, Math.min(1, dot(less(p, a), ab) / (dot(ab, ab) || 1))), d = less(p, [a[0] + ab[0] * t, a[1] + ab[1] * t]); return Math.sqrt(dot(d, d)) }
const side = (a: P, b: P, c: P) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
function near(a: P, b: P, c: P, d: P) {
  if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return 0
  return Math.min(toLine(a, c, d), toLine(b, c, d), toLine(c, a, b), toLine(d, a, b))
}
export const touch = (s: Thread, t: Thread) => [-2, -1, 0, 1, 2].some((k) => near(flat(s.a), flat(s.b), flat([t.a[0] + k, t.a[1]]), flat([t.b[0] + k, t.b[1]])) <= TOUCH)
export const FOOT = 0.02
export function filled(threads: readonly Thread[]): boolean[] {
  const on = threads.map((t) => Math.min(t.a[1], t.b[1]) <= FOOT), go = on.flatMap((v, i) => (v ? [i] : []))
  for (let i = go.pop(); i !== undefined; i = go.pop()) threads.forEach((t, j) => { if (!on[j] && touch(threads[i], t)) { on[j] = true; go.push(j) } })
  return on
}
export const loose = (threads: readonly Thread[]) => filled(threads).flatMap((v, i) => (v ? [] : [i]))
export const cast = (threads: readonly Thread[]) => { const on = filled(threads); return threads.filter((_, i) => on[i]) }
export const open = (threads: readonly Thread[], p: P, half = TOUCH) => !threads.some((t) => [-2, -1, 0, 1, 2].some((k) => toLine(flat(p), flat([t.a[0] + k, t.a[1]]), flat([t.b[0] + k, t.b[1]])) <= half))
export const wind = (from: number, to: number, turns: number): Thread[] => Array.from({ length: Math.ceil(turns) * 12 }, (_, i, l = Math.ceil(turns) * 12) => ({ a: [((i / l) * turns) % 1, from + ((to - from) * i) / l] as P, b: [((i / l) * turns) % 1 + turns / l, from + ((to - from) * (i + 1)) / l] as P }))
