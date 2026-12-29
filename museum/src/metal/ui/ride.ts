'use client'
/** Takes the visitor to another floor by the gong, by itself: to its gate, onto it, struck, and up or down. Each step shows in the gong's card, and whoever moves on their own ends it. */
import { useSyncExternalStore } from 'react'
import { BOARD, WAIT } from '../engine/sill'
import { tell } from '../engine/events'
import { get } from '../engine/state'
import { tr } from '../i18n'
import { closed, stopShut } from '../sutradhar/shown'
import { barred, stopGuide } from '../tour/guide'
import { by, Lead, lengthOf, think } from '../tour/lead'
import { MUSEUM, THE_GONG } from '../world/plan'
import { Way, type Route, type Spot } from '../world/way'
import { onGong } from './onGong'
import { floorAt, OPEN, type FloorId } from './plan2d'
import { getPrefs, setPrefs } from './prefs'
import { covered, current, cut, getPage, onFeet, toast, visitRoom, visitSpot } from './session'

/** `dark`: set down on it under the cover. `climb`: the last steps to the Crown, where the gong does not stop. */
export type Step = 'walk' | 'wait' | 'board' | 'dark' | 'ride' | 'climb'
export interface Ride { to: FloorId | null; step: Step }
/** A way longer than this is not walked, metres; and so long it is looked for, ms. */
const LONG = 40, LOOK = 2500, THINK = 4, EVERY = 0.12, STUCK = 2.5, LEAPT = 3
/** The last steps, from the north gate of the Lamp to where one arrives in the Crown. Found by the same search as every way, which takes seconds for it: so it is kept, and a test walks it. */
const CLIMB: readonly Spot[] = [[0, 56, -12.1], [0, 56, -21.5], [0, 56, -25], [1.62, 56, -25.37], [3.87, 56.07, -25.12], [6.57, 56.47, -24.53], [10.33, 56.95, -23.2], [13.83, 57.42, -21.3], [17, 57.89, -18.88], [19.74, 58.36, -15.98], [22, 58.84, -12.7], [24.39, 59.54, -7.29], [25.07, 59.89, -3.77], [24.99, 60.25, -1.31], [24.14, 60.73, 2.54], [22.43, 61.2, 6.01], [20.06, 61.67, 8.93], [17.25, 62.14, 11.2], [14.24, 62.62, 12.82], [11.2, 63.09, 13.84], [8.3, 63.56, 14.38], [5.6, 64.03, 14.6], [4.12, 64.31, 14.65], [0.1, 64.82, 14.81], [0, 64.82, 14.5], [0, 64.82, 9.3], [0, 64.82, 8.6]].map(([x, y, z]) => ({ x, y, z }))
/** On the plate round the post to its north gate, and on up. Nothing stands on the plate, so this is not searched for either: from its south side that took longer than one may wait, and the visitor was set down in the Crown instead of walking. */
export function climbFrom(p: Spot): Spot[] { const a = Math.atan2(p.x, -p.z), n = Math.ceil(Math.abs(a) / 0.5), l: Spot[] = []; for (let k = 0; k <= n; k++) { const q = n ? a * (1 - k / n) : 0; l.push({ x: BOARD * Math.sin(q), y: CLIMB[0].y, z: -BOARD * Math.cos(q) }) } return [...l, ...CLIMB] }
const deg = (a: number) => (a * 180) / Math.PI

let ride: Ride | null = null, raf = 0, last = 0, off: (() => void) | null = null
let search: Pick<Generator<void, Route | null>, 'next'> | null = null, asked = 0, tries = 0, lead: Lead | null = null, next = 0, stuck = 0, was: Spot = { x: 0, y: 0, z: 0 }, goal: Spot = was, from: FloorId = 'mouth', side = 1, way: Way | null = null, climbs = false, left = false, /** whoever turns the view by hand keeps it so */ turned = false
const subs = new Set<() => void>()
const put = (r: Ride | null) => { ride = r; subs.forEach((f) => f()) }
export const riding = () => ride
export const useRide = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, riding, () => null)

const stopOf = (id: FloorId) => THE_GONG.stops.find((s) => s.id === id)
/** The floor of the gong for a floor: the Crown has no stop, and the last steps begin in the Lamp. */
export const stopFor = (id: FloorId): FloorId => (id === 'crown' ? 'lamp' : id)
/** Whether the gong leads to a floor at present. */
export const reaches = (id: FloorId) => { const s = stopOf(stopFor(id)); return OPEN[id] && !!s && !stopShut(s.y) && !(id === 'crown' && closed('dancer')) }
export const fades = () => { const p = getPrefs(); return p.fade ?? p.still }

/** Strikes for a floor. Without a ride, under the dark, whoever is on it comes along. False where it does not stop. */
export function strike(id: FloorId, fade: boolean): boolean {
  const e = current(), stop = stopOf(id); if (!e || !stop || stopShut(stop.y)) return false
  if (!fade || !onGong(e.visitor.pos)) return THE_GONG.send(id)
  tell({ k: 'gong', to: id }); cut(() => { const v = e.visitor, { x, z } = v.pos; THE_GONG.set(id); e.teleport(x, z, deg(v.yaw), deg(v.pitch), stop.y) }); return true
}

