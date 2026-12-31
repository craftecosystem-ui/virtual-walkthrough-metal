import { setting } from '../sutradhar/lines'
import { MOMENTS, type MomentId } from '../world/moments'
import { openWare } from '../market/ask'
import { placesOf, plainId } from '../world/twins'
import { daylight, holdHour, shine } from './daylight'
import { Vector3 } from 'three'
import type { Engine } from '../engine/engine'
import { ARRIVAL, KEYS } from '../engine/film'
import * as FILM from '../content/film'
import { get, set, setWeather, subscribe, weatherOf, type Hour, type Weather } from '../engine/state'
import { HOURS_OPEN, OPEN, openHour, openSky } from '../sky/sun'
import type { Piece } from '../world/collection'
import { facesNear, oursAt } from '../world/ours'
import { MACHINE_BY_ID, thingOf, type Machine } from '../world/machines'
import { MUSEUM, parted, SLOT_BY_ID, STATION_BY_ID, ZONES, type Station, type ZoneId } from '../world/plan'
import { anyClosed, closed, machinesShown, pressOf, shutAt, skiesShown, stationShown, stationsShown, thingShown } from '../sutradhar/shown'
import { onView } from './content'
import { alongside, beside } from '../world/along'
import { beforeStation, beforeWork, readPose, written, type Pose } from '../world/before'
import { SITE } from '../../site'
import { getPrefs } from './prefs'
import type { Cue } from '../sound'
import { tr } from '../i18n'
import type { Guide } from '../tour/guide'
import type { PerchId } from '../aloft/perch'
import { coverOf, percent } from '../engine/cover'
import { LATEST, openWhenHere } from '../engine/opening'
import { lastByte } from '../engine/again'
import { line } from '../engine/line'
import { Patience } from '../engine/without'
import { tapSpent } from './tap'

let engine: Engine | null = null
export const current = () => engine
export const filmEnd = () => KEYS[KEYS.length - 1].t
export const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
export const ARRIVED = (FILM as { ARRIVED?: number }).ARRIVED ?? 24

export type Sheet = 'menu' | 'live' | 'trail' | 'staff' | 'map' | 'works' | 'todo' | 'passport' | 'book' | 'account' | 'options' | null
/** The end of what plays now. */
export const playEnd = () => (page.film === 'arrival' ? ARRIVED : filmEnd())
export interface Shot { stage: 'preparing' | 'tracing' | 'stopping' | 'done'; k: number; url: string; room: string; name: string }
export interface Card { url: string; name: string; title: string; link: string; blob: Blob }
export interface Page { sheet: Sheet; film: 'arrival' | 'tour' | null; paused: boolean; toast: string; photo: Shot | null; near: string | null; station: string | null; card: Card | null; shoot: boolean; kept: boolean; guide: Guide | null; closer: boolean; view: string | null; live: { k: number } | null; /** The place in the air one has been lifted to (src/metal/aloft). */ aloft: PerchId | null }
let page: Page = { aloft: null, view: null, live: null, closer: false, guide: null, shoot: false, kept: false, sheet: null, film: null, paused: false, toast: '', photo: null, near: null, station: null, card: null }
export const modal = (s: Sheet) => s === 'map' || s === 'options' || s === 'account'
export const covered = () => modal(page.sheet) || !!(page.photo || page.card)
const subs = new Set<() => void>()
export const getPage = () => page
export const onPage = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export function setPage(p: Partial<Page>) { page = { ...page, ...p }; subs.forEach((f) => f()) }
let toastT = 0
export function toast(t: string, ms = 3200) { window.clearTimeout(toastT); setPage({ toast: t }); toastT = window.setTimeout(() => setPage({ toast: '' }), ms) }

let noise: ((c: Cue) => void) | null = null
export const onCue = (f: ((c: Cue) => void) | null) => { noise = f }
export const cue = (c: Cue) => { if (getPrefs().sound) noise?.(c) }

