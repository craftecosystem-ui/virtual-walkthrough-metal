import type { Engine } from '../engine/engine'
import { tell } from '../engine/events'
import { get, set } from '../engine/state'
import { tr } from '../i18n'
import { anyClosed, shutAt, stopShut } from '../sutradhar/shown'
import { MUSEUM, THE_GONG } from '../world/plan'
import { Way, type Route, type Spot } from '../world/way'
import { getPrefs } from '../ui/prefs'
import { current, covered, cut, getPage, setPage } from '../ui/session'
import { readOut } from '../ui/voice'
import { by, Lead, think } from './lead'
import { keepStop } from './long'
import { lookAt, placesFor, recordingAt, staying, stopsOf, wordsAt, type Place } from './stops'

export interface Guide { i: number; n: number; stage: 'walk' | 'look' | 'done'; held: 'asked' | 'strayed' | null; place: Place; stay: number; hush: boolean }
const THINK = 4, EVERY = 0.12, THERE = 0.3, DRIFT = 0.6, ARRIVED = 2.2, GROUND = 'mouth'
type Search = Pick<Generator<void, Route | null>, 'next'>
const around = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), RAD = Math.PI / 180

let places: Place[] = [], /** the walk one is on, or was on last; null: the museum's own */ walk: readonly string[] | null = null, raf = 0, last = 0, way: Way | null = null, search: Search | null = null, lead: Lead | null = null, /** the way to the next stop, looked for while one stands at this one */ ahead: { i: number; from: Spot; run: Search; route?: Route | null } | null = null, asked = 0, stuck = 0, tries = 0, seen: Spot = { x: 0, y: 0, z: 0 }
let jumping = false, goal: Spot | null = null, turned = false, spent = 0, up = 0, dealt = false, hush: (() => void) | null = null, talking = false, said = -1, off: (() => void) | null = null, stood = { x: 0, z: 0 }

const put = (g: Partial<Guide>) => { const was = getPage().guide; if (was) setPage({ guide: { ...was, ...g } }) }
const quiet = () => { hush?.(); hush = null; talking = false }
const drop = () => { search = null; lead = null; goal = null }
const gongAt = () => (THE_GONG.still ? (THE_GONG.stops[THE_GONG.at]?.id ?? null) : null)
const fades = () => getPrefs().fade ?? get().still
export const guiding = () => !!getPage().guide

/** The same walk from its beginning. */
export const againGuide = () => startGuide(0, walk, long)
let /** the long tour, whose stop is kept for another day */ long = false
export function startGuide(from = 0, lines: readonly string[] | null = null, whole = false) {
  const e = current(); if (!e?.visitor.body) return
  stopGuide(); walk = lines; long = whole; places = placesFor(get().pieces, lines ? stopsOf(lines, get().pieces, e.obstacles()) : undefined); if (!places.length) return
  way = new Way(e.visitor.body.c); ahead = null
  const i = Math.max(0, Math.min(places.length - 1, from)), begin = () => {
    setPage({ sheet: null, station: null, guide: { i, n: places.length, stage: 'walk', held: null, place: places[i], stay: 9, hush: false } })
    const c = e.canvas, touch = () => { turned = true }, move = (ev: PointerEvent) => { if (get().held && Math.hypot(ev.movementX, ev.movementY) > 3) turned = true }, key = (ev: KeyboardEvent) => { if (/^Arrow(Left|Right)$/.test(ev.code)) turned = true }
    c.addEventListener('pointerdown', touch); c.addEventListener('pointermove', move); window.addEventListener('keydown', key)
    off = () => { c.removeEventListener('pointerdown', touch); c.removeEventListener('pointermove', move); window.removeEventListener('keydown', key) }
    last = performance.now(); raf = requestAnimationFrame(tick)
  }
  cut(() => { if (e.film.playing) e.film.stop(); if (get().phase === 'inspect') e.closePiece(); set({ phase: 'walk', caption: '' }); e.teleport(...places[i].pose); begin(); arrive() })
}
export function stopGuide() { cancelAnimationFrame(raf); raf = 0; off?.(); off = null; quiet(); const v = current()?.visitor; if (guiding() && getPage().guide!.stage === 'walk' && get().phase === 'walk') v?.halt(); drop(); jumping = false; if (guiding()) setPage({ guide: null }) }

