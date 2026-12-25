import type { Key, Tongue } from '../i18n/core'
import { beforeWork, type Pose, type Round } from '../world/before'
import type { Piece } from '../world/collection'
import { FLOORS, SLOT_BY_ID, ZONES, type ZoneId } from '../world/plan'
import { ALL, type Open } from './open'

export type Length = 'short' | 'middle' | 'long'
export const LENGTHS: readonly Length[] = ['short', 'middle', 'long']
export interface Look { at: number; yaw: number; pitch: number; over?: number }
export type Deed = 'cymbals' | BellId
export interface Part { key: Key; needs?: string[]; unless?: string[] }
export interface Stop { id: string; zone: ZoneId; space: string; at?: [x: number, z: number, y: number]; looks: [Look, ...Look[]]; title?: Key; text?: Part[]; deed?: { at: number; what: Deed; needs?: string }; hush?: number; least?: number; ride?: string; gaze?: number; piece?: string; slot?: string }
export interface Place { stop: Stop; zone: ZoneId; pose: Pose; piece?: string; work?: Piece; open: Open }

const BELLS = ['copper', 'bronze', 'brass', 'thread', 'iron', 'bidri', 'silver', 'gold'] as const
export type BellId = (typeof BELLS)[number]
const LAMP = FLOORS.lamp, CROWN = FLOORS.crown, RINGS = ['house-east', 'market-east', 'field-east', 'voice-east', 'body-east', 'sky-east']
const WORK: [Look, ...Look[]] = [{ at: 0, yaw: 0, pitch: 0 }]
const say = (key: Key, more: Omit<Part, 'key'> = {}): Part => ({ key, ...more })
const work = (slot: string, zone: ZoneId, space: string): Stop => ({ id: slot, slot, zone, space, looks: WORK })

const OUTSIDE: Stop[] = [
  { id: 'link', zone: 'link', space: 'start', at: [0, 150, 0], text: [say('tour.link')], looks: [{ at: 0, yaw: 0, pitch: 12 }, { at: 9, yaw: 0, pitch: 4, over: 4 }, { at: 15, yaw: 0, pitch: 14, over: 4 }] },
  { id: 'chain', zone: 'chain', space: 'chain', at: [0, 104, 0], text: [say('tour.chain')], gaze: 9, looks: [{ at: 0, yaw: 0, pitch: 13 }, { at: 8, yaw: 0, pitch: 3, over: 4 }] },
  { id: 'gate', zone: 'cymbals', space: 'gate', at: [1.4, 58, 0], text: [say('tour.gate')], gaze: 8, looks: [{ at: 0, yaw: 270, pitch: 17 }, { at: 10.5, yaw: 90, pitch: 17, over: 3.6 }], deed: { at: 2.4, what: 'cymbals' } },
]
const hollow = (bell: BellId | null): Stop => ({ id: 'hollow', zone: 'cymbals', space: 'causeway', at: [0, 40, 0], title: 'tour.hollow.title', text: [say('tour.hollow'), ...(bell ? [say('tour.hollow.struck', { needs: [bell] })] : [])], gaze: 6, least: 16, looks: [{ at: 0, yaw: 0, pitch: 34 }, { at: 4.5, yaw: -48, pitch: 16, over: 3.5 }, { at: 9.5, yaw: 48, pitch: 16, over: 5 }], ...(bell ? { deed: { at: 12, what: bell, needs: bell } } : {}) })

