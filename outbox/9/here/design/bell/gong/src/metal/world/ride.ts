export const RIDE = { metres: 56, seconds: 24, ramp: 7 }
const FAST = RIDE.metres / (RIDE.seconds - RIDE.ramp)
export const PUSH = (Math.PI * FAST) / (2 * RIDE.ramp)
export const EMPTY = 0.5

export interface Course { from: number; to: number; seconds: number; ramp: number; fast: number }
export function course(from: number, to: number, haste = 1): Course {
  const way = Math.abs(to - from), fast = Math.min(FAST, Math.sqrt((2 * PUSH * way) / Math.PI)), ramp = (Math.PI * fast) / (2 * PUSH)
  return { from, to, seconds: fast ? (way / fast + ramp) * haste : 0, ramp: ramp * haste, fast: fast / haste }
}
export function heightAt(c: Course, t: number): number {
  if (t <= 0) return c.from
  if (t >= c.seconds) return c.to
  const rise = (s: number) => (c.fast / 2) * (s - (c.ramp / Math.PI) * Math.sin((Math.PI * s) / c.ramp)), way = Math.abs(c.to - c.from), left = c.seconds - t
  const gone = t < c.ramp ? rise(t) : left < c.ramp ? way - rise(left) : c.fast * (t - c.ramp / 2)
  return c.from + Math.sign(c.to - c.from) * gone
}
export function speedAt(c: Course, t: number): number {
  if (t <= 0 || t >= c.seconds) return 0
  const s = Math.min(t, c.seconds - t); return Math.sign(c.to - c.from) * (s < c.ramp ? (c.fast / 2) * (1 - Math.cos((Math.PI * s) / c.ramp)) : c.fast)
}
export function passes(c: Course, stops: readonly { id: string; y: number }[]): { id: string; at: number; speed: number }[] {
  const up = c.to > c.from
  return stops.filter((s) => (up ? s.y > c.from && s.y < c.to : s.y < c.from && s.y > c.to)).map((s) => {
    let a = 0, b = c.seconds; for (let k = 0; k < 50; k++) { const m = (a + b) / 2; if (heightAt(c, m) < s.y === up) a = m; else b = m }
    return { id: s.id, at: a, speed: Math.abs(speedAt(c, a)) }
  }).sort((p, q) => p.at - q.at)
}
