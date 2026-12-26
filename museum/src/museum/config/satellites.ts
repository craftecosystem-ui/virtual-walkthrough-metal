import { DEG, KEY, MUSEUM, polar } from './museum'

export type SatelliteId = 'atlas' | 'theatre' | 'library' | 'shop'

export const SAT_WALL = {
  innerC: 23.35,
  outerC: 33.25,
  t: 0.3,
  innerFace: 23.5,
  outerFace: 33.1,
  outerOuter: 33.4,
  door: { width: 2.4, height: 3.6 },
} as const

export const PARIKRAMA = {
  r0: KEY.ringOuterR,
  r1: SAT_WALL.innerC - SAT_WALL.t / 2,
  fromDeg: -136,
  toDeg: 35,
  roofY0: MUSEUM.pavilion.mezzanineBand,
  roofY1: MUSEUM.pavilion.mezzanineBand + 0.2,
  split: -60,
  plinth: { r0: KEY.ringOuterR, r1: KEY.ringOuterR + 0.35, h: 0.3, fromDeg: -130, toDeg: 28 },
} as const

export const SAT_DOOR_HALF_DEG = Math.asin(SAT_WALL.door.width / 2 / SAT_WALL.innerC) / DEG

export interface SatelliteSpec {
  id: SatelliteId
  fromDeg: number
  toDeg: number
  doorDeg: number
  height: number
  vaultApex?: number
}

export const SATELLITES: readonly SatelliteSpec[] = [
  { id: 'atlas', fromDeg: -127, toDeg: -95, doorDeg: -111, height: 6.0 },
  { id: 'theatre', fromDeg: -90, toDeg: -38, doorDeg: -44, height: 6.5, vaultApex: 8.0 },
  { id: 'library', fromDeg: -36, toDeg: 0, doorDeg: -18, height: 6.0 },
  { id: 'shop', fromDeg: 2, toDeg: 27, doorDeg: 14.5, height: 6.0 },
] as const

export const satellite = (id: SatelliteId) => SATELLITES.find((s) => s.id === id)!

export const JALI_SLOTS: readonly (readonly [number, number])[] = [
  [-95, -90],
  [-38, -36],
  [0, 2],
] as const
export const JALI = { t: 0.12, height: 2.6 } as const

export const NOTCH_DOOR = { rC: 19.5, r0: 18.3, r1: 20.7, height: 3.4 } as const

export const THEATRE = {
  screenFrom: -74,
  screenTo: -58,
  axisDeg: -66,
  baffle: { aDeg: -51, r0: SAT_WALL.innerFace, r1: 27.5, t: 0.15, h: 3.0 },
  rows: [
    { r: 25.0, seats: 8 },
    { r: 26.0, seats: 9 },
    { r: 27.0, seats: 10 },
  ],
} as const

export const KILN_STAIR = { r: 26.0, aDeg: 200, radius: 1.25, height: 9.5 } as const

export const SKY_RIM = {
  y: 21.0,
  r: 4.4,
  upstand: { r0: MUSEUM.oculus.r, r1: MUSEUM.oculus.r + 0.6, y1: MUSEUM.dome.collarTop },
  glassR: 5.9,
} as const

export const SERPENTINE = {
  walkW: 2.7,
  t: 0.25,
  wallH: 2.3,
  parapetH: 1.1,
  gateR: 19.8,
  doorFlatDeg: 1.5,
  touchDeg: [-123.5, -77.5, -27, -1.75, 24.75] as const,
  minTurnR: 1.8,
} as const

export const SERP_OFFSET = SERPENTINE.walkW / 2 + SERPENTINE.t / 2
const SERP_DOOR_R = SAT_WALL.innerC - SERP_OFFSET
const SERP_TOUCH_R = KEY.ringOuterR + SERPENTINE.t + SERPENTINE.walkW / 2

export interface SerpentinePoint {
  aDeg: number
  r: number
  holdDeg: number
  kind: 'gate' | 'door' | 'touch'
}

function serpentinePoints(): SerpentinePoint[] {
  const S = SERPENTINE
  const fixed: SerpentinePoint[] = [
    { aDeg: PARIKRAMA.fromDeg, r: S.gateR, holdDeg: 0, kind: 'gate' },
    ...SATELLITES.map((s) => ({ aDeg: s.doorDeg, r: SERP_DOOR_R, holdDeg: SAT_DOOR_HALF_DEG + S.doorFlatDeg, kind: 'door' as const })),
    { aDeg: PARIKRAMA.toDeg, r: S.gateR, holdDeg: 0, kind: 'gate' },
  ]
  const out: SerpentinePoint[] = []
  const metresPerDeg = ((PARIKRAMA.r0 + PARIKRAMA.r1) / 2) * DEG
  const maxDrop = (L: number) => (2 * L * L) / (Math.PI * Math.PI * S.minTurnR)
  for (let i = 0; i < fixed.length; i++) {
    const A = fixed[i]
    out.push(A)
    const B = fixed[i + 1]
    if (!B) break
    const lo = A.aDeg + A.holdDeg
    const hi = B.aDeg - B.holdDeg
    const want = S.touchDeg.find((a) => a > lo && a < hi)
    if (want === undefined) continue
    const a = Math.min(Math.max(want, lo + 0.35 * (hi - lo)), hi - 0.35 * (hi - lo))
    const r = Math.max(SERP_TOUCH_R, A.r - maxDrop((a - lo) * metresPerDeg), B.r - maxDrop((hi - a) * metresPerDeg))
    if (r < Math.min(A.r, B.r) - 0.5) out.push({ aDeg: a, r, holdDeg: 0, kind: 'touch' })
  }
  return out
}

