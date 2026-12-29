import type * as THREE from 'three'

/** From this size on, metres in height or across, a work is not turned about itself when it is opened: it stays where it stands, and the eye goes round it. */
export const GREAT = 3
/** So far the eye stays from it on the way round, metres. */
export const CLEAR = 0.6
/** So far ahead of the eye its rooms are looked for, radians. */
export const LOOKS = 0.2
/** The eye goes round at most so fast, radians a second, and never has more than so much before it. */
const FAST = 1.4, MOST = 1.2
export const great = (q: { tall: number; radius: number }) => Math.max(q.tall, q.radius * 2) > GREAT
/** What is still to go once somebody asks for more. */
export const ahead = (left: number | undefined, more: number) => Math.max(-MOST, Math.min(MOST, (left ?? 0) + more))
/** The part of it that is gone in this picture. The last trace goes at once. */
export function roundStep(left: number, dt: number): number {
  if (Math.abs(left) < 1e-4) return left
  const by = left * (1 - Math.exp(-dt * 12)), top = FAST * dt; return Math.max(-top, Math.min(top, by))
}
/** How far a work reaches from its middle towards the eye. `corners`: about its middle. */
export function reach(corners: readonly THREE.Vector3[], yaw: number, pitch: number): number {
  const x = Math.sin(yaw) * Math.cos(pitch), y = Math.sin(pitch), z = -Math.cos(yaw) * Math.cos(pitch); return Math.max(0, ...corners.map((p) => p.x * x + p.y * y + p.z * z))
}
