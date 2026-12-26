import { create } from 'zustand'
import { detectInitialTier, type QualitySetting, type QualityTier } from '../config/quality'
import type { User } from '../api/client'
import { bucketOf, istDay, istHoursNow, presetHours } from '../lighting/atmosphere/dayCurve'
import { useWeather, type Weather } from '../lighting/weather/weatherState'

export type SelectionKind = 'artwork' | 'exhibit' | 'infographic' | 'object' | 'video'
export interface Selection {
  kind: SelectionKind
  id: string
}

export type Phase = 'loading' | 'ready' | 'entered'
export type TimeOfDay = 'morning' | 'midday' | 'golden' | 'dusk' | 'night'
export type TimeMode = 'live' | 'manual'
export type FestivalChoice = 'auto' | 'on' | 'off'

export type Drawer = 'favourites' | 'guestbook'

export interface AuthPrompt {
  mode: 'signin' | 'register'
  reason?: string
}

export const itemKey = (kind: SelectionKind, id: string) => `${kind}:${id}`

const QUALITY_KEY = 'museum.quality'

function readStoredQuality(): QualitySetting {
  try {
    const q = new URLSearchParams(window.location.search).get('quality') ?? localStorage.getItem(QUALITY_KEY)
    if (q === 'auto' || q === 'low' || q === 'medium' || q === 'high' || q === 'ultra') return q
  } catch {
  }
  return 'auto'
}

interface MuseumState {
  phase: Phase
  quality: QualitySetting
  tier: QualityTier
  soundOn: boolean
  mapOpen: boolean
  helpOpen: boolean
  selection: Selection | null
  inspecting: string | null
  nearby: (Selection & { title: string }) | null
  hovered: Selection | null
  debug: boolean
  sceneCompiled: boolean
  mouseLook: boolean
  timeOfDay: TimeOfDay
  timeMode: TimeMode
  dayHours: number
  weather: Weather
  festival: FestivalChoice

  setPhase: (p: Phase) => void
  setQuality: (q: QualitySetting) => void
  setTier: (t: QualityTier) => void
  toggleSound: () => void
  setMapOpen: (v: boolean) => void
  setHelpOpen: (v: boolean) => void
  select: (s: Selection | null) => void
  inspect: (exhibitId: string | null) => void
  setNearby: (n: MuseumState['nearby']) => void
  setHovered: (h: Selection | null) => void
  setSceneCompiled: (v: boolean) => void
  setMouseLook: (v: boolean) => void
  setTimeOfDay: (t: TimeOfDay) => void
  setTimeMode: (m: TimeMode) => void
  setDayHours: (h: number) => void
  setWeather: (w: Weather) => void
  setFestival: (f: FestivalChoice) => void

  reducedMotion: boolean
  highContrast: boolean
  largeText: boolean
  setA11y: (p: Partial<Pick<MuseumState, 'reducedMotion' | 'highContrast' | 'largeText'>>) => void

  online: boolean | null
  user: User | null
  auth: AuthPrompt | null
  favorites: string[]
  drawer: Drawer | null
  setOnline: (v: boolean) => void
  setUser: (u: User | null) => void
  openAuth: (reason?: string, mode?: AuthPrompt['mode']) => void
  closeAuth: () => void
  setFavorites: (keys: string[]) => void
  setDrawer: (d: Drawer | null) => void
}

const initialQuality = readStoredQuality()

const A11Y_KEY = 'museum.a11y'
type A11yFlags = { reducedMotion: boolean; highContrast: boolean; largeText: boolean }
function readA11y(): A11yFlags {
  const out: A11yFlags = { reducedMotion: false, highContrast: false, largeText: false }
  if (typeof window === 'undefined') return out
  try {
    out.reducedMotion = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    out.highContrast = !!window.matchMedia?.('(prefers-contrast: more)').matches || !!window.matchMedia?.('(forced-colors: active)').matches
    const stored = JSON.parse(localStorage.getItem(A11Y_KEY) ?? '{}') as Partial<A11yFlags>
    for (const k of ['reducedMotion', 'highContrast', 'largeText'] as const) if (typeof stored[k] === 'boolean') out[k] = stored[k]
  } catch {
  }
  return out
}
function writeA11y(p: Partial<A11yFlags>) {
  try {
    const cur = JSON.parse(localStorage.getItem(A11Y_KEY) ?? '{}') as Partial<A11yFlags>
    localStorage.setItem(A11Y_KEY, JSON.stringify({ ...cur, ...p }))
  } catch {
  }
}

export const useMuseum = create<MuseumState>((set) => ({
  phase: 'loading',
  quality: initialQuality,
  tier: initialQuality === 'auto' ? detectInitialTier() : initialQuality,
  soundOn: false,
  mapOpen: typeof window !== 'undefined' ? window.innerWidth > 900 : true,
  helpOpen: false,
  selection: null,
  inspecting: null,
  nearby: null,
  hovered: null,
  debug: process.env.NODE_ENV !== 'production' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug'),

  setPhase: (phase) => set({ phase }),
  setQuality: (quality) => {
    try {
      localStorage.setItem(QUALITY_KEY, quality)
    } catch {
    }
    const tier = quality === 'auto' ? detectInitialTier() : quality
    set((s) => ({ quality, tier, sceneCompiled: s.tier === tier ? s.sceneCompiled : false }))
  },
  setTier: (tier) => set((s) => ({ tier, sceneCompiled: s.tier === tier ? s.sceneCompiled : false })),
  toggleSound: () => set((s) => ({ soundOn: !s.soundOn })),
  setMapOpen: (mapOpen) => set({ mapOpen }),
  setHelpOpen: (helpOpen) => set({ helpOpen }),
  select: (selection) => set({ selection }),
  inspect: (inspecting) => set({ inspecting }),
  setNearby: (nearby) => set({ nearby }),
  setHovered: (hovered) => set({ hovered }),
  sceneCompiled: false,
  setSceneCompiled: (sceneCompiled) => set({ sceneCompiled }),
  mouseLook: false,
  setMouseLook: (mouseLook) => set({ mouseLook }),
  timeOfDay: 'midday',
  timeMode: 'manual',
  dayHours: 12,
  setTimeOfDay: (timeOfDay) => set({ timeOfDay, timeMode: 'manual', dayHours: presetHours(istDay(), timeOfDay) }),
  setTimeMode: (timeMode) =>
    set(() => {
      if (timeMode === 'manual') return { timeMode }
      const dayHours = istHoursNow()
      return { timeMode, dayHours, timeOfDay: bucketOf(istDay(), dayHours) }
    }),
  setDayHours: (h) => {
    const dayHours = ((h % 24) + 24) % 24
    set({ timeMode: 'manual', dayHours, timeOfDay: bucketOf(istDay(), dayHours) })
  },
  weather: 'clear',
  setWeather: (weather) => {
    useWeather.getState().setWeather(weather)
    set({ weather })
  },
  festival: 'auto',
  setFestival: (festival) => set({ festival }),

  ...readA11y(),
  setA11y: (p) => {
    set(p)
    writeA11y(p)
  },

  online: null,
  user: null,
  auth: null,
  favorites: [],
  drawer: null,
  setOnline: (online) => set({ online }),
  setUser: (user) => set(user ? { user } : { user: null, favorites: [] }),
  openAuth: (reason, mode = 'signin') => set({ auth: { mode, reason } }),
  closeAuth: () => set({ auth: null }),
  setFavorites: (favorites) => set({ favorites }),
  setDrawer: (drawer) => set({ drawer }),
}))
