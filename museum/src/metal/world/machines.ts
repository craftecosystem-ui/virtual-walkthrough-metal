import list from './machines.json'
import { isBed, PLAN, SLOT_BY_ID, STATION_BY_ID, type Station } from './plan'

/** A great machine of the Fire: a reconstruction of ours, built with the room. It is no work: it is not in the collection, has no holder and no licence, and no count, game, card or shop knows it. It is walked to and opened as a station is, and its words are read as those of a work. */
export interface Machine extends Omit<Station, 'kind' | 'name' | 'line'> { kind: 'ours'; room: string; title: string; text: string; place: string; date: string; material: string }
/** So high above its bed a click still means the machine. */
export const MACHINE_TOP = 2.4
const WORDS = new Map(list.map((m) => [m.id, m]))
export const MACHINES: readonly Machine[] = PLAN.stands.filter((s) => isBed(s) && WORDS.has(s.id) && SLOT_BY_ID[s.id]).map((s) => { const at = SLOT_BY_ID[s.id], { title, text } = WORDS.get(s.id)!; return { id: s.id, kind: 'ours', room: s.room, zone: at.zone, x: s.x, z: s.z, y: s.floor, yaw: at.yaw, r: s.r, title, text, place: '', date: '', material: '' } })
export const MACHINE_BY_ID: Record<string, Machine> = Object.fromEntries(MACHINES.map((m) => [m.id, m]))
/** Something one walks up to and opens that is not a work. */
export const thingOf = (id: string): Station | Machine | undefined => STATION_BY_ID[id] ?? MACHINE_BY_ID[id]