let idle = 0
/** Whoever comes by a link to a place, or wants no movement, sees no film. */
const linked = (l = readLink()) => getPrefs().still || !!(l.at || l.piece || l.zone || l.station)
export function attach(e: Engine) {
  engine = e; e.films = !linked(); e.visitor.onStation = openStation; e.visitor.onWare = openWare; e.visitor.onBeside = () => { if (page.shoot || tapSpent()) return; if (page.sheet) setPage({ sheet: null }); else closePiece() }
  const step = e.film.update.bind(e.film); let clock = 0, line = -1, stood = -1; e.film.dips = cut
  const saidAt = (t: number) => { let at = 0; for (const k of KEYS) if (k.say && k.t <= t) at = k.t; return at }
  e.film.update = (dt) => {
    if (get().phase === 'loading') return step(0)
    if (get().phase === 'ready') { idle += dt; e.film.t = 1.6 - 1.6 * Math.cos(idle * 0.09); return step(0) }
    if (page.paused) return step(0)
    if (!get().still) { clock = e.film.t; return step(dt) }
    /* whoever wants no movement sees the film as pictures, one for each line, and each comes under the dark */ if (e.film.tour) { if (e.hidden || e.post.fade < 1) return step(0); if (e.film.t !== stood) { clock = stood = e.film.t; line = saidAt(clock) } clock += dt; if (clock >= e.film.end) return cut(() => e.film.leave()); const at = saidAt(clock); if (at !== line) { line = at; stood = at; e.film.go(at) } return step(0) }
    if (Math.abs(clock - e.film.t) > 14) clock = e.film.t
    clock += dt; if (clock >= e.film.end) { e.film.t = e.film.end; return step(0) }
    let at = 0; for (const k of ARRIVAL) if (k.say && k.t <= clock) at = k.t
    e.film.t = at; step(0)
  }
  let was = get()
  const off = subscribe(() => { const s = get(); if (s.open !== was.open) { cue(s.open ? 'inspect-open' : 'inspect-close'); if (s.open && pressOf(s.open) === 'closer') setPage({ closer: true }) }
     /* a panel that was open gives way to the work that opens; one opened over the work stays */ if (s.open && s.open !== was.open && page.sheet && !modal(page.sheet)) setPage({ sheet: null })
     if (page.closer && s.phase !== 'inspect') setPage({ closer: false }); if (page.aloft && s.phase !== 'walk') land(); if (s.hour !== was.hour && s.phase !== 'loading') cue('hour'); was = s; if (e.film.hours && !e.film.playing) { e.film.hours = false; shine() } if (page.film && get().phase !== 'film') { setPage({ film: null, paused: false }); queueMicrotask(() => { /* a film that has ended sets one down without a cover: it falls at once where the hall is not here */ if (e === engine && !e.film.playing && e.post.fade > 0 && e.lacksHall.length) { e.post.fade = 0; cut(() => {}) } }) } })
  return () => { off(); shutter?.abort(); closePhoto(); cancelAnimationFrame(fading); pending = null; dark = 0; before = null; if (engine === e) engine = null; setPage({ aloft: null, view: null, live: null, closer: false, guide: null, shoot: false, film: null, sheet: null, paused: false, station: null, near: null }) }
}
/** The museum lies behind the home page, which opens its door once the great Bell, the first thing the film shows, is here; `then`: what a link asks for after that. */
export function backdrop(then?: () => void) {
  const e = engine; if (!e) return; e.film.play(); set({ phase: 'loading' }); e.start(); const l = readLink(), limit = new Patience(LATEST)
  openWhenHere({ linked: linked(l), here: () => !!e.arrived || get().eager /* no film: in under the cover, which waits for the hall */, share: () => e.house.airShare, ended: (k) => limit.ended(true, 'the great Bell', k, lastByte(), performance.now()), alive: () => e === engine, tell: (progress) => set({ progress }), open: () => { set({ progress: 1, phase: 'ready' }); then?.() }, next: (f) => void requestAnimationFrame(f) })
}

