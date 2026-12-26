import { choose } from '../engine/lists'

/** Somebody who stands still in a room: figure, place, bearing, size, and the light that falls on the floor there. */
export interface Person { who: string; at: [number, number, number]; look: number; size: number; lit: [number, number, number]; shade?: boolean }
/** The soft dark under the feet: its width and depth in metres, how dark it is in the middle, and how far above the floor it lies. */
export interface Feet { size: [number, number]; dark: number; lift: number }
export interface Crowd { file: string; lists: string[]; metres: number[]; fade: [number, number]; shade?: Feet; people: Person[] }

/** Which step of detail each person is drawn in; -1 is not at all: too near to be whole, or out of view. */
export function steps(people: readonly Person[], metres: readonly number[], gone: number, eye: { x: number; y: number; z: number }, far: number, was: readonly number[], inView: (p: Person) => boolean): number[] {
  const from = [0, ...metres]
  return people.map((p, i) => {
    const flat = Math.hypot(p.at[0] - eye.x, p.at[2] - eye.z), up = eye.y - p.at[1]
    if ((flat <= gone && up > -0.5 && up < 3) || !inView(p)) return -1
    return choose(from, Math.hypot(flat, Math.max(0, up - 1.8, -up)), was[i] ?? -1, far)
  })
}
