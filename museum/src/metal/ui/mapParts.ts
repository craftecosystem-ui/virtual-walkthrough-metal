'use client'
/** What both drawings of the map share: the floors, the works on them, the other visitors, and the way to a room. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { get, useStone } from '../engine/state'
import { useT, type Key, type Lang } from '../i18n'
import { live, useLive } from '../live-visitors/live'
import { closed, machinesShown, shutAt } from '../sutradhar/shown'
import { gatheringOf, type Gathering } from '../world/gathering'
import { MUSEUM, NAMES, THE_GONG, type ZoneId } from '../world/plan'
import { placesOf } from '../world/twins'
import { onView } from './content'
import { floorAt, GROUND, OPEN, type FloorId, type Place } from './plan2d'
import { lookFrom, spotOn } from './mapSpot'
import { rideTo } from './ride'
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
/** So long the pointer rests on a floor before its plan is shown, ms: who only crosses the rim sees nothing change. */
const RESTS = 280
/** A click on another floor: the gong takes one there. To look at its plan alone the pointer rests on it (`peek`), until it leaves the map (`leave`), or the arrow keys lead from floor to floor. */
export function useFloorRide(here: FloorId, choose: (f: FloorId) => void, after?: () => void) {
  const { t } = useT(), wait = useRef(0), seen = useRef(false), /** the floor chosen on purpose, from this one: a glance at another leads back to it, not to one's own */ kept = useRef({ from: here, to: here }), take = (f: FloorId) => { window.clearTimeout(wait.current); seen.current = false; kept.current = { from: here, to: f }; choose(f) }; useEffect(() => () => window.clearTimeout(wait.current), [])
  return {
    /** A floor's plan alone, chosen on purpose: it stays. */
    take,
    ride: (f: FloorId) => { window.clearTimeout(wait.current); const went = rideTo(f); if (went === 'gone') { take(here); after?.() } else { take(f); if (went === 'shut') toast(t('map.shutAt', { room: t(floorKey(f)) })) } },
    peek: (f: FloorId | null, by?: { pointerType: string }) => { window.clearTimeout(wait.current); if (f && by?.pointerType !== 'touch') wait.current = window.setTimeout(() => { seen.current = true; choose(f) }, RESTS) },
    leave: () => { window.clearTimeout(wait.current); if (seen.current) { seen.current = false; choose(kept.current.from === here ? kept.current.to : here) } },
  }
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
/** A spot of the map in metres, and the floor that is drawn there. */
export interface Spot { x: number; z: number; floor: FloorId }
/** With a spot, to that very spot or as near to it as one can stand; without one, to where one arrives in that place. */
export function goTo(p: Place, spot?: Spot | null): Went {
  if (!isOpen(p)) return 'shut'
  if (p.id === 'gong' && !THE_GONG.still) return 'busy'
  const e = current(), at = e && spot ? spotOn(MUSEUM, p.id, spot.x, spot.z, (x, z, y) => floorAt(x, z, y) === spot.floor && !shutAt(x, z, y), e.obstacles()) : null
  if (e && at) { visitSpot(at.x, at.z, lookFrom(MUSEUM, at, (e.visitor.yaw * 180) / Math.PI), 0, at.y); return 'gone' }
  if (p.id === 'gong') { visitSpot(0, 7.4, 0, 0, THE_GONG.aloft ? THE_GONG.stops.at(-1)!.y : THE_GONG.y) } else if (p.pose) visitSpot(...p.pose); else visitRoom(p.id)
  return 'gone'
}
export function useGo(after?: () => void) {
  const { t } = useT(), nameOf = useNames(), say = useShut()
  return (p: Place, spot?: Spot | null) => { const went = goTo(p, spot); if (went === 'gone') after?.(); else toast(went === 'busy' ? t('gong.busy') : say(p, nameOf(p.id))) }
}

export function useFloorName() { const { t } = useT(); return (id: FloorId) => (OPEN[id] ? t(floorKey(id)) : t('map.shutAt', { room: t(floorKey(id)) })) }

