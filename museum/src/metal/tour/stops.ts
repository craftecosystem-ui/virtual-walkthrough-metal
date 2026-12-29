import { roomOnly } from '../world/roomOnly'
import type { Key, Lang, Tongue } from '../i18n/core'
import type { Pose } from '../world/before'
import type { Piece } from '../world/collection'
import { setting } from '../sutradhar/lines'
import { arriveAt, chosen, closed, machinesShown, shutAt, spokenRoom, spokenWork, stayAt, voiceAt } from '../sutradhar/shown'
import { MACHINE_BY_ID } from '../world/machines'
import { FLOORS, STATION_BY_ID, ZONES, type ZoneId } from '../world/plan'
import { beforeStation, beforeWork, type Round } from '../world/before'
import { placesOf } from '../world/twins'

export interface Look { at: number; yaw: number; pitch: number; over?: number }
export type Deed = 'cymbals' | 'copper'
export interface Stop { id: string; zone: ZoneId; at: [x: number, z: number, y: number]; looks: [Look, ...Look[]]; title?: Key; text?: Key; deed?: { at: number; what: Deed }; hush?: number; least?: number; ride?: string; gaze?: number; piece?: string; /** a machine of ours */ machine?: string; /** a curators' stop: what is told is the text of the room, or of the work */ about?: boolean; work?: boolean }
export interface Place { stop: Stop; zone: ZoneId; pose: Pose; piece?: string }

