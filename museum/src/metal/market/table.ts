/**
 * What lies on the table of the middle stall, where the bazaar opens: the twelve wares of the panel and nothing else.
 * `a`: metres to the right of the middle, as the visitor sees it; `b`: metres from the front edge; `turn` in degrees; `size`: 1 is the size of its drawing.
 * `tip`: laid down, degrees about x and z. `hangs`: from the lowest rail of the rack, by its own loop.
 * scripts/market/table.ts lays it out and writes table.bin; whoever changes this list runs it again.
 */
import type { Ware } from './wares'

export interface Laid { ware: Ware; a: number; b: number; turn: number; size: number; tip?: readonly [x: number, z: number]; hangs?: true }
/** The board: the middle of its front edge, its top, and how far it reaches. In the museum the visitor stands before it and looks towards -x; its right is -z. */
export const BOARD = { x: -62.66, y: 16.44, z: 0, half: 1.62, deep: 1.07 } as const
export const RAIL = { b: 0.9, y: 16.9, r: 0.01 } as const
/** The cloth under the wares, in metres of the board, and how thick it lies. */
export const CLOTH = { half: 1.47, from: 0, to: 0.845, thick: 0.0035, drop: 0.17 } as const

const l = (ware: Ware, a: number, b: number, turn: number, size = 1, more: Pick<Laid, 'tip' | 'hangs'> = {}): Laid => ({ ware, a, b, turn, size, ...more })
export const LAID: readonly Laid[] = [
  // behind: what is large
  l('pot', -1.2, 0.63, 24), l('lota', -0.9, 0.71, 40, 1.08), l('jug', -0.58, 0.66, -28), l('mortar', -0.27, 0.69, 30, 1.06), l('lota', 0.25, 0.71, 200, 0.96), l('pot', 0.62, 0.65, -35, 0.8), l('jug', 1.0, 0.69, 205, 0.88), l('box', 1.3, 0.66, 12, 1.08),
  // between
  l('lota', -0.93, 0.45, 75, 0.9), l('box', -0.62, 0.4, -20), l('lota', -0.34, 0.44, 130, 0.8), l('plate', 0.06, 0.45, 8), l('lota', 0.83, 0.43, 10, 1), l('weights', 1.17, 0.39, -14), l('mortar', 0.42, 0.44, -70, 0.9),
  // in front: what fits into a hand
  l('lamp', -1.22, 0.3, 200), l('tumbler', -1.0, 0.18, 0), l('tumbler', -0.9, 0.235, 50, 0.96), l('tumbler', -0.905, 0.125, 110, 0.93), l('bell', -0.56, 0.16, 62, 0.95, { tip: [0, 84] }), l('lamp', -0.27, 0.17, -40, 0.94),
  l('hook', 0.03, 0.15, 14, 1, { tip: [0, 90] }), l('hook', 0.17, 0.2, 41, 1, { tip: [0, 90] }), l('lamp', 0.46, 0.18, 158, 1.05), l('ladle', 0.8, 0.155, 96, 0.9, { tip: [0, 101] }), l('bell', 1.06, 0.15, -70, 0.82, { tip: [0, 84] }), l('tumbler', 1.27, 0.17, 20, 1), l('tumbler', 1.375, 0.225, 77, 0.95), l('tumbler', 1.365, 0.115, 140, 0.9),
  // on the rack
  l('ladle', -0.46, 0, 0, 1, { hangs: true }), l('ladle', -0.31, 0, 0, 0.93, { hangs: true }), l('bell', 0.18, 0, 0, 1, { hangs: true }), l('bell', 0.31, 0, 0, 0.86, { hangs: true }), l('bell', 0.42, 0, 0, 0.72, { hangs: true }),
]
