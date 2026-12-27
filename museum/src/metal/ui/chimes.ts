import { NOTE } from '../sound/tuning'
import { CARILLON, VOICES } from '../world/carillon'
import { FLOORS } from '../world/plan'

/** The notes of the carillon as they are named, the deepest first. */
export const CHIMES = VOICES.map((v) => NOTE[v])
/** Keys 1 to 8, in the row above the letters or in the block of figures. */
export const bellOfKey = (code: string) => { const n = Number(/^(?:Digit|Numpad)([1-8])$/.exec(code)?.[1] ?? 0); return n <= CARILLON.length ? n : 0 }
/** The Lip lies as high as the floor of the market ring, whose two bridges lead to it. */
const NEAR = 15, LIP = FLOORS.market
export const besideBells = (p: { x: number; y: number; z: number }) => Math.abs(p.y - LIP) < 2 && CARILLON.some(({ at: [x, , z] }) => Math.hypot(x - p.x, z - p.z) < NEAR)