function end() { cancelAnimationFrame(raf); raf = 0; off?.(); off = null; search = null; lead = null; if (ride) put(null) }
/** Ends it. The gong itself carries out what it was told; `stays`: the feet stop too. */
export function endRide(stays = true) { const walks = ride && !['ride', 'dark'].includes(ride.step); end(); if (stays && walks) current()?.visitor.halt() }

function begin(to: FloorId | null, step: Step) {
  end(); const e = current()!, p = e.visitor.pos, c = e.canvas; was = { x: p.x, y: p.y, z: p.z }; stuck = next = 0; climbs = left = turned = false; way = new Way(e.visitor.body!.c)
  let at: [number, number] | null = null
  const own = () => { if (!ride || ride.step === 'dark') return; if (ride.step !== 'ride') endRide(false); else if (ride.to === 'crown') put({ to: 'lamp', step: 'ride' }) }
  const key = (ev: KeyboardEvent) => { const el = ev.target as HTMLElement | null; if (covered() || ev.ctrlKey || ev.metaKey || ev.altKey || /INPUT|TEXTAREA|SELECT/.test(el?.tagName ?? '')) return; if (ev.code === 'Escape') return endRide(); if (/^(Key[WASD]|Arrow\w+|Space)$/.test(ev.code) && !el?.closest?.('[data-ui]')) own() }
  const down = (ev: PointerEvent) => { at = [ev.clientX, ev.clientY] }, move = (ev: PointerEvent) => { if (get().held || (at && Math.hypot(ev.clientX - at[0], ev.clientY - at[1]) > 12)) turned = true }, up = (ev: PointerEvent) => { if (at && Math.hypot(ev.clientX - at[0], ev.clientY - at[1]) < 12) own(); at = null }
  window.addEventListener('keydown', key, true); c.addEventListener('pointerdown', down, true); c.addEventListener('pointerup', up, true); c.addEventListener('pointermove', move)
  off = () => { window.removeEventListener('keydown', key, true); c.removeEventListener('pointerdown', down, true); c.removeEventListener('pointerup', up, true); c.removeEventListener('pointermove', move) }
  put({ to, step }); last = performance.now(); raf = requestAnimationFrame(tick)
}
/** Under the ordinary cover onto the gong at a floor. */
function setOn(id: FloorId) { visitSpot(0, side * BOARD, side > 0 ? 0 : 180, 0, stopOf(id)!.y) }
function byDark() { search = null; lead = null; setOn(from); if (ride) put({ ...ride, step: 'dark' }) }
const board = () => { lead = null; stuck = 0; put({ ...ride!, step: 'board' }) }

/** To a floor of the map. `shut`: the gong does not lead there now; `here`: one is there already. */
export function rideTo(id: FloorId): 'gone' | 'here' | 'shut' {
  const e = current(); if (!e?.visitor.body) return 'shut'
  if (!reaches(id)) return 'shut'
  const p = e.visitor.pos, here = floorAt(p.x, p.z, p.y), aboard = onGong(p), stop = stopFor(id)
  if (id === here && (!aboard || THE_GONG.still)) { endRide(); return 'here' }
  if (getPage().guide) stopGuide()
  const air = !!getPage().aloft; if (!air) onFeet(); if (!getPrefs().rode) setPrefs({ rode: true })
  side = p.z < 0 || (id === 'crown' && Math.hypot(p.x, p.z) > LONG) ? -1 : 1; from = stopFor(here)
  if (id === 'crown') toast(tr().t('gong.toCrown'), 6000)
  if (fades()) { end(); if (id === 'crown') visitRoom('dancer'); else if (aboard && !air) strike(id, true); else { tell({ k: 'gong', to: id }); setOn(stop) } return 'gone' }
  if (aboard && !air) { if (here === stop && id === 'crown' && THE_GONG.still) { begin(id, 'climb'); return 'gone' } begin(id, 'ride'); THE_GONG.send(stop); return 'gone' }
  if (id === 'crown' && here === 'lamp') { begin(id, 'climb'); return 'gone' }
  begin(id, 'walk'); if (air || here === 'crown' || Math.abs(p.y - stopOf(from)!.y) > 1.2 || Math.hypot(p.x, p.z) > LONG + WAIT) byDark(); else THE_GONG.send(from)
  return 'gone'
}
/** Only onto it, for whoever is near: what the hint at the gate offers. */
export function stepOn() {
  const e = current(); if (!e?.visitor.body || onGong(e.visitor.pos)) return
  const p = e.visitor.pos, stop = THE_GONG.stops.find((s) => Math.abs(p.y - s.y) < 1.2); if (!stop) return
  if (getPage().guide) stopGuide(); onFeet(); side = p.z < 0 ? -1 : 1; from = stop.id as FloorId; begin(null, 'walk')
  if (fades() && Math.hypot(p.x, p.z) > WAIT + 3 || Math.hypot(p.x, p.z) > LONG + WAIT) byDark(); else THE_GONG.send(from)
}

