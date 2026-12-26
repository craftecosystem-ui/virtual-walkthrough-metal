export const FT = 0.3048
export const DEG = Math.PI / 180

export function polar(r: number, aDeg: number, cx = 0, cz = 0): [number, number] {
  return [cx + r * Math.cos(aDeg * DEG), cz + r * Math.sin(aDeg * DEG)]
}

const RING_R = 52.5 * FT
const DRUM_T = 0.6
const RING_C = RING_R + DRUM_T / 2

export const MUSEUM = {
  pavilion: {
    height: 10.0,
    ceilingHeight: 9.0,
    roofThickness: 0.6,
    roofOverhang: 0.9,
    mezzanineBand: 4.6,
  },

  drum: {
    r: 21.75,
    ringR: RING_R,
    thickness: DRUM_T,
    neNotchDeg: 35,
    dNotchDeg: 224,
  },

  dome: {
    springY: 9.0,
    rise: 12.0,
    shell: 0.7,
    coffers: { rings: 5, perRing: 28, depth: 0.28, steps: 3, stopR: 7.1 },
    ribs: 24,
    terraces: [
      { r0: 7.1, r1: 6.4, y: 19.6 },
      { r0: 6.4, r1: 5.7, y: 20.0 },
      { r0: 5.7, r1: 5.0, y: 20.4 },
    ],
    lightWell: { y0: 20.4, y1: 21.8 },
    collarTop: 22.2,
  },

  arches: {
    eEast: { fromDeg: 35, toDeg: 52, apex: 7.0 },
    eWest: { fromDeg: 128, toDeg: 146, apex: 7.0 },
    d: { fromDeg: 204, toDeg: 224, apex: 7.0 },
  },

  annex: {
    width: 30 * FT,
    endZ: 34.5,
    thickness: 0.6,
    door: { width: 3.6, height: 6.0 },
    skylight: { r: 2.0 },
  },

  descriptionWall: { r: RING_C, thickness: DRUM_T, fromDeg: 52, toDeg: 128, height: 9.0 },

  innerMainWall: { r: 12.1, thickness: 0.5, fromDeg: 30, toDeg: 150, height: 7.0, piers: 8, niche: { width: 2.2, height: 4.2, depth: 0.6 } },

  hallwayWall: { r: RING_C, thickness: DRUM_T, fromDeg: 146, toDeg: 204, height: 9.0 },

  fins: { r0: 13.4, r1: 15.6, thickness: 1.6, height: 6.5, atDeg: [-20, -98.5] as const },

  oculus: {
    r: 5.0,
    rings: [6.4, 5.6, 1.8, 1.2] as const,
    floorRingR: 8.2,
    curbHeight: 0.12,
    poolLevel: 0.085,
    curbThickness: 0.8,
  },

  podium: {
    size: 12 * 0.0254,
    height: 4 * FT,
    ringR: 15.1,
    anglesDeg: {
      a: [26, 15, 4, -9],
      b: [-30, -41, -52, -63, -74, -85],
      c: [-104, -112, -120, -128],
    },
  },

  balcony: { r0: 14.4, r1: RING_R, slab: 0.3, fascia: { y0: 4.0, y1: 4.6 }, balustrade: 1.05, fromDeg: 224, toDeg: 395 },

  upperRegister: { y0: 5.2, y1: 8.6, niches: 24, niche: { width: 0.9, height: 1.2, depth: 0.35 } },

  landscape: {
    r: 33.8,
  },

  forecourt: {
    halfWidth: 14,
    endZ: 68.0,
  },

  walls: {
    exteriorThickness: 0.6,
    shadowGapHeight: 0.022,
  },

  display: {
    artworkCenterHeight: 1.6,
    wallStandOff: 0.004,
    tableGap: 0.45,
  },

  visitor: {
    eyeHeight: 1.62,
    collisionRadius: 0.28,
    walkSpeed: 1.35,
    briskSpeed: 2.6,
    acceleration: 7,
    fov: 58,
    minHorizontalFov: 62,
    lookSensitivity: 0.0032,
    lookDamping: 14,
    pitchLimitDeg: 55,
    start: { x: 0, z: 64.0, yawDeg: 0, pitchDeg: 10 },
  },
} as const

export const GRAND_FLAGS = { clayStudio: false } as const

const d = MUSEUM.drum
const an = MUSEUM.annex

export const KEY = {
  lobeR: d.r,
  lobeOuterR: d.r + d.thickness,
  ringR: d.ringR,
  ringOuterR: d.ringR + d.thickness,
  annexHalf: an.width / 2,
  annexOuterHalf: an.width / 2 + an.thickness,
  annexMouthZ: Math.sqrt(d.r * d.r - (an.width / 2) ** 2),
  annexEndZ: an.endZ,
  annexOuterZ: an.endZ + an.thickness,
  doorHalf: an.door.width / 2,
  annexGapDeg: Math.asin((an.width / 2 + an.thickness / 2) / (d.r + d.thickness / 2)) / DEG,
  ceiling: MUSEUM.pavilion.ceilingHeight,
  ringC: d.ringR + d.thickness / 2,
  lobeC: d.r + d.thickness / 2,
  ambMidR: (d.ringR + d.thickness + d.r) / 2,
  podiumR: MUSEUM.podium.ringR,
  curbR: MUSEUM.oculus.rings[0],
  poolR: MUSEUM.oculus.rings[1],
  balcony: MUSEUM.balcony,
  domeSphereR: (d.ringR * d.ringR + MUSEUM.dome.rise * MUSEUM.dome.rise) / (2 * MUSEUM.dome.rise),
  domeCentreY: MUSEUM.dome.springY + MUSEUM.dome.rise - (d.ringR * d.ringR + MUSEUM.dome.rise * MUSEUM.dome.rise) / (2 * MUSEUM.dome.rise),
  domeTop: MUSEUM.dome.collarTop,
  annexSkylightZ: (Math.sqrt(d.r * d.r - (an.width / 2) ** 2) + an.endZ) / 2,
}

export function archOf(a: { fromDeg: number; toDeg: number; apex: number }) {
  const chord = 2 * KEY.ringC * Math.sin(((a.toDeg - a.fromDeg) / 2) * DEG)
  return { ...a, chord, spring: a.apex - chord / 2, midDeg: (a.fromDeg + a.toDeg) / 2 }
}
export const ARCH = { eEast: archOf(MUSEUM.arches.eEast), eWest: archOf(MUSEUM.arches.eWest), d: archOf(MUSEUM.arches.d) } as const

export type Vec3 = [number, number, number]
