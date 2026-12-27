export const MOST: number
export interface Named { most: number; why: string }
export function tooMany(view: string, triangles: number, named: Record<string, Named>): string | null