let fading = 0, began = 0, dark = 0, pending: (() => void) | null = null, before: Pose | null = null
const brought = () => { dark = 0; if (get().bringing || get().share !== null) set({ offers: false, bringing: false, behind: null, share: null, slow: false, stalled: false, fails: false }) }
export function cut(change: () => void) {
  const e = engine; if (!e) return
  shutter?.abort()
  /* “Enter without waiting” was said of that one hall: the next one comes whole again */ if (get().eager && !get().bringing && !pending && !dark && (get().phase === 'walk' || get().phase === 'inspect')) set({ eager: false })
  if (!pending && !dark) { const v = e.visitor; before = (get().phase === 'walk' || get().phase === 'inspect') && !e.film.playing ? (e.fitToSee ? [v.pos.x, v.pos.z, (v.yaw * 180) / Math.PI, (v.pitch * 180) / Math.PI, v.pos.y] : e.stoodWhole /* it was dark already: back to the last place that was seen */) : null }
  // in a tab that is not seen nothing is drawn: the change comes at once, and the cover lies over it when the tab is seen again
  if (document.hidden) { cancelAnimationFrame(fading); pending = null; change(); if (e.fitToSee) { brought(); e.post.fade = 1; return } dark = performance.now(); began = dark - 240; e.post.fade = 0; fading = requestAnimationFrame(lift(e)); return }
  if (pending) { pending = change; return }
  cancelAnimationFrame(fading); pending = change; began = performance.now() - (1 - e.post.fade) * 240
  lift(e)()
}
function lift(e: Engine) {
  const run = () => {
    const t = (performance.now() - began) / 240
    if (t >= 1 && pending) { const f = pending; pending = null; e.post.fade = 0 /* the change comes in the dark, and is told so */; f(); dark = performance.now(); /* another place was chosen under the cover: its name stands there at once, and its own number begins */ if (get().bringing) set({ behind: null, awaited: e.awaited, share: 0, slow: false, offers: false, stalled: false, fails: false }) }
    if (t >= 1 && dark) {
      const c = coverOf(e.fitToSee, performance.now() - dark, e.coverEnded())
      if (c.stays && e === engine) { e.post.fade = 0; began = performance.now() - 240; if (c.says || (c.stays && e.lacksHall.length > 0) /* without the hall itself the dark is long: the words stand in its first picture */) { const s = get(), share = percent(e.share, s.bringing ? s.share : 0); const slow = c.tells || e.coverHeld, fails = e.coverHeld && e.house.refused, awaited = e.awaited; if (!s.bringing || s.awaited !== awaited || s.share !== share || s.slow !== slow || s.offers !== c.offers || s.stalled !== e.coverHeld || s.fails !== fails) set({ bringing: true, behind: null, awaited, share, slow, offers: c.offers, stalled: e.coverHeld, fails }) } fading = requestAnimationFrame(run); return }
      brought()
    }
    e.post.fade = t < 1 ? 1 - t : Math.min(1, t - 1)
    if (t < 2) fading = requestAnimationFrame(run); else e.post.fade = 1
  }
  return run
}
/** Whether there is a place to go back to from under the cover. Who came by a link has none and is taken to the entrance. */
export const canGoBack = () => (dark ? before : engine?.stoodWhole) != null
/** From under the cover back to where the visitor was. That room was whole; should it have gone meanwhile, the cover waits for it too. */
export function goBack() { const e = engine; if (!e || (!dark && !e.stoodWhole && !get().slow /* the button stands there: “To the entrance” */)) return; const at = dark ? before : e.stoodWhole; cut(() => { walk(); if (at) e.teleport(...at); else goRoom('link') }) }
function travel(change: () => void, then?: () => void) { if (!engine) return; cut(() => { walk(); change(); then?.() }); requestAnimationFrame(handsFree) }
/** The keys belong to the museum again: true when the 3D view has them. Not while a sheet, a card or the opening page has them. */
export function toView() { const c = engine?.gl.domElement; if (!c || get().phase !== 'walk' || covered()) return false; c.focus({ preventScroll: true }); return true }
/** After a jump from the small map or the toolbar by keyboard the focus stayed there: arrows neither turned nor walked, and Enter jumped again. */
const handsFree = () => { if (document.activeElement?.closest('.ui-map, .ui-hud__actions')) toView() }

