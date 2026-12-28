/**
 * The family trail's eight animals, each in a work and each with a clue. An animal is a work's id and nothing else, so the trail follows the works wherever
 * they stand; one that cannot be seen today is left out. It is a game: only works that may appear in one (world/play.ts) are on it, which a test holds. No React in here.
 */
import { onView } from '../ui/content'
import type { Piece } from '../world/collection'

/** The clues are in the words files as `trail.<name>`; every one of them says only what the work's own label says, or what one sees on it. */
export const BEASTS = { cranes: '46a7d32c', bears: '999d8e92', rooster: 'zen17749998', crocodiles: 'pit-1987.33.99', horse: 'd968b149', stag: '1c7cbe00', eagle: 'c9244485', turtle: '033684c6' } as const
export type Beast = keyof typeof BEASTS
export const NAMED = Object.keys(BEASTS) as Beast[]
export interface Trail { on: boolean; found: readonly Beast[]; /** the one just found */ last: Beast | null }
export const NONE: Trail = { on: false, found: [], last: null }, isBeast = (v: unknown): v is Beast => (NAMED as readonly unknown[]).includes(v)
export const beastOf = (work: string) => NAMED.find((b) => BEASTS[b] === work)
/** Those that can be found today: the work is there, its stand is not bare and its room is open. */
export const present = (pieces: Piece[]): Beast[] => { const seen = new Set(onView(pieces).map((p) => p.id)); return NAMED.filter((b) => seen.has(BEASTS[b])) }
export function restore(raw: string | null): Trail { try { const v = JSON.parse(raw ?? 'null') as Partial<Trail> | null; return v ? { on: v.on === true, found: Array.isArray(v.found) ? [...new Set(v.found.filter(isBeast))] : [], last: null } : NONE } catch { return NONE } }
