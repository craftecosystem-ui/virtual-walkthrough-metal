export const LEAST: number
export const LONG: Record<string, number>
export const LIMIT: number
export function overdue(ps: string, limit?: number): { pid: number; file: string }[]
export function filesOf(dir?: string): string[]
export function deal(files: readonly string[], n: number): string[][]
export function wrongIn(files: readonly string[], parts: readonly (string | undefined)[], least?: number): { wrong: string[]; sum: Record<'tests' | 'passed' | 'failed' | 'cancelled' | 'skipped', number>; files: number }
