export interface Told { sha: string; size?: number; sent?: number; br?: boolean }
export interface Release { files: Map<string, string>; sums: Map<string, string>; glbs: string[]; name: string }
export const TYPES: Record<string, string>
export function here(root?: string): Release
export function refused(command: string[]): string
export function askew(file: string, answer: Response, packed: boolean): string[]
export function unlike(told: Record<string, Told>, release: Release): string[]
