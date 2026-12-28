/**
 * The crickets of the night. They sit under the open sky: between the links of the chain, at the gate, at the rim of the great bell and on the Lip. One or two can be told apart, chirp by chirp, and
 * farther off the many run together. Each sings at a pace of its own, now louder and now almost still, so that nothing is heard as a loop. One that is walked up to falls silent, and in the rain all of
 * them do. Both sounds are reckoned here (synth.ts); nothing is fetched. No Web Audio in this file: where they sit, and how loud each is at a moment.
 */
import { CARILLON, middleOf } from '../world/carillon'
import { PLAN, type Vec3 } from '../world/plan'
import type { RoomId } from './rooms'

export interface Cricket { at: Vec3; room: RoomId; /** loudness at one metre */ level: number; /** how fast it sings: no two alike */ rate: number; loop: 'chirps' | 'crickets' }
const C = PLAN.chain, G = PLAN.gate.z, LIP: Vec3 = (() => { const [x, y, z] = CARILLON.length ? middleOf(0) : [62, 16, -6]; return [x * 1.06, y - 0.8, z * 1.06] })()
/** As loud as they need to be under the wind, and no louder. */
export const CRICKETS: readonly Cricket[] = [
  { at: [-2.6, 0.4, C.to - 6], room: 'open', level: 0.42, rate: 0.94, loop: 'chirps' }, { at: [3.4, 0.6, C.to - 24], room: 'open', level: 0.5, rate: 1.03, loop: 'crickets' }, { at: [-3, 0.4, C.to - 42], room: 'open', level: 0.42, rate: 0.985, loop: 'chirps' },
  { at: [4, 0.5, G + 6], room: 'open', level: 0.5, rate: 0.96, loop: 'crickets' }, { at: [-7, 0.6, G - 18], room: 'hollow', level: 0.36, rate: 1.02, loop: 'chirps' }, { at: LIP, room: 'open', level: 0.36, rate: 0.975, loop: 'chirps' },
]
/** Now louder, now almost still: every one in its own time, seconds on the clock of the visit. From 0.1 to 1. */
export const swell = (k: number, t: number) => 0.55 + 0.27 * Math.sin((t * 6.2832) / (19 + 3.7 * (k % 7)) + k * 2.4) + 0.18 * Math.sin((t * 6.2832) / (47 + 5.3 * (k % 5)) + k * 1.1)
/** So near to a walking visitor, metres, one falls silent; for how many seconds; and how far one is heard at all. */
export const SHY = 6, STILL = 7, FAR = 70
/** How much of them is left in this hour and this rain. Only the night has them: the evening sounds as it always did. */
export const singing = (hour: 'day' | 'gold' | 'night', rain = 0) => (hour === 'night' ? Math.max(0, 1 - 3 * rain) : 0)
