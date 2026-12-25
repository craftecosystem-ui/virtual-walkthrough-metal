export interface Shaft { y: number; edge: number }
type Spot = { x: number; y: number; z: number }
export type Seen = 'on' | 'alone' | 'floor'
export const NEAR = 0.6
export function inShaft(p: Spot, own: Shaft): Seen { return Math.hypot(p.x, p.z) >= own.edge ? 'floor' : Math.abs(p.y - own.y) < NEAR ? 'on' : 'alone' }
export const footOf = (p: Spot, own: Shaft, ground: (x: number, z: number, y: number) => number) => { const s = inShaft(p, own); return s === 'on' ? own.y : s === 'alone' ? p.y : ground(p.x, p.z, p.y) }
