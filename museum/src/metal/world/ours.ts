import type { Key } from '../i18n/en'

/** Things in the rooms that were made for this museum and are no works. They have a line of words and nothing more.
 *  `among`: works stand between them; the label of a work that the visitor stands before then wins over this line. */
export const OURS: readonly { room: string; says: Key; x: number; z: number; r: number; y: number; among?: true }[] = [
  { room: 'copper', says: 'ours.vessel', x: -14.62, z: 35.29, r: 1.47, y: 0 },
  { room: 'voice-east', says: 'ours.forms', x: 9.62, z: -18.21, r: 1.5, y: 29.8, among: true },
  { room: 'voice-east', says: 'ours.forms', x: 11.73, z: -13.98, r: 0.44, y: 29.8, among: true },
  { room: 'bidri', says: 'ours.steps', x: 27.45, z: -15, r: 1.2, y: 0 }, // the old base of a water pipe stands among the steps: it has its own label when it is pointed at
  { room: 'body-east', says: 'ours.forms', x: 12.24, z: -9.04, r: 1.86, y: 40.4, among: true },
  { room: 'body-west', says: 'ours.forms', x: -24.4, z: 1.8, r: 1.4, y: 40.4, among: true },
  { room: 'body-west', says: 'ours.forms', x: -24.1, z: 4.6, r: 1.4, y: 40.4, among: true },
  { room: 'body-west', says: 'ours.forms', x: -23.4, z: 7.6, r: 1.4, y: 40.4, among: true },
  { room: 'lip-west', says: 'ours.forms', x: -26.4, z: 53.8, r: 0.9, y: 15.4, among: true },
  { room: 'lip-west', says: 'ours.forms', x: -29.65, z: 51.9, r: 0.9, y: 15.4, among: true },
  { room: 'lip-east', says: 'ours.forms', x: 44.37, z: -46.06, r: 0.5, y: 15.4, among: true },
  { room: 'lip-east', says: 'ours.forms', x: 42.85, z: -47.47, r: 0.5, y: 15.4, among: true },
  { room: 'lip-east', says: 'ours.forms', x: 45.84, z: -44.60, r: 0.5, y: 15.4, among: true },
  { room: 'lip-east', says: 'ours.forms', x: 47.26, z: -43.09, r: 0.5, y: 15.4, among: true },
  { room: 'sky-west', says: 'ours.path', x: -20.7, z: 2.63, r: 2, y: 46.4, among: true }, // the sun
  { room: 'sky-west', says: 'ours.path', x: -17.7, z: -8.2, r: 2, y: 46.4, among: true }, // the moon, Mars and Jupiter
  { room: 'sky-west', says: 'ours.path', x: -20.24, z: -1.86, r: 1, y: 46.4, among: true }, // Venus
  { room: 'sky-west', says: 'ours.path', x: -18.83, z: 11.1, r: 1.5, y: 46.4, among: true }, // Saturn
]
const NEAR = 1.6

/** The one a visitor stands before and looks at. `yaw` 0 looks north. The storeys lie above each other, so the height counts too. */
export function oursAt(at: { x: number; y?: number; z: number }, yaw: number, shown: (room: string) => boolean) {
  return OURS.find((o) => { const x = o.x - at.x, z = o.z - at.z, d = Math.hypot(x, z); return Math.abs((at.y ?? o.y) - o.y) < 2 && d < o.r + NEAR && (x * Math.sin(yaw) - z * Math.cos(yaw)) / d > 0.75 && shown(o.room) })
}
/** Whether a visitor stands before this place and looks at it. */
export const facesNear = (at: { x: number; z: number }, yaw: number, s: { x: number; z: number }) => { const x = s.x - at.x, z = s.z - at.z, d = Math.hypot(x, z); return d < 2.4 && (x * Math.sin(yaw) - z * Math.cos(yaw)) / d > 0.75 }
