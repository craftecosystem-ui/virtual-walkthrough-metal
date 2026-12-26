import { ARTWORKS } from '../config/artworks'
import { EXHIBITS } from '../config/exhibits'
import { EXHIBITION_TITLE, INFOGRAPHICS, RECEPTION_WELCOME } from '../config/infographics'
import { SCENE_OBJECTS } from '../config/objects'
import { AMENITY_OBJECTS } from '../config/amenities'
import { ROOM_OBJECTS } from '../config/spectacleObjects/rooms'
import { COURT_OBJECTS } from '../config/spectacleObjects/court'
import { ATMOS_OBJECTS } from '../config/spectacleObjects/atmosphere'
import { CRAFT_OBJECTS } from '../config/spectacleObjects/craft'
import { EXPERIENCE_OBJECTS } from '../config/spectacleObjects/experience'
import { GRAND_CRAFTS_OBJECTS } from '../config/grandObjects/crafts'
import { GRAND_INSTALLATIONS_OBJECTS } from '../config/grandObjects/installations'
import { GRAND_EXPERIENCE_OBJECTS } from '../config/grandObjects/experience'
import { VIDEOS } from '../config/videos'
import { SURFACES } from '../config/layout'
import type { MuseumContent } from './types'
import { ARTISANS, SEED_ARTISAN_LINKS, type Artisan } from './artisans'
import { CURRENT_EXHIBITION, isHexColor, TOUR_OVERRIDE, type ExhibitionInfo } from './exhibition'
import type { TourStop } from '../config/tour'

export type ContentSource = 'bundled' | 'server'
export let contentSource: ContentSource = 'bundled'
export let contentVersion = 0

export function bundledContent(): MuseumContent {
  const link = <T extends { id: string; artisanId?: string }>(list: T[], c: string) =>
    list.map((x) => (x.artisanId || !SEED_ARTISAN_LINKS[c]?.[x.id] ? x : { ...x, artisanId: SEED_ARTISAN_LINKS[c][x.id] }))
  return {
    version: 0,
    exhibition: { ...EXHIBITION_TITLE },
    welcome: { ...RECEPTION_WELCOME },
    artworks: link(structuredClone(ARTWORKS), 'artworks'),
    exhibits: link(structuredClone(EXHIBITS), 'exhibits'),
    infographics: structuredClone(INFOGRAPHICS),
    videos: structuredClone(VIDEOS),
    objects: structuredClone(SCENE_OBJECTS),
  }
}

function placeable(item: unknown): boolean {
  if (!item || typeof item !== 'object') return false
  const p = (item as { placement?: { surface?: unknown; at?: unknown } }).placement
  if (!p || typeof p !== 'object' || !('surface' in p)) return true
  return typeof p.surface === 'string' && p.surface in SURFACES && (p.at === undefined || (typeof p.at === 'number' && Number.isFinite(p.at)))
}

export const LAYOUT_EPOCH = 2

const BUNDLED_WINS = new Set(['library-shelves-1', 'library-shelves-2', 'well-stair', 'well-sphere', 'water-rill', 'theatre-house'])
const BUNDLED_WINS_PREFIX = ['courtyard-', 'garden-', 'gate-formation-', 'herd-plinth-', 'black-ware-island', 'earth-table']
const bundledWins = (id: string) => BUNDLED_WINS.has(id) || BUNDLED_WINS_PREFIX.some((p) => id.startsWith(p))
const RETIRED_IDS = new Set(['library-bookcase-1', 'library-bookcase-2', 'library-bookcase-3', 'library-bookcase-4'])

export function hasLayoutEpoch(objects: unknown): boolean {
  if (!Array.isArray(objects)) return false
  const s = objects.find((o) => o && typeof o === 'object' && (o as { kind?: unknown }).kind === 'spectacle') as { props?: { layoutEpoch?: unknown } } | undefined
  const e = s?.props?.layoutEpoch
  return typeof e === 'number' ? e >= LAYOUT_EPOCH : typeof e === 'string' && Number(e) >= LAYOUT_EPOCH
}

