import type { Key } from '../i18n/en'

/** Things in the rooms that were made for this museum and are no works. They have a line of words and nothing more. */
export const OURS: readonly { room: string; says: Key; x: number; z: number; r: number }[] = [{ room: 'copper', says: 'ours.vessel', x: -14.62, z: 35.29, r: 1.47 }]
const NEAR = 1.6

/** The one a visitor stands before and looks at. `yaw` 0 looks north. */
export function oursAt(at: { x: number; z: number }, yaw: number, shown: (room: string) => boolean) {
  return OURS.find((o) => { const x = o.x - at.x, z = o.z - at.z, d = Math.hypot(x, z); return d < o.r + NEAR && (x * Math.sin(yaw) - z * Math.cos(yaw)) / d > 0.75 && shown(o.room) })
}
