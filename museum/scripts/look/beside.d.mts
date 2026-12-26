export interface Shot { name: string; eye?: number[]; at?: number[]; from?: [number, number]; high?: number; az?: number; pitch?: number; fov?: number }
export interface Measure { median: number; burnt: number; coarse: Uint8Array }
export function pairOf<S extends { name: string }>(shots: readonly S[]): S[]
export function cameraOf(q: Shot, axis?: readonly number[]): { eye: number[]; at: number[]; fov: number }
export function measure(file: string | Uint8Array): Promise<Measure>
export function apart(a: Measure, b: Measure): number
