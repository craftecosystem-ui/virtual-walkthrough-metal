export interface Row { id: string; x: number; z: number; r?: number; floor?: number }
export interface Placing { faults: string[]; notes: string[]; moved?: { id: string; by: number }[]; plan: { stands: { id: string; room: string; x: number; z: number; r: number; floor: number }[] } }
export const LIMITS: { near: number; wanted: number; middle: number; far: number; light: number; first: number }
export function rowsOf(list: unknown): Row[]
export function placed(plan: object, room: string, list: unknown, told?: Record<string, { top?: number; at?: number[] }>): Placing
export function weighed(what: { near: number; middle?: number; far: number; light?: number[] | null }, most?: typeof LIMITS): { faults: string[]; notes: string[] }
export interface Larger { file: string; at: [number, number, number]; turn: number; pose?: number[][]; shift?: number[]; scale: number }
export interface Told { top: number; at?: number[]; turn?: number; pose?: number[][]; shift?: number[]; work?: string; small?: object; large?: Larger; case?: number[]; open?: boolean; second?: { work: string; at: number[]; turn: number; pose?: number[][]; shift?: number[]; large?: Larger } }
export function levelled(stands: Record<string, object> | undefined, floors?: Record<string, number>): Record<string, Told> | undefined
export function radial(stands: Record<string, object> | undefined, pattern: string, drawn: readonly { id: string; x: number; z: number }[]): Record<string, { turn?: number }> | undefined
export function poised<T extends Record<string, { large?: { turn: number; pose?: number[][] } }>>(stands: T, enlarged?: Record<string, { built: number; turn: number; back: number }>): T
export function unnamed(stands: Record<string, Told> | undefined, refused: string[]): Record<string, Told> | undefined
export function strangers(stands: Record<string, Told> | undefined, works: { id: string; slot: string }[], says?: (id: string) => string): string[]
