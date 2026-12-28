export const MOST: number
export interface Named { most?: number; high?: number; why: string }
export function tooMany(view: string, triangles: number, named: Record<string, Named>, tier?: string): string | null