const SHOWN: Record<BellId, { middle: number[]; long: number[] }> = {
  copper: { middle: [1, 2, 3], long: [1, 8, 9, 2, 3, 4, 5] }, bronze: { middle: [1, 2, 3], long: [1, 8, 9, 2, 3, 4] }, brass: { middle: [1, 2, 4], long: [1, 8, 9, 2, 4, 5] }, thread: { middle: [1, 2, 3], long: [1, 8, 9, 2, 3, 5] },
  iron: { middle: [1, 9, 2], long: [1, 9, 2, 5] }, bidri: { middle: [1, 9, 2], long: [1, 8, 9, 2, 3, 4] }, silver: { middle: [1, 9, 2], long: [1, 8, 9, 2, 3, 5] }, gold: { middle: [1, 9, 2], long: [1, 8, 9, 2, 3, 5] },
}
function bell(id: BellId, length: 'middle' | 'long', back = false): Stop[] {
  const [x, z, yaw] = ZONES.find((q) => q.id === id)!.arrive, n = SHOWN[id][length], first = n.filter((k) => k === 1), round = n.filter((k) => k !== 1); if (back) round.reverse()
  return [{ id, zone: id, space: id, at: [x, z, 0], text: [say(`tour.${id}`)], looks: [{ at: 0, yaw, pitch: 14 }, { at: 8, yaw, pitch: 38, over: 4 }], deed: { at: 4.5, what: id }, least: 15 }, ...[...first, ...round].map((k) => work(`${id}-${k}`, id, id))]
}
const round = (north: boolean): Stop => ({ id: 'round', zone: 'round', space: 'round', at: [0, north ? -19.6 : 19.6, 0], text: [say('tour.round')], looks: [{ at: 0, yaw: north ? 180 : 0, pitch: 2 }] })
const up = (north: boolean): Stop[] => { const yaw = north ? 180 : 0, at: Stop['at'] = [0, north ? -7.4 : 7.4, 0]; return [
  { id: 'gong', zone: 'gong', space: 'gong', at, text: [say('tour.gong')], looks: [{ at: 0, yaw, pitch: -8 }, { at: 3, yaw, pitch: 62, over: 4 }, { at: 11.6, yaw, pitch: -16, over: 3.2 }], least: 16 },
  { id: 'ride', zone: 'gong', space: 'gong', at, title: 'tour.ride.title', text: [say('tour.ride'), say('tour.ride.later', { unless: RINGS })], ride: 'lamp', hush: 7.5, looks: [{ at: 0, yaw, pitch: -17 }, { at: 6, yaw, pitch: 30, over: 3.5 }, { at: 13, yaw, pitch: 4, over: 3 }, { at: 20.5, yaw, pitch: -17, over: 2.5 }] },
] }
const lamps: Stop = { id: 'lamps', zone: 'lamps', space: 'lamp-east', at: [6.6, -15, LAMP], text: [say('tour.lamps')], looks: [{ at: 0, yaw: 113, pitch: 3 }, { at: 6, yaw: 64, pitch: 2, over: 6 }] }
const images = (from: 'middle' | 'south'): Stop => ({ id: 'images', zone: 'images', space: 'lamp-west', text: [say('tour.images')], ...(from === 'middle' ? { at: [-16.4, 0.8, LAMP], looks: [{ at: 0, yaw: 58, pitch: 2 }, { at: 3, yaw: 122, pitch: 2, over: 12 }] } : { at: [-7.6, 14.5, LAMP], looks: [{ at: 0, yaw: 300, pitch: 2 }, { at: 4, yaw: 358, pitch: 2, over: 10 }] }) })
const east = (n: number) => work(`lamp-east-${n}`, 'lamps', 'lamp-east'), west = (n: number) => work(`lamp-west-${n}`, 'images', 'lamp-west'), crown = (id: string) => work(`crown-${id}`, 'dancer', 'crown')
const steps: Stop = { id: 'steps', zone: 'steps', space: 'lamp-north', at: [0.6, -25.4, LAMP], text: [say('tour.steps')], looks: [{ at: 0, yaw: 92, pitch: 6 }] }
const leaves: Stop = { id: 'leaves', zone: 'dancer', space: 'crown', at: [0, 8.6, CROWN], text: [say('tour.leaves')], least: 12, looks: [{ at: 0, yaw: 0, pitch: 5 }, { at: 3, yaw: 0, pitch: 26, over: 4.5 }, { at: 9, yaw: 0, pitch: 6, over: 2.4 }] }
const dancer = (slot: string, long: boolean): Stop => ({ id: 'dancer', zone: 'dancer', space: 'crown', at: [0, 3.1, CROWN], text: [say('tour.dancer'), ...(long ? [say('tour.dancer.more')] : [])], piece: '6862a3c6', slot, gaze: 4, looks: [{ at: 0, yaw: 0, pitch: 4 }] })
const HE = 'crown-6862a3c6', WEST: BellId[] = ['copper', 'bronze', 'brass', 'thread'], EAST: BellId[] = ['gold', 'silver', 'bidri', 'iron']