/** Down from the air, wherever one goes next. */
function land() { const e = engine; if (page.aloft) setPage({ aloft: null }); if (e?.flight) { e.flight = null; e.rig = null; e.post.snap = true } }
function walk() { const e = engine!; land(); if (page.station) setPage({ station: null }); if (e.film.playing) e.film.stop(); if (get().phase === 'inspect') e.closePiece(); set({ phase: 'walk', caption: '' }) }

/** On one's own feet in a room, with every panel, work and film closed. */
export function onFeet() { if (!engine) return; walk(); setPage({ sheet: null, shoot: false }) }

export interface Link { piece?: string; station?: string; zone?: ZoneId; at?: Pose; hour?: Hour; sky?: Weather }
export function readLink(): Link {
  const out: Link = {}, q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#\/?/, ''))
  const id = h.get('object') ?? h.get('piece') ?? q.get('piece'), z = h.get('zone') ?? q.get('room'), hr = q.get('hour')
  if (id && MACHINE_BY_ID[id]) out.station = id; else if (id) out.piece = id
  const act = h.get('do'); if (act && STATION_BY_ID[act]) out.station = act
  if (z && ZONES.some((k) => k.id === z)) out.zone = z as ZoneId
  if (hr === 'day' || hr === 'gold' || hr === 'night') out.hour = openHour(hr)
  const sky = q.get('sky'); if (sky === 'rain' || sky === 'storm') { const open = openSky(sky, skiesShown()); if (open !== 'clear') out.sky = open }
  const at = (q.get('at') ?? '').split(',').map(Number)
  if (!out.piece && !out.zone && !out.station) out.at = readPose(at) ?? undefined
  // into a room that is closed, or to what is not offered now, no link leads
  if (out.station && !thingShown(out.station)) delete out.station
  if (anyClosed()) {
    if (out.zone && closed(out.zone)) delete out.zone
    if (out.at && shutAt(out.at[0], out.at[1], out.at[4])) delete out.at
    const p = out.piece && get().pieces.find((q) => q.id === out.piece); if (p && placesOf(p, get().pieces).every((s) => closed(s.zone))) delete out.piece
  }
  return out
}
export function enter({ arrival = true }: { arrival?: boolean } = {}) {
  const e = engine; if (!e) return
  const l = readLink(); if (l.hour) holdHour(l.hour); const sky = l.sky ?? openSky(setting('sky', 'weather'), skiesShown()); if (sky !== 'clear') setWeather(sky)
  if (l.at || l.piece || l.zone || l.station) return cut(() => { walk(); if (l.at) e.teleport(...l.at); else if (l.piece && get().pieces.some((p) => p.id === l.piece)) { standBefore(l.piece); e.openPiece(l.piece) } else if (l.station) { standAt(l.station); if (MACHINE_BY_ID[l.station]) openStation(l.station) } else goRoom(l.zone ?? 'link') })
  if (!arrival || getPrefs().still || !e.arrived) return cut(() => { walk(); goRoom('link') })
  setPage({ film: 'arrival', paused: false }); e.film.play(Math.min(e.film.t, 4), ARRIVED)
}
/** “Enter without waiting”, pressed once: from now on a cover waits for the hall alone. On the opening page it takes the visitor in as soon as the museum stands. */
export function hurry() { if (get().eager) return; line.few = true; set({ eager: true }); if (get().phase === 'ready') enter({ arrival: false }) }
export function playFilm() { const e = engine; if (!e) return; if (get().phase === 'ready' && !e.arrived) return enter({ arrival: false }) /* the home page gave up waiting for the great Bell: no film shows a plain dark one */; cut(() => { walk(); setPage({ film: 'tour', paused: false, sheet: null }); e.film.show() }) }
export function relive(id: MomentId) {
  const e = engine, m = MOMENTS.find((q) => q.id === id); if (!e || !m) return
  setPage({ sheet: null })
  if (id === 'arrival' && !getPrefs().still) return cut(() => { walk(); holdHour(m.hour); setPage({ film: 'arrival', paused: false }); e.film.hours = false; e.film.play(0, ARRIVED) })
  travel(() => { holdHour(m.hour); if (m.at) e.teleport(...m.at); else goRoom('link') })
}
export function playFrom(t: number) { const e = engine; if (!e) return; cut(() => { walk(); setPage({ film: 'tour', paused: false, sheet: null }); e.film.show(Math.max(0, Math.min(t, filmEnd() - 1))) }) }
export function leaveFilm() { const e = engine; if (!e?.film.playing) return; const arrival = page.film === 'arrival'; cut(() => { if (arrival) { walk(); goRoom('link') } else e.film.leave() }) }
export function seekFilm(k: number) { if (engine?.film.playing && engine.film.tour) engine.film.go(k * filmEnd()) }

