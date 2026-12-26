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
