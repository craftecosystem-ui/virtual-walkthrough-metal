export interface Level { rgb: Float32Array; own: Uint8Array; w: number; h: number }
export function lightLevels(map: { data: Float32Array; w: number; h: number }, parts: { uv: Float32Array; index: Uint32Array }[], count?: number): { levels: Level[]; points: number; used: number; black: number }