function goRoom(z: ZoneId) { engine!.visitor.goTo(z) }
/** “The Treasury: closed at the moment”. True when it is. */
export function shut(z: ZoneId): boolean { if (!closed(z)) return false; toast(tr().t('room.closed', { room: tr().room(z).name })); return true }
export function visitRoom(z: ZoneId) { if (shut(z)) return; travel(() => goRoom(z)); setPage({ sheet: null }) }
export function visitSpot(...at: Pose) { travel(() => engine?.teleport(...at)); setPage({ sheet: null }) }

/** Of a work that stands in two rooms, the one that is open. */
function placeOf(id: string) { const p = get().pieces.find((x) => x.id === id), at = p && placesOf(p, get().pieces); return at && (at.find((q) => !closed(q.zone)) ?? at[0]) }
export function standBefore(id: string) {
  const p = get().pieces.find((x) => x.id === id), s = placeOf(id); if (p && s) face(beforeWork(engine!.obstacles(), s, engine!.placed.get(id)?.tall ?? p.height, p.front), s.zone)
}
function standAt(id: string) { const s = thingOf(id); if (s) face(beforeStation(engine!.obstacles(), id), s.zone) }
function face(at: Pose | null, zone: ZoneId) { if (at) engine!.teleport(...at); else goRoom(zone) }
export function visitPiece(id: string, open = false) { const s = placeOf(id); if (s && shut(s.zone)) return; travel(() => standBefore(id), open ? () => engine?.openPiece(id) : undefined); setPage({ sheet: null }) }
let jumped = 0
export function walkWith(to: { x: number; y: number; z: number }) {
  const e = engine, now = performance.now(); if (!e || get().phase !== 'walk' || covered() || page.station || page.guide) return
  const v = e.visitor.pos, obs = e.obstacles(), step = alongside(v, to, obs, MUSEUM); if (step === 'here') return
  if (step) return e.visitor.walkTo(step)
  if (now - jumped < 4000) return
  const at = beside(to, obs, MUSEUM); if (at) { jumped = now; return cut(() => { walk(); e.teleport(...at) }) }
}
export function visitStation(id: string) { const s = STATION_BY_ID[id]; if ((s && shut(s.zone)) || !stationShown(id)) return; travel(() => standAt(id)); setPage({ sheet: null }) }
/** Before a machine of ours, with its words open: as `visitPiece` does it for a work. */
export function visitMachine(id: string) { const s = MACHINE_BY_ID[id]; if (!s || shut(s.zone) || !thingShown(id)) return; travel(() => standAt(id), () => openStation(id)); setPage({ sheet: null }) }
/** The machines before and after it in the same room. */
export function besideMachine(id: string): [Machine, Machine] | null { const room = machinesShown().filter((m) => m.room === MACHINE_BY_ID[id]?.room), i = room.findIndex((m) => m.id === id), n = room.length; return n < 2 || i < 0 ? null : [room[(i + n - 1) % n], room[(i + 1) % n]] }
export function openPiece(id: string) { if (pressOf(id) === 'none') return; setPage({ station: null }); engine?.visitor.approach(id) }

