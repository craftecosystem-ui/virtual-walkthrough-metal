import { FLOORS, GONG, THE_GONG } from '../world/plan'

interface At { x: number; y: number; z: number }
/** Whether somebody rides on the gong or could. Docked under the Crown it lies a good metre below the closed floor there: who stands on that floor is near it, but struck from there it would leave without him. */
export const onGong = (p: At) => p.y < FLOORS.crown - 0.3 && THE_GONG.aboard(p)
/** The stop before whose gate, or on whose sill, somebody stands who is not on the gong. */
export const atGate = (p: At) => { const r = Math.hypot(p.x, p.z); return !onGong(p) && r > GONG.walkTo && r < 15.6 && Math.abs(p.x) < 3.6 ? THE_GONG.stops.find((s) => Math.abs(p.y - s.y) < 1.2) : undefined }
/** So far from the middle the compass still shows the way to the gong, metres: to the far side of the eight bells. */
export const FAR = 66
/** Where the gong is for somebody on a floor where it stops: how far its plate is, in whole metres, and how far one has to turn to look at it. Null on it, and wherever it cannot be boarded. */
export function toGong(p: At, yaw: number): { metres: number; turn: number } | null {
  const r = Math.hypot(p.x, p.z); if (r > FAR || onGong(p) || !THE_GONG.stops.some((s) => Math.abs(p.y - s.y) < 1.2)) return null
  return { metres: Math.max(1, Math.round(r - GONG.edge)), turn: Math.atan2(-p.x, p.z) - yaw }
}
