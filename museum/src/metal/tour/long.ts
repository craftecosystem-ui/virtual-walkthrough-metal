/** The long tour: every ring from the fire to the dancer, on foot by the stairs. A line is one of the museum's own stops, a room, a work, a machine or the stall; what stands in a room that is closed is passed over, so the tour grows with the museum. */
import { setting } from '../sutradhar/lines'
import { closed, machinesShown } from '../sutradhar/shown'
import type { Piece } from '../world/collection'
import { STATION_BY_ID, ZONES } from '../world/plan'
import { placesOf } from '../world/twins'
import { STOPS } from './stops'

export const LONG: readonly string[] = [
  'link', 'chain', 'gate', 'hollow',
  'copper', '55a10e60', 'b4528bbe', 'met315119', 'bronze', '5bc151d9', 'de43d186', 'b3c5a0b6', 'brass', 'd68c2760', '530bd21e', 'met444540', 'thread', '8aed0978', '1eb5391a', 'bb5d1a75',
  'iron', '1afd3db8', 'de271b80', '82596352', 'bidri', '81a15818', 'met454601', '4d4dfba6', 'silver', 'f3553efb', 'a8255220', 'c03c9b68', 'gold', 'd9b3c2dd', 'c155f1ba', '3864c014', 'round', '82654d99', '681f76e1',
  'fire', '72aede6b', 'f3d8ee85', '744eb609', 'ironworks', 'steam hammer', 'hold',
  'house', 'd968b149', 'f9d8dcff', '4655f17b', 'table', '81441583', '3b312864', 'e16e5d2c',
  'counter', '928b2980', '9fc93473', '27e6eca9', 'scales', '247a63b2', 'bd1e9053', 'market',
  'blade', 'faca2ad5', 'ed68431d', 'c1d459a7', 'shield', '2a38228e', '96015e3f',
  'struck', '1cbc8f99', 'b44d77d2', '21a87af8', 'blown', '8c621ade', 'a4d46e57', '9adc7405',
  'necklace', 'cdb70a7b', '8b342c6a', '5b2d3257', 'mirror', 'c7281659', '47a48a61', '138bf646',
  'heavens', '2ca7ae8b', '37fd0d10', 'b57c5788', 'hours', 'b7cc6215', '73481300', '943e853d',
  'lamps', '83f15d05', '1dbca904', 'fcf2c297', 'images', 'd15b7543', '40fd0379', '1a9fe5cc',
  'steps', 'ec12fc2c', '0f5e1ad4', 'c4377b02', 'leaves', 'dancer',
]
/** What it takes, stop by stop, in seconds: the words, and the way to the next one. Measured with every ring open: 2.9 km on foot. */
const EACH = 32
/** Its length in minutes, to the nearest five, with what is open now. */
export const minutesOf = (stops: number) => Math.max(5, Math.round((stops * EACH) / 300) * 5)
/** Its lines that are open now, without looking for the place to stand at each. */
/** Its lines as the curators want them, or as made. */
export const longLines = (): readonly string[] => { const own = setting('walks', 'long').map((l) => l.trim()).filter(Boolean); return own.length ? own : LONG }
export function longOpen(pieces: readonly Piece[]): string[] {
  const by = new Map(pieces.filter((p) => !p.held).map((p) => [p.id, p])), ours = new Set(machinesShown().map((m) => m.id))
  return longLines().filter((l) => { const zone = STOPS.find((s) => s.id === l)?.zone ?? ZONES.find((z) => z.id === l)?.id; if (zone) return !closed(zone); const p = by.get(l); return p ? placesOf(p, pieces).some((s) => !closed(s.zone)) : ours.has(l) || !!STATION_BY_ID[l] })
}

const KEY = 'metal.tour'
/** The stop at which the long tour was left, kept by its name: rooms may open or close until one goes on. */
export const keepStop = (id: string | null) => { try { if (id && id !== longLines()[0]) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY) } catch { /* storage blocked: the tour begins at its beginning */ } }
/** Where one may go on, counted among what is open now; 0 where there is nothing to go on with. If that stop has closed, the next open one. */
export function leftAt(open: readonly string[]): number {
  let id: string | null = null; try { id = localStorage.getItem(KEY) } catch { }
  const all = longLines(), i = id ? all.indexOf(id) : -1; if (i < 0) return 0
  const next = all.slice(i).find((l) => open.includes(l)); return next ? open.indexOf(next) : 0
}
