import type { Document } from '@gltf-transform/core'

export interface Points { wide: number; row: number; size: number; list: Map<string, [number, number]>; readonly count: number; uv(): Float32Array; move(doc: Document): void }
export function without(doc: Document, rings: Record<string, unknown>, own: boolean): Document
export function points(wide: number, row: number): Points
export function tiles(p: Points, light: { rgb: Float32Array; w: number; h: number }): { data: Float32Array; w: number; h: number }
