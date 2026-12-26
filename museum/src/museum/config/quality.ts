export type QualityTier = 'low' | 'medium' | 'high' | 'ultra'
export type QualitySetting = QualityTier | 'auto'

export interface QualityPreset {
  label: string
  dpr: [number, number]
  shadows: boolean
  shadowMapSize: number
  softShadows: boolean
  postprocessing: boolean
  ambientOcclusion: boolean
  aoQuality: 'performance' | 'low' | 'medium' | 'high' | 'ultra'
  bloom: boolean
  smaa: boolean
  floorReflections: boolean
  tableSpots: boolean
  spotPool: number
  areaLights: boolean
  textureAnisotropy: number
  textureSize: number
  antialias: boolean
  zoneProbes: boolean
  probeSize: number
  pathTracing: boolean
  spectacle: SpectacleCaps
}

export interface SpectacleCaps {
  motes: number
  shaftNoise: boolean
  helixCups: number
  helixShadows: boolean
  diyas: number
  diyaMapPx: number
  diyaMapHz: number
  rainDrops: number
  outdoorRain: boolean
  poolMirror: boolean
  waterMirrorPx: number
  caustics: boolean
  smoke: number
  sparks: number
  embers: number
  strataPOM: number
  spectacleTexPx: number
  kilnFilmRT: [number, number, number, number]
  clayBedRT: number
  clayBedDisplace: boolean
  lathePotSegs: number
  pergolaShadows: boolean
  jaliShadows: boolean
  shopVessels: number
  lanterns: number
  bookFrac: number
  horseSpot: boolean
  horseDiyas: boolean
  heatShimmer: boolean
  grade: boolean
  grain: boolean
  alpanaLive: boolean
  spin: boolean
  perchMotes: number
}

export const QUALITY_PRESETS: Record<QualityTier, QualityPreset> = {
  low: {
    label: 'Low',
    dpr: [0.75, 1],
    shadows: false,
    shadowMapSize: 1024,
    softShadows: false,
    postprocessing: false,
    ambientOcclusion: false,
    aoQuality: 'performance',
    bloom: false,
    smaa: false,
    floorReflections: false,
    tableSpots: false,
    spotPool: 6,
    areaLights: false,
    textureAnisotropy: 2,
    textureSize: 512,
    antialias: false,
    zoneProbes: false,
    probeSize: 32,
    pathTracing: false,
    spectacle: {
      motes: 0,
      shaftNoise: false,
      helixCups: 200,
      helixShadows: false,
      diyas: 160,
      diyaMapPx: 128,
      diyaMapHz: 0,
      rainDrops: 150,
      outdoorRain: false,
      poolMirror: false,
      waterMirrorPx: 0,
      caustics: false,
      smoke: 0,
      sparks: 0,
      embers: 60,
      strataPOM: 0,
      spectacleTexPx: 512,
      kilnFilmRT: [384, 128, 12, 2],
      clayBedRT: 128,
      clayBedDisplace: false,
      lathePotSegs: 24,
      pergolaShadows: false,
      jaliShadows: false,
      shopVessels: 40,
      lanterns: 12,
      bookFrac: 0.6,
      horseSpot: false,
      horseDiyas: false,
      heatShimmer: false,
      grade: false,
      grain: false,
      alpanaLive: false,
      spin: false,
      perchMotes: 0,
    },
  },
  medium: {
    label: 'Medium',
    dpr: [1, 1.25],
    shadows: true,
    shadowMapSize: 2048,
    softShadows: true,
    postprocessing: false,
    ambientOcclusion: false,
    aoQuality: 'performance',
    bloom: false,
    smaa: true,
    floorReflections: false,
    tableSpots: true,
    spotPool: 6,
    areaLights: false,
    textureAnisotropy: 4,
    textureSize: 1024,
    antialias: true,
    zoneProbes: true,
    probeSize: 64,
    pathTracing: false,
    spectacle: {
      motes: 400,
      shaftNoise: true,
      helixCups: 420,
      helixShadows: false,
      diyas: 320,
      diyaMapPx: 256,
      diyaMapHz: 10,
      rainDrops: 600,
      outdoorRain: true,
      poolMirror: false,
      waterMirrorPx: 0,
      caustics: true,
      smoke: 12,
      sparks: 0,
      embers: 120,
      strataPOM: 0,
      spectacleTexPx: 1024,
      kilnFilmRT: [768, 256, 24, 3],
      clayBedRT: 256,
      clayBedDisplace: false,
      lathePotSegs: 48,
      pergolaShadows: true,
      jaliShadows: true,
      shopVessels: 90,
      lanterns: 30,
      bookFrac: 1,
      horseSpot: true,
      horseDiyas: true,
      heatShimmer: false,
      grade: false,
      grain: false,
      alpanaLive: true,
      spin: true,
      perchMotes: 200,
    },
  },
  high: {
    label: 'High',
    dpr: [1, 1.5],
    shadows: true,
    shadowMapSize: 4096,
    softShadows: true,
    postprocessing: true,
    ambientOcclusion: true,
    aoQuality: 'performance',
    bloom: true,
    smaa: true,
    floorReflections: false,
    tableSpots: true,
    spotPool: 12,
    areaLights: true,
    textureAnisotropy: 8,
    textureSize: 1024,
    antialias: false,
    zoneProbes: true,
    probeSize: 128,
    pathTracing: false,
    spectacle: {
      motes: 1000,
      shaftNoise: true,
      helixCups: 720,
      helixShadows: true,
      diyas: 600,
      diyaMapPx: 512,
      diyaMapHz: 20,
      rainDrops: 1500,
      outdoorRain: true,
      poolMirror: true,
      waterMirrorPx: 1024,
      caustics: true,
      smoke: 32,
      sparks: 40,
      embers: 200,
      strataPOM: 12,
      spectacleTexPx: 1024,
      kilnFilmRT: [1024, 344, 30, 5],
      clayBedRT: 512,
      clayBedDisplace: true,
      lathePotSegs: 48,
      pergolaShadows: true,
      jaliShadows: true,
      shopVessels: 140,
      lanterns: 30,
      bookFrac: 1,
      horseSpot: true,
      horseDiyas: true,
      heatShimmer: true,
      grade: true,
      grain: false,
      alpanaLive: true,
      spin: true,
      perchMotes: 1000,
    },
  },
  ultra: {
    label: 'Ultra',
    dpr: [1, 2],
    shadows: true,
    shadowMapSize: 4096,
    softShadows: true,
    postprocessing: true,
    ambientOcclusion: true,
    aoQuality: 'high',
    bloom: true,
    smaa: true,
    floorReflections: true,
    tableSpots: true,
    spotPool: 14,
    areaLights: true,
    textureAnisotropy: 16,
    textureSize: 2048,
    antialias: false,
    zoneProbes: true,
    probeSize: 128,
    pathTracing: false,
    spectacle: {
      motes: 1600,
      shaftNoise: true,
      helixCups: 960,
      helixShadows: true,
      diyas: 600,
      diyaMapPx: 512,
      diyaMapHz: 30,
      rainDrops: 2500,
      outdoorRain: true,
      poolMirror: true,
      waterMirrorPx: 1024,
      caustics: true,
      smoke: 32,
      sparks: 40,
      embers: 200,
      strataPOM: 16,
      spectacleTexPx: 2048,
      kilnFilmRT: [1536, 512, 60, 5],
      clayBedRT: 512,
      clayBedDisplace: true,
      lathePotSegs: 48,
      pergolaShadows: true,
      jaliShadows: true,
      shopVessels: 140,
      lanterns: 30,
      bookFrac: 1,
      horseSpot: true,
      horseDiyas: true,
      heatShimmer: true,
      grade: true,
      grain: true,
      alpanaLive: true,
      spin: true,
      perchMotes: 1600,
    },
  },
}

