export interface Level { w: number; h: number; data: Uint8Array }
export function finer(file: string, glow: string): Promise<[number, number] | undefined>
export function colourLevels(file: string, own?: { cut?: number; glow?: string | null; hollow?: string | null; deep?: string | null }): Promise<Level[]>