export const SERPENTINE_POINTS: readonly SerpentinePoint[] = serpentinePoints()

export function serpentineR(aDeg: number): number {
  const P = SERPENTINE_POINTS
  if (aDeg <= P[0].aDeg) return P[0].r
  for (let i = 0; i < P.length - 1; i++) {
    const A = P[i]
    const B = P[i + 1]
    if (aDeg <= A.aDeg + A.holdDeg) return A.r
    const lo = A.aDeg + A.holdDeg
    const hi = B.aDeg - B.holdDeg
    if (aDeg < hi) {
      const u = (aDeg - lo) / (hi - lo)
      return A.r + ((B.r - A.r) * (1 - Math.cos(Math.PI * u))) / 2
    }
  }
  return P[P.length - 1].r
}

export function serpentineLine(fromDeg: number = PARIKRAMA.fromDeg, toDeg: number = PARIKRAMA.toDeg, stepDeg = 1): [number, number][] {
  const n = Math.max(1, Math.ceil(Math.abs(toDeg - fromDeg) / stepDeg))
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = fromDeg + ((toDeg - fromDeg) * i) / n
    return polar(serpentineR(a), a)
  })
}

export function serpentineOffset(k: number, fromDeg: number = PARIKRAMA.fromDeg, toDeg: number = PARIKRAMA.toDeg, stepDeg = 1): [number, number][] {
  const n = Math.max(1, Math.ceil(Math.abs(toDeg - fromDeg) / stepDeg))
  const pt = (a: number) => polar(serpentineR(a), a)
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = fromDeg + ((toDeg - fromDeg) * i) / n
    const [x, z] = pt(a)
    const [x0, z0] = pt(a - 0.05)
    const [x1, z1] = pt(a + 0.05)
    const len = Math.hypot(x1 - x0, z1 - z0) || 1
    const nx = (z1 - z0) / len
    const nz = -(x1 - x0) / len
    return [x + nx * k, z + nz * k] as [number, number]
  })
}

export function serpentineOuterRuns(stepDeg = 1): [number, number][] {
  const from = SATELLITES[0].fromDeg
  const to = SATELLITES[SATELLITES.length - 1].toDeg
  const runs: [number, number][] = []
  let start: number | null = null
  const n = Math.ceil((to - from) / stepDeg)
  for (let i = 0; i <= n; i++) {
    const a = from + ((to - from) * i) / n
    const open = serpentineR(a) < SERP_DOOR_R - 0.02
    if (open && start === null) start = a
    if ((!open || i === n) && start !== null) {
      runs.push([Math.max(from, start - stepDeg), open ? a : Math.min(to, a)])
      start = null
    }
  }
  return runs
}

const [rrX, rrZ] = polar(28.3, -18)
export const RED_ROOM = {
  cx: rrX,
  cz: rrZ,
  aDeg: -18,
  r: 4.2,
  t: 0.35,
  height: 7.5,
  oculusR: 1.5,
  doorWidth: SAT_WALL.door.width,
  sideWidth: 1.6,
} as const

const [swX, swZ] = polar(28.0, 200)
export const SPHERE_WELL = {
  cx: swX,
  cz: swZ,
  openingR: 3.0,
  rimR: 3.3,
  rimH: 1.05,
  roomR: 6.5,
  floorY: -8.0,
  terraces: 5,
  terraceTopY: -2.6,
  sphereR: 1.6,
  sphereY: -4.0,
} as const

export const EAST_STAIR = {
  r: 20.9,
  width: 1.4,
  lower: { fromDeg: 78, toDeg: 40, y0: 0, y1: MUSEUM.pavilion.mezzanineBand },
  bridge: { fromDeg: 36, toDeg: 40 },
  upper: { fromDeg: 40, toDeg: 78, y0: MUSEUM.pavilion.mezzanineBand, y1: MUSEUM.pavilion.height - 0.4 },
  headroom: 2.1,
} as const

export const EAST_STAIR_FOOT_DEG = Math.min(EAST_STAIR.lower.fromDeg, Math.acos(KEY.annexOuterHalf / (EAST_STAIR.r + EAST_STAIR.width / 2)) / DEG - 0.5)
