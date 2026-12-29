import * as THREE from 'three'
import type { Slot, Tilt } from '../world/plan'
import { holdOf } from './keys/pose'

const UP = new THREE.Vector3(0, 1, 0), AXIS: Record<Tilt['to'], THREE.Vector3> = { front: new THREE.Vector3(1, 0, 0), back: new THREE.Vector3(-1, 0, 0), right: new THREE.Vector3(0, 0, -1), left: new THREE.Vector3(0, 0, 1) }, lean = new THREE.Quaternion(), move = new THREE.Vector3(), size = new THREE.Vector3()

export type Seat = Pick<Slot, 'x' | 'y' | 'z' | 'yaw' | 'tilt' | 'pose' | 'shift'>
const turnOf = (slot: Seat, turn = 0, spin = 0) => Math.PI - ((slot.yaw + turn) * Math.PI) / 180 + spin
/** Puts a work on its stand: the turn of the stand, its tilt, the pose of the scan and its shift in metres. Gives back the turn without the pose; the lamps of the stand keep to that. */
export function seat(root: THREE.Object3D, slot: Seat, turn = 0, spin = 0) {
  root.position.set(slot.x, slot.y, slot.z); root.quaternion.setFromAxisAngle(UP, turnOf(slot, turn, spin))
  if (slot.tilt) root.quaternion.multiply(lean.setFromAxisAngle(AXIS[slot.tilt.to], (slot.tilt.by * Math.PI) / 180))
  const hold = slot.pose || slot.shift ? holdOf(slot) : null; if (!hold) return root.quaternion
  const before = root.quaternion.clone(); hold.decompose(move, lean, size); root.position.add(move.applyQuaternion(before)); root.quaternion.multiply(lean); return before
}

/** Where the middle of a work is, and the lowest it reaches, as `seat` puts it: a stand may hold it on its side, tipped, or a little beside its own place. `size` is its width, height and depth in metres before it is posed, with the foot of the shape at its origin; `tall` how high it is once it stands. `real`: its true points in metres, where the way it lies was reckoned from them. A work that only stands has its middle straight over its place. */
export function middleOf(slot: Seat, size: readonly number[] | null, tall: number, turn = 0, real?: readonly (readonly number[])[] | null): { mid: THREE.Vector3; low: number } {
  if (!size || !isHeld(slot)) return { mid: new THREE.Vector3(slot.x, slot.y + tall / 2, slot.z), low: slot.y }
  const o = new THREE.Object3D(); seat(o, slot, turn); if (real?.length) { const back = o.quaternion.clone().premultiply(new THREE.Quaternion().setFromAxisAngle(UP, -turnOf(slot, turn))), b = new THREE.Box3(), p = new THREE.Vector3(); for (const [x, y, z] of real) b.expandByPoint(p.set(x, y, z).applyQuaternion(back)); return { mid: b.getCenter(new THREE.Vector3()).applyAxisAngle(UP, turnOf(slot, turn)).add(o.position), low: b.min.y + o.position.y } }
  const mid = new THREE.Vector3(0, size[1] / 2, 0).applyQuaternion(o.quaternion).add(o.position), up = UP.clone().applyQuaternion(o.quaternion.clone().invert()); return { mid, low: mid.y - (Math.abs(up.x) * size[0] + Math.abs(up.y) * size[1] + Math.abs(up.z) * size[2]) / 2 }
}
/** Whether a stand holds its work in some way of its own, and does not only carry it. */
export const isHeld = (s: Seat) => !!(s.pose || s.shift || s.tilt)
/** The eight corners of a work from its middle, as it lies. */
export function cornersOf(slot: Seat, [w, h, d]: readonly number[], turn = 0): THREE.Vector3[] { const o = new THREE.Object3D(); seat(o, slot, turn); return [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => new THREE.Vector3((x * w) / 2, (y * h) / 2, (z * d) / 2).applyQuaternion(o.quaternion)))) }
/** Turns a work about the upright through its own middle, so that one that lies beside its place does not swing round that. Gives back what `seat` does. */
export function spun(root: THREE.Object3D, slot: Seat, turn: number, spin: number, mid: THREE.Vector3) {
  const facing = seat(root, slot, turn, spin); if (!spin || !isHeld(slot)) return facing
  const still = new THREE.Object3D(); seat(still, slot, turn); root.position.copy(still.position.sub(mid).applyAxisAngle(UP, spin).add(mid)); return facing
}