export function stopsOf(length: Length, open: Open = ALL): Stop[] {
  if (length === 'short') return [...OUTSIDE, hollow('copper'), round(false), ...up(false), images('middle'), steps, leaves, dancer(HE, false)]
  if (length === 'middle') { const n = (l: BellId[]) => l.filter(open).length, side = n(EAST) > n(WEST) ? EAST : WEST; return [...OUTSIDE, hollow(null), ...side.flatMap((b) => bell(b, 'middle', side === EAST)), round(true), ...up(false), images('south'), west(6), west(4), west(1), steps, leaves, dancer(HE, false)] }
  return [...OUTSIDE, hollow(null), ...BELLS.flatMap((b) => bell(b, 'long')), round(false), ...up(true), lamps, east(12), east(3), east(14), east(6), east(15), east(10), images('south'), west(9), west(6), west(4), west(13), west(2), west(1), steps, leaves, crown('ec12fc2c'), crown('596a42bd'), crown('c4377b02'), crown('0f5e1ad4'), dancer(HE, true)]
}
export interface Here { open?: Open; obstacles?: Round }
export function placesFor(pieces: readonly Piece[], length: Length = 'short', { open = ALL, obstacles = [] }: Here = {}): Place[] {
  const by = new Map(pieces.filter((p) => !p.held).map((p) => [p.slot, p])), out: Place[] = []
  for (const s of stopsOf(length, open)) {
    if (!open(s.space) || !ZONES.some((z) => z.id === s.zone)) continue
    const p = s.slot ? by.get(s.slot) : undefined, more = p && (!s.piece || p.id === s.piece) ? { piece: p.id } : {}
    if (s.at) { out.push({ stop: s, zone: s.zone, pose: [s.at[0], s.at[1], s.looks[0].yaw, s.looks[0].pitch, s.at[2]], open, ...more }); continue }
    const slot = s.slot ? SLOT_BY_ID[s.slot] : undefined; if (!p || !slot) continue
    const pose = beforeWork(obstacles, slot, p.height); if (!pose) continue
    out.push({ stop: { ...s, looks: [{ at: 0, yaw: pose[2], pitch: pose[3] }] }, zone: s.zone, pose, piece: p.id, work: p, open })
  }
  return out
}
const told = (l: readonly Part[], w: Tongue, open: Open) => l.filter((p) => (p.needs ?? []).every(open) && !(p.unless ?? []).some(open)).map((p) => w.t(p.key)).join(' ')
export function wordsAt(p: Place, w: Tongue): { title: string; text: string } {
  if (p.work) { const l = w.work(p.work); return { title: l.title, text: l.text } }
  return { title: p.stop.title ? w.t(p.stop.title) : w.room(p.zone).name, text: told(p.stop.text ?? [], w, p.open) }
}
export const doneText = (w: Tongue, open: Open) => told([{ key: 'walk.done.last' }, { key: 'walk.done.down', needs: ['gong', 'lamp-north'] }], w, open)
export const staying = (p: Place, text: string) => Math.max(p.stop.least ?? 0, Math.min(45, Math.max(8, 4 + text.length / 15)))
export const RIDE = 26
export function minutesOf(places: readonly Place[], w: Tongue): number {
  let s = 0; places.forEach((p, i) => { s += p.stop.ride ? RIDE + 6 : staying(p, wordsAt(p, w).text); const q = places[i - 1]; if (q) s += Math.min(40, Math.hypot(p.pose[0] - q.pose[0], p.pose[1] - q.pose[1]) / 2.7 + 0.6) }); return Math.max(1, Math.round(s / 60))
}

const smooth = (k: number) => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c) }, turned = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180
export function lookAt(looks: Stop['looks'], t: number, still = false): { yaw: number; pitch: number } {
  let { yaw, pitch } = looks[0]
  for (const l of looks.slice(1)) { const k = still ? +(t >= l.at) : smooth((t - l.at) / (l.over ?? 3)); yaw += turned(l.yaw - yaw) * k; pitch += (l.pitch - pitch) * k }
  return { yaw, pitch }
}
