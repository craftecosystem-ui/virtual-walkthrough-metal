import { DEG, polar, type Vec3 } from '../museum'

export const facingOut = (aDeg: number) => Math.atan2(Math.cos(aDeg * DEG), Math.sin(aDeg * DEG)) / DEG
export const facingIn = (aDeg: number) => facingOut(aDeg) + 180
export const facingAlong = (aDeg: number, sense: 1 | -1) => facingOut(aDeg) - 90 * sense

export const at = (r: number, aDeg: number, y = 0): Vec3 => {
  const [x, z] = polar(r, aDeg)
  return [x, y, z]
}
