'use client'
/** What both drawings of the map share: the floors, the works on them, the other visitors, and the way to a room. */
import { useEffect, useMemo, useState } from 'react'
import { get, useStone } from '../engine/state'
import { useT, type Key, type Lang } from '../i18n'
import { live, useLive } from '../live-visitors/live'
import { closed, machinesShown, shutAt } from '../sutradhar/shown'
import { gatheringOf, type Gathering } from '../world/gathering'
import { NAMES, THE_GONG, type ZoneId } from '../world/plan'
import { placesOf } from '../world/twins'
import { onView } from './content'
import { floorAt, GROUND, OPEN, type FloorId, type Place } from './plan2d'
import { current, toast, visitMachine, visitPiece, visitRoom, visitSpot } from './session'

export type Kind = 'whole' | 'round' | 'full'
export interface Hot { zone?: ZoneId; work?: string }
export interface Shown { id: string; key: string; title: string; lang: Lang; x: number; z: number; zone: ZoneId; floor: FloorId; /** where it comes from, for the colour of its dot */ from: Gathering; /** a machine of ours: it has its place on the map, but is not counted among the works */ ours?: boolean }
export interface Other { id: string; x: number; y: number; z: number; docent: boolean }

/** The visitor and what they look at, in the units of the stone museum's map, where the drawing is 222 wide. */
export const CONE = 34, HALF = (32 * Math.PI) / 180, FAN = `M0 0L${(-Math.sin(HALF) * CONE).toFixed(2)} ${(-Math.cos(HALF) * CONE).toFixed(2)}A${CONE} ${CONE} 0 0 1 ${(Math.sin(HALF) * CONE).toFixed(2)} ${(-Math.cos(HALF) * CONE).toFixed(2)}Z`

export const floorKey = (id: FloorId) => `map.floor.${id}` as Key
export function useNames() { const { room } = useT(); return (id: ZoneId) => room(id)?.name ?? NAMES[id] }
/** Built, and not closed at present. */
export const isOpen = (p: Place) => p.open && !(p.pose ? shutAt(p.pose[0], p.pose[1], p.pose[4]) : closed(p.id))
export function useShut() { const { t } = useT(); return (p: Place, name: string) => (isOpen(p) ? t('map.goTo', { room: name }) : p.open ? t('room.closed', { room: name }) : t('map.shutAt', { room: name })) }
export const whereNow = (was?: FloorId) => { const p = current()?.visitor.pos; return p ? floorAt(p.x, p.z, p.y, was) : GROUND }

export function useFloors() {
  const [here, setHere] = useState<FloorId>(whereNow), [other, setOther] = useState<{ from: FloorId; to: FloorId } | null>(null)
  useEffect(() => { const k = setInterval(() => setHere(whereNow), 160); return () => clearInterval(k) }, [])
  return { here, shown: other?.from === here ? other.to : here, choose: (f: FloorId) => setOther(f === here ? null : { from: here, to: f }) }
}
export function useGongAt(): FloorId {
  const [at, setAt] = useState<FloorId>(() => floorAt(0, 0, THE_GONG.y))
  useEffect(() => { const k = setInterval(() => setAt((was) => floorAt(0, 0, THE_GONG.y, was)), 200); return () => clearInterval(k) }, [])
  return at
}
const NOBODY: Other[] = []
export function useOthers(): Other[] {
  const on = !!useLive(), [list, setList] = useState(NOBODY)
  useEffect(() => {
    if (!on) return
    const k = setInterval(() => { const s = live(), next = s ? [...s.peers.values()].filter((p) => p.placed).map(({ id, x, y, z, docent }) => ({ id, x, y, z, docent })) : NOBODY; setList((was) => (was.length || next.length ? next : was)) }, 700)
    return () => clearInterval(k)
  }, [on])
  return on ? list : NOBODY
}
export function useWorks(): Shown[] {
  const pieces = useStone((s) => s.pieces), { work, reads } = useT()
  return useMemo(() => [...onView(pieces).flatMap((p) => placesOf(p, get().pieces).map((s) => ({ key: p.id + s.id, id: p.id, title: work(p).title, lang: reads(p.title), x: s.x, z: s.z, zone: s.zone, floor: floorAt(s.x, s.z, s.y), from: gatheringOf(p) }))), ...machinesShown().map((m) => ({ key: m.id, id: m.id, title: work(m).title, lang: reads(m.title), x: m.x, z: m.z, zone: m.zone, floor: floorAt(m.x, m.z, m.y), from: 'workshop' as const, ours: true }))], [pieces, work, reads])
}
export const visit = (w: Shown) => (w.ours ? visitMachine(w.id) : visitPiece(w.id, true))
/** “12 works · 8 reconstructions of ours” */
export function useCount() { const { t } = useT(); return (l: readonly Shown[]) => { const ours = l.filter((w) => w.ours).length, n = l.length - ours; return [...(n ? [n === 1 ? t('count.work') : t('count.works', { n })] : []), ...(ours ? [ours === 1 ? t('count.ours1') : t('count.ours', { n: ours })] : [])].join(' · ') } }
export type Went = 'gone' | 'shut' | 'busy'
export function goTo(p: Place): Went {
  if (!isOpen(p)) return 'shut'
  if (p.id === 'gong') { if (!THE_GONG.still) return 'busy'; visitSpot(0, 7.4, 0, 0, THE_GONG.aloft ? THE_GONG.stops.at(-1)!.y : THE_GONG.y) } else if (p.pose) visitSpot(...p.pose); else visitRoom(p.id)
  return 'gone'
}
export function useGo(after?: () => void) {
  const { t } = useT(), nameOf = useNames(), say = useShut()
  return (p: Place) => { const went = goTo(p); if (went === 'gone') after?.(); else toast(went === 'busy' ? t('gong.busy') : say(p, nameOf(p.id))) }
}

export function useFloorName() { const { t } = useT(); return (id: FloorId) => (OPEN[id] ? t(floorKey(id)) : t('map.shutAt', { room: t(floorKey(id)) })) }

