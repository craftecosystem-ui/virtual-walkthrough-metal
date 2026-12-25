type C = readonly [number, number]
const mul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]
const add = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]]
const sub = (a: C, b: C): C => [a[0] - b[0], a[1] - b[1]]
const div = (a: C, b: C): C => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d] }
const AIR: C = [1, 0]
const oxide = (nm: number): C => [2.42, -(0.06 + 0.34 * Math.max(0, (560 - nm) / 160))]
const steel = (nm: number): C => [2.4 + (nm - 400) * 0.0016, -(2.9 + (nm - 400) * 0.0013)]
export function back(nm: number, film: number): number {
  const n1 = oxide(nm), n2 = steel(nm), r01 = div(sub(AIR, n1), add(AIR, n1)), r12 = div(sub(n1, n2), add(n1, n2))
  const k = (4 * Math.PI * film) / nm, fade = Math.exp(k * n1[1]), turn: C = [Math.cos(k * n1[0]) * fade, -Math.sin(k * n1[0]) * fade]
  const two = mul(r12, turn), r = div(add(r01, two), add([1, 0], mul(r01, two)))
  return r[0] ** 2 + r[1] ** 2
}
const bell = (x: number, m: number, a: number, b: number) => Math.exp(-0.5 * ((x - m) / (x < m ? a : b)) ** 2)
export function light(film: number): [number, number, number] {
  let X = 0, Y = 0, Z = 0, N = 0, NX = 0, NZ = 0
  for (let nm = 400; nm <= 700; nm += 10) {
    const r = back(nm, film), x = 1.056 * bell(nm, 599.8, 37.9, 31) + 0.362 * bell(nm, 442, 16, 26.7) - 0.065 * bell(nm, 501.1, 20.4, 26.2), y = 0.821 * bell(nm, 568.8, 46.9, 40.5) + 0.286 * bell(nm, 530.9, 16.3, 31.1), z = 1.217 * bell(nm, 437, 11.8, 36) + 0.681 * bell(nm, 459, 26, 13.8)
    X += r * x; Y += r * y; Z += r * z; NX += x; N += y; NZ += z
  }
  X *= 0.9505 / NX; Y /= N; Z *= 1.089 / NZ
  return [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z].map((v) => Math.max(0, v)) as [number, number, number]
}
export const screen = (v: number) => Math.round(255 * Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))
export const MOST = 110
export const TABLE: readonly (readonly [number, number, number])[] = Array.from({ length: MOST + 1 }, (_, nm) => light(nm))
