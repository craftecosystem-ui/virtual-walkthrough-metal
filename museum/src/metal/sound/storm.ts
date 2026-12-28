/**
 * Rain and storm, place by place: how much of it is heard, how the gusts lean on it, and how a thunderclap comes to where one stands: after its flash by as long as sound takes, near ones as a crack and
 * far ones as a roll, and inside the bells only the low part. From the museum of stone. No Web Audio in here.
 */
import type { Moment } from '../engine/events'
import { C, echoOf, type RoomId } from './rooms'

export type Flash = Extract<Moment, { k: 'flash' }>
/** Seconds from the flash to its thunder. */
export const after = (away: number) => Math.max(0, away) / C
/** How much of the falling rain is heard straight, and how much from within, through metal and openings. The hollow under the great bell is open all round its rim. */
export const FALLS = (room: RoomId): readonly [open: number, within: number] => { const e = echoOf(room); return e === 'open' ? [1, 0] : e === 'dancer' ? [0.75, 0.15] : e === 'hollow' ? [0.34, 0.5] : e === 'pierced' ? [0.05, 0.42] : e === 'bell' ? [0.02, 0.34] : e === 'way' ? [0.03, 0.4] : e === 'forge' ? [0, 0.06] : [0, 0.22] }
/** How a clap reaches a room: how much of it, and up to what pitch. */
export const through = (room: RoomId): readonly [gain: number, hertz: number] => { const e = echoOf(room); return e === 'open' ? [1, 16000] : e === 'dancer' ? [1, 9000] : e === 'hollow' ? [0.95, 3600] : e === 'pierced' ? [0.85, 1100] : e === 'bell' ? [0.8, 620] : e === 'forge' ? [0.55, 260] : [0.72, 420] }
/** How loud the rain is as the gusts drive it, and the wind that drives it: both 1 without a storm. */
export const driven = (storm: number, gust: number) => 1 + storm * (0.1 + 0.45 * gust)
export const blown = (storm: number, gust: number) => 1 + storm * (0.3 + 1.1 * gust)
/** Rain stays under everything: bells, steps and thunder have to be heard through it. */
export const RAIN = 0.75
/** How far the rain steps back for the ear for a clap: `on` seconds after it has begun, `over` as in `over()`. */
export const aside = (on: number, much: number) => 1 - Math.min(0.6, 0.045 * much) * (on < 0 ? Math.max(0, 1 + on / 0.8) ** 2 : Math.exp(-Math.max(0, on - 2) / 2.6))
/** How loud a storm is in the open, without its thunder, in LUFS; and how far a clap stands out of it at its loudest second, in decibels: from so many metres off, and as strong as its flash. */
export const STORM = -32
export const over = (away: number, power: number) => Math.min(17, Math.max(6, 18.2 - 0.0042 * away)) + 3 * (Math.min(1, Math.max(0, power)) - 0.8)
