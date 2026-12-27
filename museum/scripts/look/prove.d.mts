import type { Proven } from '../deploy/gather.mjs'
interface Dims { w: number; h: number; d: number; triangles: number; bytes: number; fine: number[]; points?: unknown }
interface Row { id: string; slot: string; height: number; real: number }
export function entered(now: { proven: readonly Proven[]; dims: Record<string, Dims>; pieces: readonly Row[] }, told: readonly (Pick<Proven, 'id' | 'stand' | 'from' | 'zip' | 'sha256' | 'files'> & { dims: Dims })[], run: number, ids: readonly string[], points?: Record<string, unknown>): { proven: Proven[]; dims: Record<string, Dims>; pieces: Row[] }
