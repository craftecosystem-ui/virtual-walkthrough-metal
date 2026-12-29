import { useSyncExternalStore } from 'react'
import type { Engine } from '../engine/engine'
import type { Hour } from '../engine/state'
import { placeOf, type Place } from '../sky/place'
import { placeSet } from '../sutradhar/shown'
import { atHour, hourAt, HOURS_OPEN, hoursOf, lightAt, openHour, sunHeight } from '../sky/sun'

export interface Daylight { live: boolean; hours: number; fixed: Hour | null; place: Place }
const KEY = 'metal.place'
/** Where the sun of the dial stands while an hour is held. */
const AT: Record<Hour, number> = { day: 13, gold: 17.25, night: 21.5 }
let engine: Engine | null = null, tick: ReturnType<typeof setInterval> | 0 = 0
let state: Daylight = { live: true, hours: 12, fixed: null, place: { lat: 23, lon: 88, name: '' } }
const subs = new Set<() => void>(), put = (p: Partial<Daylight>) => { state = { ...state, ...p }; engine?.heavens.at(state.hours, state.fixed ? state.fixed !== 'night' : height() > -0.83, state.live ? new Date() : atHour(new Date(), state.hours), state.place.lon); subs.forEach((f) => f()) }
export const useDaylight = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => state, () => state)
export const daylight = () => state
const height = () => sunHeight(state.live ? new Date() : atHour(new Date(), state.hours), state.place.lat, state.place.lon)
export function shine(slow = true) { if (!engine) return; if (!HOURS_OPEN) return engine.setHour('gold'); if (state.fixed) return engine.setHour(openHour(state.fixed)); const h = height(); engine.shine(lightAt(h), hourAt(h), slow) }
export function bringBack(was: Pick<Daylight, 'live' | 'fixed' | 'hours'>) { put({ live: was.live, fixed: was.fixed, hours: was.live ? hoursOf(new Date()) : was.hours }) }
export function openDaylight(e: Engine, fixed: Hour | null | 'keep') {
  engine = e; let place = placeOf()
  try { const p = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Place | null; if (p && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180) place = { lat: p.lat, lon: p.lon, name: '', exact: true } } catch { }
  place = placeSet() ?? place
  put(fixed === 'keep' ? { place } : { live: !fixed, fixed, hours: fixed ? AT[fixed] : hoursOf(new Date()), place }); shine(false)
  clearInterval(tick); tick = setInterval(() => { if (state.live && !e.film.hours) { put({ hours: hoursOf(new Date()) }); shine(false) } }, 20000)
  return () => { clearInterval(tick); if (engine === e) engine = null }
}
export function recall(was: Daylight) { put(was.live ? { live: true, fixed: null, hours: hoursOf(new Date()) } : { live: false, fixed: was.fixed, hours: was.hours }); shine() }
export function followClock() { put({ live: true, fixed: null, hours: hoursOf(new Date()) }); shine() }
export function holdHour(h: Hour) { put({ live: false, fixed: h, hours: AT[h] }); shine() }
export function holdTime(hours: number) { put({ live: false, fixed: null, hours: Math.min(23.98, Math.max(0, hours)) }); shine(false) }
export const canLocate = () => typeof navigator !== 'undefined' && !!navigator.geolocation && window.isSecureContext
export const locate = () => new Promise<boolean>((done) => navigator.geolocation.getCurrentPosition((g) => {
  const r = (x: number) => Math.round(x * 10) / 10, place = { lat: r(g.coords.latitude), lon: r(g.coords.longitude), name: '', exact: true }
  try { localStorage.setItem(KEY, JSON.stringify({ lat: place.lat, lon: place.lon })) } catch { }
  put({ place }); shine(); done(true) }, () => done(false), { maximumAge: 3600000, timeout: 12000 }))
export function forgetPlace() { try { localStorage.removeItem(KEY) } catch { } put({ place: placeSet() ?? placeOf() }); shine() }
