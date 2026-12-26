import { MUSEUM } from '../config/museum'

const DEG = Math.PI / 180

export interface WalkTarget {
  x: number
  z: number
  yaw?: number
  pitch?: number
  onArrive?: () => void
}

export const visitor = {
  x: MUSEUM.visitor.start.x as number,
  z: MUSEUM.visitor.start.z as number,
  yaw: MUSEUM.visitor.start.yawDeg * DEG,
  pitch: MUSEUM.visitor.start.pitchDeg * DEG,
  vx: 0,
  vz: 0,
  walkTarget: null as WalkTarget | null,
  frozen: false,
  joystick: { x: 0, y: 0 },
}

export function teleport(x: number, z: number, yawDeg: number, pitchDeg = 0) {
  visitor.x = x
  visitor.z = z
  visitor.yaw = yawToRad(yawDeg)
  visitor.pitch = pitchDeg * DEG
  visitor.vx = 0
  visitor.vz = 0
  visitor.walkTarget = null
}

export function yawToRad(compassDeg: number) {
  return -compassDeg * DEG
}

export function resetVisitor() {
  const s = MUSEUM.visitor.start
  teleport(s.x, s.z, s.yawDeg, s.pitchDeg)
}