const REACH = 2.4
export function stationHere(): Station | Machine | null {
  const e = engine; if (!e || get().phase !== 'walk') return null
  const { pos, yaw } = e.visitor; let best: Station | Machine | null = null, d0 = 1e9
  for (const s of [...stationsShown(), ...machinesShown()]) { const dx = s.x - pos.x, dz = s.z - pos.z, d = Math.hypot(dx, dz); if (d < s.r + REACH && d < d0 && s.zone === get().zone && !parted(pos, s) && (dx * Math.sin(yaw) - dz * Math.cos(yaw)) / d > 0.35) { best = s; d0 = d } }
  return best
}
/** The thing made for this museum that the visitor stands before, if the pointer is on no work. */
export function oursHere() {
  const e = engine; if (!e || get().phase !== 'walk' || e.visitor.over) return null
  const { pos, yaw } = e.visitor, o = oursAt(pos, yaw, (room) => e.house.shows(room)), id = get().near, s = o?.among && id ? e.stood(id)?.slot : null
  return !o || (s && s.zone === get().zone && facesNear(pos, yaw, s)) ? null : o.says
}
export const stationAway = (s: Station | Machine) => { const p = engine?.visitor.pos; return p ? Math.hypot(s.x - p.x, s.z - p.z) - s.r : 1e9 }
export function nearest(): { station: string } | { piece: string } | null {
  const w = get().near, over = engine?.visitor.aim, st = page.near ? thingOf(page.near) : null, p = w ? get().pieces.find((x) => x.id === w && !x.held) : null, v = engine?.visitor.pos
  if (over?.k === 'station' && over.id === page.near) return { station: over.id }
  if (!st || (p && over?.k === 'work' && over.id === p.id)) return p ? { piece: p.id } : null
  const s = p && engine?.stood(p.id)?.slot; if (!p || !s || !v) return { station: st.id }
  return Math.hypot(s.x - v.x, s.z - v.z) - s.r < stationAway(st) ? { piece: p.id } : { station: st.id }
}
export function openStation(id: string) { if (thingOf(id) && thingShown(id) && get().phase === 'walk') { cue('inspect-open'); setPage({ station: id, sheet: null }) } }
export function closeStation() { if (page.station) { cue('inspect-close'); setPage({ station: null }) } }
let turning = 0
export function turnTo(x: number, z: number, pitch = -0.12) {
  const e = engine; if (!e) return
  cancelAnimationFrame(turning); const v = e.visitor, y0 = v.yaw, p0 = v.pitch; let d = (Math.atan2(x - v.pos.x, -(z - v.pos.z)) - y0) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2
  if (get().still) { v.yaw = y0 + d; v.pitch = pitch; return }
  const t0 = performance.now(), run = () => { const k = Math.min(1, (performance.now() - t0) / 700), q = k * k * (3 - 2 * k); if (get().phase !== 'walk') return; v.yaw = y0 + d * q; v.pitch = p0 + (pitch - p0) * q; if (k < 1) turning = requestAnimationFrame(run) }
  run()
}
export const stopTurning = () => cancelAnimationFrame(turning)
export function lookClosely() { const id = get().near; if (!id || !engine) return; setPage({ sheet: null, station: null }); engine.openPiece(id); setPage({ closer: true }) }
export function closePiece() { engine?.closePiece() }
export function neighbours(id: string): [Piece, Piece] | null {
  const all = onView(get().pieces), p = all.find((x) => x.id === id); if (!p) return null
  const z = engine?.stood(id)?.slot.zone ?? SLOT_BY_ID[p.slot].zone, room = all.filter((x) => placesOf(x, all).some((s) => s.zone === z)), i = room.indexOf(p)
  return room.length < 2 ? null : [room[(i + room.length - 1) % room.length], room[(i + 1) % room.length]]
}
export function setHour(h: Hour) { if (HOURS_OPEN && OPEN.includes(h)) holdHour(h) }

export const detailComing = (id: string) => { const e = engine, q = e?.stood(id); return !!q && !q.full }

const eye = new Vector3(), dir = new Vector3()
export function facing(): string | null {
  const e = engine, c = e?.visitor.body?.c; if (!e || !c || get().phase !== 'walk') return null
  const v = e.visitor, fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw); let best: string | null = null, score = Infinity
  for (const q of e.placed.values()) {
    if (q.slot.zone !== get().zone || pressOf(plainId(q.piece.id)) === 'none') continue
    const dx = q.slot.x - v.pos.x, dz = q.slot.z - v.pos.z, d = Math.hypot(dx, dz), gap = d - q.radius; if (gap > 3.4 || d < 0.2) continue
    const ahead = (dx * fx + dz * fz) / d; if (ahead < 0.55) continue
    const k = Math.max(0.2, gap) * (2 - ahead); if (k >= score) continue
    eye.set(v.pos.x, v.pos.y + 1.66, v.pos.z); dir.copy(q.mid).sub(eye); const l = dir.length(); if (c.cast(eye, dir.divideScalar(l), Math.max(0.1, l - q.radius - 0.2)) !== Infinity) continue
    score = k; best = plainId(q.piece.id)
  }
  return best
}

