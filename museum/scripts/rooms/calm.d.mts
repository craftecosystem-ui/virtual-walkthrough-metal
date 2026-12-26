export interface Sheet { skin: string; uv: Float32Array | null; at: Float32Array; index: ArrayLike<number> }
export interface Picture { data: Float32Array; w: number; h: number }
export interface Surface { at: Float32Array; face: Float32Array; own: Uint8Array; skin: Uint8Array; names: string[] }
export function surfaceOf(solid: readonly Sheet[], w: number, h: number): Surface
export function restless(map: Picture, solid: readonly Sheet[], s?: Surface): Record<string, { pairs: number; half: number; most: number }>
export function calmed(map: Picture, solid: readonly Sheet[], what: { reach: number; skins: readonly string[]; wild?: number; share?: Float32Array }, s?: Surface): Picture & { points: number; changed: number; moved: number; reach: number }
export function closed(at: ArrayLike<number>, normal: ArrayLike<number>, most?: number): { normal: Float32Array; changed: number }
export function without(at: ArrayLike<number>, index: ArrayLike<number>, box: readonly [readonly number[], readonly number[]]): { index: number[]; pieces: number; tris: number }
