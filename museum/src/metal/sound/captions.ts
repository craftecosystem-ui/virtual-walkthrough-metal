import { setting } from '../sutradhar/lines'
import type { Moment } from '../engine/events'
import { NAMES, type ZoneId } from '../world/base'
import { FLOORS, THE_GONG } from '../world/plan'

export const HEARD = ['stroke', 'wind', 'links', 'small', 'hum', 'wall', 'bell', 'chime', 'cymbals', 'rise', 'fall', 'flame', 'fire', 'steps', 'still', 'great', 'land', 'find', 'crickets', 'rain', 'thunder'] as const
export type Heard = (typeof HEARD)[number]
const ROOM: Partial<Record<ZoneId, Heard[]>> = { link: ['wind', 'stroke'], chain: ['links', 'wind'], cymbals: ['small'], round: ['hum'], gong: ['hum'], treasury: ['wall'], drawers: ['wall'], lamps: ['flame'], images: ['flame'], steps: ['steps'], dancer: ['still'], fire: ['fire'], ironworks: ['fire'], carillon: ['wind'], bazaar: ['wind'] }
const BELLS: readonly ZoneId[] = ['copper', 'bronze', 'brass', 'thread', 'iron', 'bidri', 'silver', 'gold']
export const ofRoom = (zone: ZoneId): Heard[] => ROOM[zone] ?? (BELLS.includes(zone) ? ['small'] : zone in NAMES ? ['steps'] : [])
/** What the hour adds to a place under the open sky. */
export const ofHour = (zone: ZoneId, hour: 'day' | 'gold' | 'night'): Heard[] => (hour === 'night' && (zone === 'link' || zone === 'chain' || zone === 'carillon') ? ['crickets'] : [])
export function ofMoment(m: Moment): Heard | null {
  switch (m.k) {
    case 'bell': return 'bell'
    case 'chime': return 'chime'
    case 'flash': return 'thunder'
    case 'cymbals': return 'cymbals'
    case 'gong': return (FLOORS[m.to as keyof typeof FLOORS] ?? 0) > THE_GONG.y ? 'rise' : 'fall'
    case 'leaves': return 'great'
    case 'land': return m.speed > 5 ? 'land' : null
    case 'mark': return 'find'
    default: return null
  }
}
export interface Line { what: Heard; until: number }
const MOST = 3
export const added = (lines: readonly Line[], what: Heard, now: number): Line[] => [...lines.filter((l) => l.what !== what && l.until > now), { what, until: now + 1000 * setting('sound', 'captionStay') }].slice(-MOST)