export const QUALITY_ORDER: QualityTier[] = ['low', 'medium', 'high', 'ultra']

export function detectInitialTier(): QualityTier {
  if (typeof window === 'undefined') return 'high'
  const detected = detectDeviceTier()
  const remembered = rememberedAutoTier()
  return remembered && QUALITY_ORDER.indexOf(remembered) < QUALITY_ORDER.indexOf(detected) ? remembered : detected
}

function detectDeviceTier(): QualityTier {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches
  const small = Math.min(window.screen.width, window.screen.height) < 820
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  if (coarse && small) return 'low'
  if (coarse || (mem !== undefined && mem <= 4)) return 'medium'
  const cls = gpuClass()
  if (cls === 'integrated') return 'medium'
  if (cls === 'flagship') return 'ultra'
  return 'high'
}

const AUTO_TIER_KEY = 'museum.autoTier'

export function rememberAutoTier(t: QualityTier) {
  try {
    localStorage.setItem(AUTO_TIER_KEY, t)
  } catch {
  }
}

function rememberedAutoTier(): QualityTier | null {
  try {
    const t = localStorage.getItem(AUTO_TIER_KEY)
    return t && (QUALITY_ORDER as readonly string[]).includes(t) ? (t as QualityTier) : null
  } catch {
    return null
  }
}

export type GpuClass = 'integrated' | 'discrete' | 'flagship' | 'unknown'

export function gpuClass(): GpuClass {
  const r = gpuRenderer()
  if (!r) return 'unknown'
  if (/rtx\s?(20[6-9]0|30\d0|40\d0|50\d0)|rx\s?(6[7-9]\d0|7[6-9]\d0|9\d{3})|radeon pro w\d|apple m\d\s?(pro|max|ultra)|arc a7/i.test(r)) return 'flagship'
  if (/nvidia|geforce|quadro|rtx|radeon rx|radeon pro|arc a|apple m\d/i.test(r)) return 'discrete'
  if (isIntegratedGPU()) return 'integrated'
  return 'unknown'
}

export function autoCeiling(): QualityTier {
  if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) return detectInitialTier()
  const c = gpuClass()
  if (c === 'flagship' || c === 'discrete') return 'ultra'
  if (c === 'integrated') return 'medium'
  return 'high'
}

let gpuName: string | null = null
export function gpuRenderer(): string {
  if (gpuName !== null) return gpuName
  try {
    const gl = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl')
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    gpuName = ext && gl ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    gpuName = ''
  }
  return gpuName
}

function isIntegratedGPU() {
  const r = gpuRenderer()
  if (/nvidia|geforce|quadro|rtx|radeon rx|radeon pro|arc a/i.test(r)) return false
  return /intel|iris|uhd|mali|adreno|powervr|swiftshader|llvmpipe|microsoft basic/i.test(r)
}

export function withDevOverrides(p: QualityPreset): QualityPreset {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return p
  const q = new URLSearchParams(window.location.search)
  const flag = (k: string) => (q.has(k) ? q.get(k) !== '0' : undefined)
  const out = { ...p }
  if (flag('fx') !== undefined) out.postprocessing = flag('fx')!
  if (flag('shadows') !== undefined) out.shadows = flag('shadows')!
  if (flag('area') !== undefined) out.areaLights = flag('area')!
  if (flag('ao') !== undefined) out.ambientOcclusion = flag('ao')!
  if (flag('bloom') !== undefined) out.bloom = flag('bloom')!
  if (q.has('dpr')) out.dpr = [Number(q.get('dpr')), Number(q.get('dpr'))]
  return out
}