const LAMP = FLOORS.lamp, CROWN = FLOORS.crown
export const STOPS: Stop[] = [
  { id: 'link', zone: 'link', at: [0, 150, 0], text: 'tour.link', looks: [{ at: 0, yaw: 0, pitch: 12 }, { at: 9, yaw: 0, pitch: 4, over: 4 }, { at: 15, yaw: 0, pitch: 14, over: 4 }] },
  { id: 'chain', zone: 'chain', at: [0, 104, 0], text: 'tour.chain', gaze: 9, looks: [{ at: 0, yaw: 0, pitch: 13 }, { at: 8, yaw: 0, pitch: 3, over: 4 }] },
  { id: 'gate', zone: 'cymbals', at: [1.4, 58, 0], text: 'tour.gate', gaze: 8, looks: [{ at: 0, yaw: 270, pitch: 17 }, { at: 10.5, yaw: 90, pitch: 17, over: 3.6 }], deed: { at: 2.4, what: 'cymbals' } },
  { id: 'hollow', zone: 'cymbals', at: [0, 40, 0], title: 'tour.hollow.title', text: 'tour.hollow', gaze: 6, least: 16, looks: [{ at: 0, yaw: 0, pitch: 34 }, { at: 4.5, yaw: -48, pitch: 16, over: 3.5 }, { at: 9.5, yaw: 48, pitch: 16, over: 5 }] },
  { id: 'copper', zone: 'copper', at: [-11.25, 27.16, 0], text: 'tour.copper', looks: [{ at: 0, yaw: 202.5, pitch: 14 }, { at: 9, yaw: 202.5, pitch: 40, over: 4 }], deed: { at: 4.5, what: 'copper' }, least: 17 },
  { id: 'round', zone: 'round', at: [0, 19.6, 0], text: 'tour.round', looks: [{ at: 0, yaw: 0, pitch: 2 }] },
  { id: 'gong', zone: 'gong', at: [0, 7.4, 0], text: 'tour.gong', looks: [{ at: 0, yaw: 0, pitch: -8 }, { at: 3, yaw: 0, pitch: 62, over: 4 }, { at: 11.6, yaw: 0, pitch: -16, over: 3.2 }], least: 16 },
  { id: 'ride', zone: 'gong', at: [0, 7.4, 0], title: 'tour.ride.title', text: 'tour.ride', ride: 'lamp', hush: 7.5, looks: [{ at: 0, yaw: 0, pitch: -17 }, { at: 6, yaw: 0, pitch: 30, over: 3.5 }, { at: 13, yaw: 0, pitch: 4, over: 3 }, { at: 20.5, yaw: 0, pitch: -17, over: 2.5 }] },
  { id: 'images', zone: 'images', at: [-16.4, 0.8, LAMP], text: 'tour.images', looks: [{ at: 0, yaw: 58, pitch: 2 }, { at: 3, yaw: 122, pitch: 2, over: 12 }] },
  { id: 'steps', zone: 'steps', at: [0.6, -25.4, LAMP], text: 'tour.steps', looks: [{ at: 0, yaw: 92, pitch: 6 }] },
  { id: 'leaves', zone: 'dancer', at: [0, 8.6, CROWN], least: 12, looks: [{ at: 0, yaw: 0, pitch: 5 }, { at: 3, yaw: 0, pitch: 26, over: 4.5 }, { at: 9, yaw: 0, pitch: 6, over: 2.4 }] },
  { id: 'dancer', zone: 'dancer', at: [0, 3.1, CROWN], text: 'tour.dancer', piece: '6862a3c6', gaze: 4, looks: [{ at: 0, yaw: 0, pitch: 4 }] },
]
/** The stops of a walk, without rooms that are closed at present. */
export const placesFor = (pieces: readonly Piece[], stops: readonly Stop[] = chosen(STOPS, setting('walks', 'main'), (s) => s.id)): Place[] => stops.filter((s) => ZONES.some((z) => z.id === s.zone) && !closed(s.zone) && !shutAt(s.at[0], s.at[1], s.at[2])).map((s) => ({ stop: s, zone: s.zone, pose: [s.at[0], s.at[1], s.looks[0].yaw, s.looks[0].pitch, s.at[2]], ...(s.piece && !roomOnly(s.piece) && pieces.some((p) => p.id === s.piece && !p.held) ? { piece: s.piece } : {}) }))
/** Stops for a walk of the curators': a line is one of the museum's own stops, a room, a work or a machine of ours. What is none of these is put away, and is passed over. */
export function stopsOf(lines: readonly string[], pieces: readonly Piece[], obs: Round): Stop[] {
  return lines.flatMap((id): Stop[] => {
    const own = STOPS.find((s) => s.id === id); if (own) return [own]
    const m = machinesShown().find((q) => q.id === id); if (m) { const at = beforeStation(obs, id); return at ? [{ id, zone: m.zone, at: [at[0], at[1], at[4]], looks: [{ at: 0, yaw: at[2], pitch: at[3] }], machine: id }] : [] }
    if (id === 'market') { const s = STATION_BY_ID.market, at = s && beforeStation(obs, id); return at ? [{ id, zone: s.zone, at: [at[0], at[1], at[4]], looks: [{ at: 0, yaw: at[2], pitch: at[3] }], about: true }] : [] }
    const room = ZONES.find((z) => z.id === id), p = pieces.find((q) => q.id === id && !q.held && !roomOnly(q.id)), slot = p && placesOf(p, pieces).find((s) => !closed(s.zone)), pose = room ? arriveAt(room.id, obs) : slot && beforeWork(obs, slot, p.height, p.front)
    return pose ? [{ id, zone: room?.id ?? slot!.zone, at: [pose[0], pose[1], pose[4]], looks: [{ at: 0, yaw: pose[2], pitch: pose[3] }], ...(room ? { about: true } : { piece: id, work: true }) }] : []
  })
}
/** The curators' recording of what is told at a stop, or nothing. */
export const recordingAt = (p: Place, lang: string) => (p.piece && p.stop.work ? spokenWork(p.piece, lang) : voiceAt(p.stop.id, lang) || own(p, lang))
const own = (p: Place, lang: string) => (p.stop.title || !(p.stop.text || p.stop.about) ? '' : spokenRoom(p.zone, lang))
/** The words of a stop. A work whose label is not translated keeps the English one; `langs` says so, and `aloud` is what a voice reads: whole in one language. */
export interface StopWords { title: string; text: string; langs?: { title: Lang; text: Lang }; aloud?: { lang: Lang; text: string } }
const spoken = (...parts: string[]) => parts.filter(Boolean).join('. ')
export const wordsAt = (p: Place, w: Tongue, pieces: readonly Piece[] = []): StopWords => { const q = p.stop.machine ? MACHINE_BY_ID[p.stop.machine] : p.stop.work && pieces.find((x) => x.id === p.piece); if (q) { const l = w.work(q), langs = { title: w.reads(q.title), text: q.text ? w.reads(q.text) : w.lang }, whole = langs.title === w.lang && langs.text === w.lang; return { title: l.title, text: l.text, langs, aloud: whole ? { lang: w.lang, text: spoken(l.title, l.text) } : { lang: 'en', text: spoken(q.title, q.text) } } } return { title: p.stop.title ? w.t(p.stop.title) : w.room(p.zone).name, text: p.stop.text ? w.t(p.stop.text) : p.stop.about ? w.room(p.zone).about : '' } }
export const staying = (p: Place, text: string) => {
  const made = Math.max(p.stop.least ?? 0, Math.min(26, Math.max(8, 4 + text.length / 15))), set = stayAt(p.stop.id); if (!set) return made
  // the head has come to rest by then, and what happens there has happened
  const last = p.stop.looks[p.stop.looks.length - 1]; return Math.max(set, made, last.at ? last.at + (last.over ?? 3) : 0, p.stop.deed ? p.stop.deed.at + 2 : 0)
}

const smooth = (k: number) => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c) }, round = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180
export function lookAt(looks: Stop['looks'], t: number, still = false): { yaw: number; pitch: number } {
  let { yaw, pitch } = looks[0]
  for (const l of looks.slice(1)) { const k = still ? +(t >= l.at) : smooth((t - l.at) / (l.over ?? 3)); yaw += round(l.yaw - yaw) * k; pitch += (l.pitch - pitch) * k }
  return { yaw, pitch }
}
