export function restFaults(rests: readonly string[], pieces: readonly { id: string; own?: { shift?: number[] } }[], files: readonly string[], read: (file: string) => Buffer | null, held?: Record<string, Held>): string[]
export interface Held { stand: string; top: number; lean: number }
export const HELD: Record<string, Held>
export function supportsOf(given: object): string[]
export function leftOut(given: object, rests: readonly string[], held?: Record<string, Held>): string[]
export function heldFaults(stands: Record<string, { top: number; pose?: number[][]; tilt?: { by: number }; work?: string }>, rests?: readonly string[], held?: Record<string, Held>): string[]