function replace<T>(target: T[], next: T[] | undefined) {
  if (!Array.isArray(next)) return
  const ok = next.filter(placeable)
  if (ok.length !== next.length) {
    const bad = next.filter((x) => !placeable(x)).map((x) => String((x as { id?: unknown })?.id ?? '?'))
    console.warn('[museum] dropped content items with an unknown placement surface:', bad)
    void import('../utils/errorReporter').then((m) => m.reportError(new Error(`Dropped ${bad.length} misplaced content item(s)`), { kind: 'manual', extra: { ids: bad.join(',').slice(0, 300) } })).catch(() => {})
  }
  target.splice(0, target.length, ...ok)
}

export function applyContent(c: Partial<MuseumContent>) {
  const stale = Array.isArray(c.objects) && !hasLayoutEpoch(c.objects)
  if (stale) console.warn(`[museum] the server's content predates layout epoch ${LAYOUT_EPOCH}: keeping the bundled objects and tour (re-seed it with scripts/grand-reseed-local.mjs locally)`)
  replace(ARTWORKS, c.artworks)
  replace(EXHIBITS, c.exhibits)
  replace(INFOGRAPHICS, c.infographics)
  replace(VIDEOS, c.videos)
  if (!stale) replace(SCENE_OBJECTS, c.objects)
  if (Array.isArray(c.objects) && !stale) {
    const bundled = [...AMENITY_OBJECTS, ...ROOM_OBJECTS, ...COURT_OBJECTS, ...ATMOS_OBJECTS, ...CRAFT_OBJECTS, ...EXPERIENCE_OBJECTS, ...GRAND_CRAFTS_OBJECTS, ...GRAND_INSTALLATIONS_OBJECTS, ...GRAND_EXPERIENCE_OBJECTS]
    for (let i = SCENE_OBJECTS.length - 1; i >= 0; i--) {
      const id = SCENE_OBJECTS[i].id
      if (RETIRED_IDS.has(id)) SCENE_OBJECTS.splice(i, 1)
      else if (bundledWins(id)) {
        const b = bundled.find((o) => o.id === id)
        if (b) SCENE_OBJECTS[i] = structuredClone(b)
      }
    }
    for (const o of bundled) if (!SCENE_OBJECTS.some((x) => x.id === o.id)) SCENE_OBJECTS.push(structuredClone(o))
  }
  if (c.exhibition) Object.assign(EXHIBITION_TITLE, c.exhibition)
  if (c.welcome) Object.assign(RECEPTION_WELCOME, c.welcome)
  if (typeof c.version === 'number') contentVersion = c.version
  const extra = c as { exhibitionMeta?: ExhibitionInfo; artisans?: Artisan[]; tour?: TourStop[] }
  if (extra.exhibitionMeta) Object.assign(CURRENT_EXHIBITION, extra.exhibitionMeta)
  replace(ARTISANS, extra.artisans)
  TOUR_OVERRIDE.stops = !stale && Array.isArray(extra.tour) && extra.tour.length ? extra.tour : null
  const accent = CURRENT_EXHIBITION.theme?.accent
  if (typeof document !== 'undefined' && isHexColor(accent)) document.documentElement.style.setProperty('--accent', accent)
}

export async function loadContent(exhibition?: string | number, timeoutMs = 6000): Promise<ContentSource> {
  if (typeof exhibition === 'number') {
    timeoutMs = exhibition
    exhibition = undefined
  }
  if (new URLSearchParams(window.location.search).has('static')) return contentSource
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const url = exhibition ? `/api/content?exhibition=${encodeURIComponent(exhibition)}` : '/api/content'
    const res = await fetch(url, { signal: ctrl.signal, credentials: 'include' })
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return contentSource
    const data = (await res.json()) as Partial<MuseumContent>
    if (!Array.isArray(data.artworks)) return contentSource
    applyContent(data)
    contentSource = 'server'
  } catch {
  } finally {
    clearTimeout(t)
  }
  return contentSource
}