export const save = (b: Blob, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }
export function saveView(sign?: (c: HTMLCanvasElement) => Promise<HTMLCanvasElement>) {
  const e = engine; if (!e || page.photo) return
  const m = e.visitor.marks; if (m) { m.veiled = true; m.update(0) } e.frame(1e-4); const s = get(), done = (b: Blob | null) => { if (b) { save(b, `${SITE.fileStem}-${s.open ?? s.zone}.jpg`); toast(tr().t('photo.saved')) } else toast(tr().t('photo.unsaved')) }, blob = (c: HTMLCanvasElement) => c.toBlob(done, 'image/jpeg', 0.94)
  if (sign) void sign(e.canvas).then(blob, () => done(null)); else blob(e.canvas)
  dispatchEvent(new Event('stone-shot')); if (m) m.veiled = false
}
let shutter: AbortController | null = null, taken: Blob | null = null
export const canPhotograph = () => false
export async function photograph() {
  const e = engine; if (!e || page.photo || pending) return
  if (!canPhotograph() || get().phase !== 'walk') return saveView()
  const stop = (shutter = new AbortController()), zone = get().zone, room = tr().room(zone).name
  setPage({ sheet: null, photo: { stage: 'preparing', k: 0, url: '', room, name: `${SITE.fileStem}-${zone}.png` } })
  const m = e.visitor.marks; e.visitor.halt(); m?.clear()
  try {
    const b = await e.photograph({ signal: stop.signal, type: 'image/png', onProgress: (k) => { const now = getPage().photo; if (k > 0 && now && !stop.signal.aborted) setPage({ photo: { ...now, stage: 'tracing', k } }) } })
    const now = getPage().photo
    if (stop.signal.aborted || engine !== e || !now) { if (engine === e) closePhoto(); return }
    taken = b; setPage({ photo: { ...now, stage: 'done', k: 1, url: URL.createObjectURL(b) } })
  } catch (x) {
    if (engine !== e) return
    closePhoto()
    const why = x instanceof Error ? x.message : String(x)
    if (stop.signal.aborted) return
    if (why === 'cancelled') toast(tr().t('photo.resized'))
    else { console.warn('photograph', x); toast(tr().t('photo.failed', { why })) }
  } finally { if (shutter === stop) shutter = null }
}
export function stopPhoto() { if (!shutter || !page.photo) return; shutter.abort(); setPage({ photo: { ...page.photo, stage: 'stopping' } }) }
export function closePhoto() { if (page.photo?.url) URL.revokeObjectURL(page.photo.url); taken = null; if (page.photo) setPage({ photo: null }) }
export function downloadPhoto() { if (taken && page.photo) save(taken, page.photo.name) }
export function hereLink(): string {
  const e = engine; if (!e) return location.href
  const s = get(), v = e.visitor, deg = (r: number) => Math.round((r * 180) / Math.PI), u = new URL('/gallery', location.origin)
  if (!daylight().live) u.searchParams.set('hour', s.hour)
  if (s.rain) u.searchParams.set('sky', weatherOf(s))
  if (s.open) u.hash = `object=${encodeURIComponent(s.open)}`; else if (page.station && MACHINE_BY_ID[page.station]) u.hash = `object=${encodeURIComponent(page.station)}`; else u.searchParams.set('at', written([v.pos.x, v.pos.z, ((deg(v.yaw) % 360) + 360) % 360, deg(v.pitch), v.pos.y]).map((n, i) => (i === 2 || i === 3 ? n : n.toFixed(1))).join(','))
  return u.href
}
export async function copyLink(href = hereLink()) { try { await navigator.clipboard.writeText(href); toast(tr().t('link.copied')) } catch { toast(href) } }
