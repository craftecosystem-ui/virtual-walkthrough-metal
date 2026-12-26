import { isOutline, type Outline } from './blocked.ts'

/** A bed of grain or reeds from room.json for the engine: its own outline and the circle about it. Nobody jumps onto it, but an eye may lean over it. */
export function plotOf(b: Outline) {
  if (!isOutline(b)) throw new Error(`planted: "${b.what}" is no outline`)
  const cm = (v: number) => Math.round(v * 1000) / 1000, xs = b.poly.map((p) => p[0]), zs = b.poly.map((p) => p[1]), x = cm((Math.min(...xs) + Math.max(...xs)) / 2), z = cm((Math.min(...zs) + Math.max(...zs)) / 2), poly = b.poly.map(([a, c]) => [cm(a), cm(c)] as [number, number])
  return { x, z, r: cm(Math.max(...poly.map(([a, c]) => Math.hypot(a - x, c - z))) + 0.001), y0: cm(b.floor - 0.2), y1: cm(b.floor + Math.max(b.high, 2.5)), top: cm(b.floor + b.high), poly }
}