function to(i: number, now = false) {
  const e = current(), p = places[i]; if (!e || !p) return
  quiet(); drop(); if (get().phase === 'inspect') e.closePiece(); setPage({ station: null }); put({ i, place: p, stage: 'walk', held: null, hush: false }); tries = stuck = 0
  const aboard = THE_GONG.aboard(e.visitor.pos)
  if (p.stop.ride) return aboard && gongAt() === GROUND ? arrive() : jump(p)
  if (now || get().still || (aboard && !THE_GONG.still)) return jump(p)
  if (p.pose[4] < 1 && !aboard && THE_GONG.still && gongAt() !== GROUND) THE_GONG.send(GROUND)
  look(e, p)
}
const foot = (p: Place): Spot => ({ x: p.pose[0], y: p.pose[4], z: p.pose[1] })
/** Whether a way leads through a room that is closed: then one is set down at the stop instead. */
export function barred(from: Spot, path: readonly Spot[]): boolean {
  if (!anyClosed()) return false
  return path.some((b, i) => { const a = i ? path[i - 1] : from, n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5) || 1; for (let k = 1; k <= n; k++) if (shutAt(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n, a.y + ((b.y - a.y) * k) / n)) return true; return false })
}
function look(e: Engine, p: Place) {
  const b = e.visitor.body!.p, a = ahead; seen = { x: b.x, y: b.y, z: b.z }; ahead = null
  search = a && places[a.i] === p && by(seen, a.from, THERE, MUSEUM) ? (a.route !== undefined ? known(a.route) : a.run) : way!.search(seen, foot(p))
}
const known = (value: Route | null): Search => ({ next: () => ({ done: true, value }) })
function foresee(e: Engine, g: Guide) {
  const p = places[g.i + 1]; if (!p || p.stop.ride || get().still) return
  if (ahead?.i !== g.i + 1) { const b = e.visitor.body!.p, from = { x: b.x, y: b.y, z: b.z }; ahead = { i: g.i + 1, from, run: way!.search(from, foot(p)) } }
  if (ahead!.route === undefined) ahead!.route = think(ahead!.run, THINK)
}
function jump(p: Place) { drop(); jumping = true; cut(() => { if (getPage().guide?.place !== p) return; current()?.teleport(...p.pose); jumping = false; arrive() }) }
function arrive() {
  const g = getPage().guide, e = current(); if (!g || !e) return
  if (long) keepStop(g.place.stop.id)
  drop(); turned = false; spent = up = 0; said = -1; dealt = false; stood = { x: e.visitor.pos.x, z: e.visitor.pos.z }
  put({ stage: 'look', stay: staying(g.place, wordsAt(g.place, tr(), get().pieces).text), hush: !!g.place.stop.hush })
  if (g.place.stop.ride) rise(e, g.place)
}
function rise(e: Engine, p: Place) {
  const id = p.stop.ride!, stop = THE_GONG.stops.find((s) => s.id === id); if (!stop || gongAt() === id || stopShut(stop.y)) return
  if (!fades()) { THE_GONG.send(id); return }
  tell({ k: 'gong', to: id }); cut(() => { const v = e.visitor, { x, z } = v.pos; THE_GONG.set(id); e.teleport(x, z, v.yaw / RAD, v.pitch / RAD, stop.y); stood = { x, z } })
}

const forth = () => { const g = getPage().guide; if (!g) return; if (g.i < places.length - 1) to(g.i + 1); else done() }
export function nextStop() { const g = getPage().guide; if (!g) return; if (g.stage === 'walk' && !g.held) return jumping ? undefined : to(g.i, true); forth() }
export function lastStop() { const g = getPage().guide; if (g && g.i > 0) to(g.stage === 'done' ? g.i : g.i - 1) }
export function holdGuide() { const g = getPage().guide; if (!g || g.stage === 'done') return; if (g.held) return goOn(); quiet(); if (g.stage === 'walk') { current()?.visitor.halt(); drop() } put({ held: 'asked' }) }
export function goOn() {
  const g = getPage().guide, e = current(); if (!g || !e) return
  const p = g.place
  if (p.stop.ride && g.stage === 'look') { if (gongAt() !== GROUND) { if (!THE_GONG.aboard(e.visitor.pos)) return forth(); stood = { x: e.visitor.pos.x, z: e.visitor.pos.z }; said = -1; put({ held: null }); return } return to(g.i) }
  if (g.stage === 'look' && by(e.visitor.pos, foot(p), DRIFT, MUSEUM)) { said = -1; put({ held: null }) } else to(g.i)
}
function stray() { quiet(); drop(); put({ held: 'strayed' }) }
function done() { if (long) keepStop(null); quiet(); drop(); put({ stage: 'done', held: null }) }

