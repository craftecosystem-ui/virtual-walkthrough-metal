import { KEY, MUSEUM } from '../config/museum'
import { SKY_RIM } from '../config/satellites'

const SLAB_TOP = MUSEUM.pavilion.ceilingHeight + MUSEUM.pavilion.roofThickness

export const SHELL = {
  tambour: { r: KEY.ringOuterR + 0.3, y0: SLAB_TOP, y1: SLAB_TOP + 2.8, pierOut: 0.45, pierHalf: 0.38 },
  plinth: { r: SKY_RIM.upstand.r0 + 2.35, y: SKY_RIM.y - 0.1 },
  crown: { r: SKY_RIM.upstand.r1 + 0.15, y: 25.6 },
} as const

const A = SHELL.tambour.r - SHELL.plinth.r
const B = SHELL.plinth.y - SHELL.tambour.y1

export function shellY(r: number): number {
  if (r >= SHELL.tambour.r) return r > SHELL.tambour.r + 0.01 ? SHELL.tambour.y0 : SHELL.tambour.y1
  if (r <= SHELL.plinth.r) return SHELL.plinth.y
  const u = (r - SHELL.plinth.r) / A
  return SHELL.tambour.y1 + B * Math.sqrt(Math.max(0, 1 - u * u))
}

export function shellR(y: number): number {
  if (y <= SHELL.tambour.y1) return SHELL.tambour.r
  if (y >= SHELL.plinth.y) return SHELL.plinth.r
  const v = (y - SHELL.tambour.y1) / B
  return SHELL.plinth.r + A * Math.sqrt(Math.max(0, 1 - v * v))
}

export function shellAt(t: number): { r: number; y: number; nr: number; ny: number } {
  const c = Math.cos(t)
  const s = Math.sin(t)
  const nr = B * c
  const ny = A * s
  const l = Math.hypot(nr, ny) || 1
  return { r: SHELL.plinth.r + A * c, y: SHELL.tambour.y1 + B * s, nr: nr / l, ny: ny / l }
}

export function crownAt(t: number): { r: number; y: number; nr: number; ny: number } {
  const a = SHELL.plinth.r - SHELL.crown.r
  const b = SHELL.crown.y - SHELL.plinth.y
  const c = Math.cos(t)
  const s = Math.sin(t)
  const l = Math.hypot(b * c, a * s) || 1
  return { r: SHELL.crown.r + a * c, y: SHELL.plinth.y + b * s, nr: (b * c) / l, ny: (a * s) / l }
}