/** Walks to a spot. True when there, false while on the way, null where no way leads there. */
function goTo(at: Spot, to: Spot, dt: number, most: number): boolean | null {
  const v = current()!.visitor
  if (!lead) {
    if (!search) { search = way!.search({ x: at.x, y: at.y, z: at.z }, to); asked = performance.now(); tries = 0 }
    const r = think(search, Math.max(THINK, dt * 250)); if (r === undefined) return ++tries > 30 && performance.now() - asked > LOOK ? null : false; search = null
    if (!r?.whole || lengthOf(at, r.path) > most || barred(at, r.path)) return null; lead = new Lead(way!, r.path); next = 0
  }
  if (by(at, lead.end, 0.35, MUSEUM)) { lead = null; return true }
  if ((next -= dt) <= 0) { next = EVERY; v.walkTo(goal = lead.next(at)) } face(at, goal, dt)
  return halted(at, dt) ? null : false
}
function halted(at: Spot, dt: number) {
  stuck += current()!.house.doors.stops ? 0 : dt; if (Math.hypot(at.x - was.x, at.z - was.z) > 0.25) { stuck = 0; was = { x: at.x, y: at.y, z: at.z } }
  return stuck > STUCK
}
/** The view turns to where one walks. */
function face(at: Spot, to: Spot, dt: number) { if (turned || Math.hypot(to.x - at.x, to.z - at.z) < 0.8) return; const v = current()!.visitor, d = Math.atan2(to.x - at.x, at.z - to.z) - v.yaw, q = 1 - Math.exp(-dt * 2); v.look(Math.atan2(Math.sin(d), Math.cos(d)) * q, -v.pitch * q) }

function tick(t: number) {
  raf = requestAnimationFrame(tick); const e = current(), r = ride, dt = Math.min(0.1, (t - last) / 1000); last = t
  if (!e || !r) return end()
  const s = get(), v = e.visitor, p = v.pos, page = getPage()
  if (r.step === 'dark') { if (page.guide || page.station) return end(); if (e.post.fade > 0.6 && e.fitToSee) { if (!onGong(p)) { if (left) return end(); return } was = { x: p.x, y: p.y, z: p.z }; arrive() } else left = true; return }
  if (s.phase !== 'walk' || page.station || page.guide || page.aloft || ((v.stick.x || v.stick.y) && r.step !== 'ride')) return endRide()
  if (Math.hypot(p.x - was.x, p.z - was.z) > LEAPT) return end() // set down elsewhere meanwhile
  const stop = stopOf(from)!, open = THE_GONG.isOpen(from) && e.house.pit.ready > 0.8, at = { x: p.x, y: p.y, z: p.z }
  if (r.step === 'walk' || r.step === 'wait') {
    if (THE_GONG.goal !== THE_GONG.stops.indexOf(stop)) THE_GONG.send(from)
    if (onGong(p)) return board()
    if (r.step === 'wait') { stuck = 0; was = at; if (open) board(); return }
    const there = goTo(at, { x: 0, y: stop.y, z: side * WAIT }, dt, LONG); if (there === null) return byDark()
    if (there || (open && Math.abs(p.x) < 0.9 && Math.hypot(p.x, p.z) < WAIT + 1.5)) { v.halt(); if (open) board(); else put({ ...r, step: 'wait' }) }
    return
  }
  if (r.step === 'board') {
    if (onGong(p) && Math.hypot(p.x, p.z) < BOARD + 0.5) { v.halt(); return arrive() }
    if (!open && !onGong(p)) return put({ ...r, step: 'wait' })
    if ((next -= dt) <= 0) { next = EVERY; v.walkTo({ x: 0, y: stop.y, z: side * BOARD }) } face(at, { x: 0, y: stop.y, z: 0 }, dt)
    if (halted(at, dt)) byDark(); return
  }
  if (r.step === 'ride') {
    was = at; if (!onGong(p)) return end(); if (!THE_GONG.still || THE_GONG.after !== null || THE_GONG.stops[THE_GONG.at]?.id !== stopFor(r.to!)) { if (THE_GONG.still && THE_GONG.after === null) end(); return }
    if (r.to === 'crown') { stuck = 0; return put({ to: 'crown', step: 'climb' }) } return end()
  }
  const up = (path: Spot[]) => { climbs = true; stuck = next = 0; lead = new Lead(way!, path); if (barred(at, path)) { endRide(); visitRoom('dancer') } }
  if (!climbs && !lead && onGong(p)) return up(climbFrom(at))
  const there = goTo(at, CLIMB[0], dt, LONG); if (there === null) { endRide(); visitRoom('dancer') } else if (there && climbs) endRide(); else if (there) up([...CLIMB])
}
/** On the gong: it is struck, or that was all. */
function arrive() { const to = ride?.to; if (!to) return end(); THE_GONG.send(stopFor(to)); lead = null; if (stopFor(to) === from) { stuck = 0; put(to === 'crown' ? { to, step: 'climb' } : ride); if (to !== 'crown') end(); return } put({ to, step: 'ride' }) }
