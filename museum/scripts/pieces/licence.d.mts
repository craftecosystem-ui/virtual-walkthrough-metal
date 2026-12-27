export interface Told { licence?: string; licenceLink?: string; link?: string; holder?: string | null; author?: string; credit?: string }
export const PERMITTED: 'Shown by permission of the owner'
export const BY_PERMISSION: readonly string[]
export function licenceOf(name: string | undefined): 'CC0' | 'CC BY 4.0' | 'Public domain' | 'Shown by permission of the owner' | undefined
export function licenceFaults(id: string, facts: Told): string[]
export function heldBack(id: string, ...told: (object | null | undefined)[]): string[]
