import type { Own } from '../../src/metal/world/cases'
export const UNNAMED: string
export function unnamed(w: { owner?: string; holder?: string; credit?: string }): boolean
export function saysUntold(label?: { unknown?: string }): boolean
export function ownerless(works: readonly { id: string; owner?: string; holder?: string | null; credit?: string }[], kept: readonly string[], labels: Readonly<Record<string, { unknown?: string }>>): Set<string>
export function ownOf(row: { turn: number[]; shift?: number[]; centre?: number[]; seat_by_points?: boolean }): Own
