export const HOME: string[]
export function codeOf(root: string): string[]
export function codePrint(root: string): string
export function readBy(root: string, id: string): Record<string, unknown> | undefined
export type Narrow = { was: string; now: string; reaches: RegExp }
export const NARROW: Narrow[]
export function sameRooms(a: string, b: string, ids: string[], narrow?: Narrow[]): string[]
