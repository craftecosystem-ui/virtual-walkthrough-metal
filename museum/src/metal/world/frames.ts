import type { Hour } from '../engine/state'
import { arrival, beforeWork, type Pose, type Round } from './before'
import type { Piece } from './collection'
import { groundY, type ZoneId } from './plan'
import { placesOf } from './twins'

export interface Frame { id: string; from: { room: ZoneId } | { work: string } | { at: Pose }; up?: number; lens: number; hour: Hour; lamp?: boolean }
export const FRAMES: readonly Frame[] = [
  { id: 'whole', from: { at: [0, 150, 0, 14, 0] }, lens: 72, hour: 'gold' },
  { id: 'chain', from: { at: [0, 128, 0, 5, 0] }, lens: 64, hour: 'gold' },
  { id: 'gate', from: { at: [0, 74, 0, 8, 0] }, lens: 70, hour: 'gold' },
  { id: 'hollow', from: { room: 'cymbals' }, up: 24, lens: 74, hour: 'gold' },
  { id: 'copper', from: { room: 'copper' }, up: 4, lens: 66, hour: 'gold' },
  { id: 'bidri', from: { room: 'bidri' }, up: 4, lens: 66, hour: 'gold' },
  { id: 'round', from: { room: 'round' }, up: 6, lens: 68, hour: 'gold' },
  { id: 'up', from: { at: [0, 7.4, 0, 62, 0.45] }, lens: 74, hour: 'gold' },
  { id: 'images', from: { room: 'images' }, up: 5, lens: 66, hour: 'gold' },
  { id: 'dancer', from: { room: 'dancer' }, up: 12, lens: 62, hour: 'gold' },
]
export function standFor(f: Frame, pieces: readonly Piece[], obs: Round): Pose | null {
  const s = f.from; if ('room' in s) return arrival(s.room, f.up)
  if ('at' in s) { const [x, z, yaw, pitch, y] = s.at; return [x, z, yaw, f.up ?? pitch, groundY(x, z, y)] }
  const p = pieces.find((q) => q.id === s.work), slot = p && !p.held && placesOf(p, pieces)[0], at = slot && beforeWork(obs, slot, p.height, p.front); return at ? [at[0], at[1], at[2], f.up ?? at[3], at[4]] : null
}
export const lensFor = (deg: number, aspect: number) => (aspect >= 1 ? deg : Math.min(84, (Math.atan(Math.tan((deg * Math.PI) / 360) / Math.max(0.6, aspect)) * 360) / Math.PI))
