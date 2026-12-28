export interface Panorama { data: Float32Array; w: number; h: number }
export function peak(p: Panorama, direction: readonly number[], wide?: number): number
export function towards(from: readonly [number, number]): number[]
export function absent(evening: Panorama, other: Panorama, eye: readonly number[], lamps: readonly { at: number[]; kind?: string }[], soft?: readonly { name: string; from: readonly [number, number] }[], hour?: string): string[]
export function goneOut(evening: Panorama, other: Panorama, bright?: number): number