function face(e: Engine, yaw: number, pitch: number, dt: number, k: number) { const v = e.visitor, dy = around(yaw - v.yaw), dp = pitch - v.pitch, q = 1 - Math.exp(-dt * k); v.look(dy * q, dp * q) }
function turn(e: Engine, p: Place, dt: number) { if (turned) return; const still = get().still, t = lookAt(p.stop.looks, spent, still); face(e, t.yaw * RAD, t.pitch * RAD, still ? 1 : dt, still ? 99 : 3.2) }
function deal(p: Place) {
  const d = p.stop.deed; if (!d || dealt || spent < d.at) return; dealt = true
  tell(d.what === 'cymbals' ? { k: 'cymbals' } : { k: 'bell', id: d.what, hard: 0.8 })
}
function speak(g: Guide, p: Place) {
  if (said === g.i || spent < (p.stop.hush ?? 0)) return
  said = g.i; if (g.hush) put({ hush: false }); const w = wordsAt(p, tr(), get().pieces); quiet()
  if (getPrefs().voice && getPrefs().sound) { hush = readOut(recordingAt(p, tr().lang), w.aloud?.text ?? [w.title, w.text].filter(Boolean).join('. '), w.aloud?.lang ?? tr().lang, () => { talking = false; spent = Math.max(spent, (getPage().guide?.stay ?? 0) - 1.6) }); talking = !!hush }
}
function tick(t: number) {
  raf = requestAnimationFrame(tick); const e = current(), dt = Math.min(0.1, (t - last) / 1000), g = getPage().guide; last = t
  if (!e || !g) return stopGuide()
  const s = get(), v = e.visitor, p = g.place, page = getPage(); if (s.phase === 'film' || s.phase === 'loading' || s.phase === 'ready') return stopGuide()
  if (s.phase === 'inspect' || page.station || page.shoot || covered()) { if (hush) { quiet(); said = -1 } if (g.stage === 'walk' && !g.held && !jumping) { v.halt(); goal = null; drop(); search = null } return }
  if (g.held || g.stage === 'done' || jumping) return
  const at = v.body!.p
  if (g.stage === 'walk') {
    if (v.stick.x || v.stick.y) return stray()
    if (search) { const r = think(search, THINK); if (r === undefined) return; search = null; if (!r?.whole || barred(seen, r.path)) return jump(p); lead = new Lead(way!, r.path); asked = 0; stuck = 0 }
    if (!lead) return look(e, p)
    if (by(at, lead.end, THERE, MUSEUM)) return arrive()
    const to = v.going; if (goal && (!to || Math.abs(to.x - goal.x) + Math.abs(to.z - goal.z) > 0.01) && Math.hypot(at.x - goal.x, at.z - goal.z) > 0.2) return stray()
    asked -= dt; if (asked <= 0) { asked = EVERY; goal = lead.next(at); v.walkTo(goal) }
    stuck += e.house.doors.stops ? 0 : dt; if (Math.hypot(at.x - seen.x, at.z - seen.z) > 0.25) { seen = { x: at.x, y: at.y, z: at.z }; stuck = 0 }
    if (stuck > 2.5) { v.halt(); drop(); if (tries++) return jump(p); return look(e, p) }
    if (goal && Math.hypot(goal.x - at.x, goal.z - at.z) > 0.8) face(e, Math.atan2(goal.x - at.x, -(goal.z - at.z)), (p.stop.gaze ?? -1.7) * RAD, dt, 2)
    return
  }
  if (p.stop.ride) {
    if (!THE_GONG.aboard(at) || Math.hypot(at.x - stood.x, at.z - stood.z) > DRIFT) return stray()
    turn(e, p, dt); if (e.post.fade < 0.6) return
    spent += dt; speak(g, p); if (gongAt() === p.stop.ride) up += dt; if (up > ARRIVED && !talking && spent > (p.stop.hush ?? 0) + 5) forth()
    return
  }
  if (!by(at, foot(p), DRIFT, MUSEUM) && !e.flight) return stray()
  turn(e, p, dt); if (e.post.fade < 0.6) return
  foresee(e, g); speak(g, p); spent += dt; deal(p); if (!talking && spent >= g.stay) forth()
}
export function heed() { if (!getPrefs().voice || !getPrefs().sound) quiet(); else said = -1 }
