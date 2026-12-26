export interface Levels { w: number; h: number; ends: number[] }
export interface Weight { shapes: number; light: number; air: number; skin: number; ktx2: number }
export type Weights = Record<'low' | 'medium' | 'high', Record<'door' | 'far' | 'near', Weight>>
export function levels(b: Buffer): Levels
export function weighed(room: object, skins: object, of: { sizeOf(url: string): number; levelsOf(url: string): Levels; lightMetres: number }): Weights
export function told(rooms: Record<string, Weights>): string
