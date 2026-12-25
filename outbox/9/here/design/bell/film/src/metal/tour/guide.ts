import type { Engine } from '../engine/engine'
import { tell } from '../engine/events'
import { get, set } from '../engine/state'
import { tr } from '../i18n'
import { MUSEUM, THE_GONG } from '../world/plan'
import { Way, type Route, type Spot } from '../world/way'
import { getPrefs } from '../ui/prefs'
import { current, covered, cut, getPage, setPage } from '../ui/session'
import { talk } from '../ui/voice'
import { by, Lead, lengthOf, think } from './lead'
import { openFrom, shutOn, type Open } from './open'
import { LENGTHS, lookAt, minutesOf, placesFor, staying, wordsAt, type Length, type Place } from './stops'

export interface Choice { length: Length; stops: number; minutes: number }
export interface Guide { i: number; n: number; stage: 'choose' | 'walk' | 'look' | 'done'; held: 'asked' | 'strayed' | null; place: Place | null; stay: number; hush: boolean; length: Length; choices: Choice[]; waits: boolean; ready: boolean }
export const CLOSED: readonly string[] = []
const THINK = 4, EVERY = 0.12, THERE = 0.3, DRIFT = 0.6, ARRIVED = 2.2, GROUND = 'mouth', FAR = 160
const around = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), RAD = Math.PI / 180

let places: Place[] = [], raf = 0, last = 0, way: Way | null = null, search: Generator<void, Route | null> | null = null, lead: Lead | null = null, asked = 0, stuck = 0, tries = 0, seen: Spot = { x: 0, y: 0, z: 0 }
let jumping = false, goal: Spot | null = null, turned = false, spent = 0, up = 0, dealt = false, hush: (() => void) | null = null, talking = false, said = -1, off: (() => void) | null = null, stood = { x: 0, z: 0 }, waits = false, open: Open = () => false

const put = (g: Partial<Guide>) => { const was = getPage().guide; if (was) setPage({ guide: { ...was, ...g } }) }
const quiet = () => { hush?.(); hush = null; talking = false }
const drop = () => { search = null; lead = null; goal = null }
const gongAt = () => (THE_GONG.still ? (THE_GONG.stops[THE_GONG.at]?.id ?? null) : null)
const fades = () => getPrefs().fade ?? get().still
export const guiding = () => !!getPage().guide

const offered = (e: Engine, length: Length) => placesFor(get().pieces, length, { open, obstacles: e.obstacles() })
export function choicesFor(make: (l: Length) => Place[], w = tr()): Choice[] {
  const out: Choice[] = []; for (const length of LENGTHS) { const l = make(length); if (l.length && !(out.length && out[out.length - 1].stops >= l.length)) out.push({ length, stops: l.length, minutes: minutesOf(l, w) }) } return out
}
export function startGuide() {
  const e = current(); if (!e?.visitor.body) return
  stopGuide(); open = openFrom(e.house.suites.flatMap((s) => s.places.flatMap((p) => p.covers)), CLOSED)
  const ask = () => setPage({ sheet: null, station: null, guide: { i: 0, n: 0, stage: 'choose', held: null, place: null, stay: 9, hush: false, length: 'short', choices: choicesFor((l) => offered(e, l)), waits, ready: false } })
  if (get().phase === 'walk') return ask()
  cut(() => { if (e.film.playing) e.film.leave(); if (get().phase === 'inspect') e.closePiece(); set({ phase: 'walk', caption: '' }); ask() })
}
export function guideFrom(i: number) { startGuide(); takeGuide('short', i) }
export function takeGuide(length: Length, from = 0) {
  const e = current(); if (!e?.visitor.body) return
  const choices = getPage().guide?.choices ?? []; stopGuide(); places = offered(e, length); if (!places.length) return
  way = new Way(e.visitor.body.c)
  const i = Math.max(0, Math.min(places.length - 1, from)), begin = () => {
    setPage({ sheet: null, station: null, guide: { i, n: places.length, stage: 'walk', held: null, place: places[i], stay: 9, hush: false, length, choices, waits, ready: false } })
    const c = e.canvas, touch = () => { turned = true }, move = (ev: PointerEvent) => { if (get().held && Math.hypot(ev.movementX, ev.movementY) > 3) turned = true }, key = (ev: KeyboardEvent) => { if (/^Arrow(Left|Right)$/.test(ev.code)) turned = true }
    c.addEventListener('pointerdown', touch); c.addEventListener('pointermove', move); window.addEventListener('keydown', key)
    off = () => { c.removeEventListener('pointerdown', touch); c.removeEventListener('pointermove', move); window.removeEventListener('keydown', key) }
    last = performance.now(); raf = requestAnimationFrame(tick)
  }
  cut(() => { if (e.film.playing) e.film.stop(); if (get().phase === 'inspect') e.closePiece(); set({ phase: 'walk', caption: '' }); e.teleport(...places[i].pose); begin(); arrive() })
}
export function waitForMe(on: boolean) { waits = on; put({ waits: on, ready: false }) }
export function stopGuide() { cancelAnimationFrame(raf); raf = 0; off?.(); off = null; quiet(); const v = current()?.visitor; if (guiding() && getPage().guide!.stage === 'walk' && get().phase === 'walk') v?.halt(); drop(); jumping = false; if (guiding()) setPage({ guide: null }) }

function to(i: number, now = false) {
  const e = current(), p = places[i]; if (!e || !p) return
  quiet(); drop(); if (get().phase === 'inspect') e.closePiece(); setPage({ station: null }); put({ i, place: p, stage: 'walk', held: null, hush: false, ready: false }); tries = stuck = 0
  const aboard = THE_GONG.aboard(e.visitor.pos)
  if (p.stop.ride) return aboard && gongAt() === GROUND ? arrive() : jump(p)
  if (now || get().still || (aboard && !THE_GONG.still)) return jump(p)
  if (p.pose[4] < 1 && !aboard && THE_GONG.still && gongAt() !== GROUND) THE_GONG.send(GROUND)
  look(e, p)
}
const foot = (p: Place): Spot => ({ x: p.pose[0], y: p.pose[4], z: p.pose[1] })
function look(e: Engine, p: Place) { const b = e.visitor.body!.p; seen = { x: b.x, y: b.y, z: b.z }; search = way!.search(seen, foot(p)) }
function jump(p: Place) { drop(); jumping = true; cut(() => { if (getPage().guide?.place !== p) return; current()?.teleport(...p.pose); jumping = false; arrive() }) }
function arrive() {
  const g = getPage().guide, e = current(); if (!g?.place || !e) return
  drop(); turned = false; spent = up = 0; said = -1; dealt = false; stood = { x: e.visitor.pos.x, z: e.visitor.pos.z }
  put({ stage: 'look', stay: staying(g.place, wordsAt(g.place, tr()).text), hush: !!g.place.stop.hush })
  if (g.place.stop.ride) rise(e, g.place)
}
function rise(e: Engine, p: Place) {
  const id = p.stop.ride!, stop = THE_GONG.stops.find((s) => s.id === id); if (!stop || gongAt() === id) return
  if (!fades()) { THE_GONG.send(id); return }
  tell({ k: 'gong', to: id }); cut(() => { const v = e.visitor, { x, z } = v.pos; THE_GONG.set(id); e.teleport(x, z, v.yaw / RAD, v.pitch / RAD, stop.y); stood = { x, z } })
}

const forth = () => { const g = getPage().guide; if (!g) return; if (g.i < places.length - 1) to(g.i + 1); else done() }
const onward = () => { if (!waits) return forth(); if (!getPage().guide?.ready) put({ ready: true }) }
export function nextStop() { const g = getPage().guide; if (!g || g.stage === 'choose' || g.stage === 'done') return; if (g.stage === 'walk' && !g.held) return jumping ? undefined : to(g.i, true); forth() }
export function lastStop() { const g = getPage().guide; if (g && g.stage !== 'choose' && g.i > 0) to(g.stage === 'done' ? g.i : g.i - 1) }
export function holdGuide() { const g = getPage().guide; if (!g || g.stage === 'done' || g.stage === 'choose') return; if (g.held) return goOn(); quiet(); if (g.stage === 'walk') { current()?.visitor.halt(); drop() } put({ held: 'asked' }) }
export function goOn() {
  const g = getPage().guide, e = current(); if (!g?.place || !e) return
  const p = g.place
  if (p.stop.ride && g.stage === 'look') { if (gongAt() !== GROUND) { if (!THE_GONG.aboard(e.visitor.pos)) return forth(); stood = { x: e.visitor.pos.x, z: e.visitor.pos.z }; said = -1; put({ held: null }); return } return to(g.i) }
  if (g.stage === 'look' && by(e.visitor.pos, foot(p), DRIFT, MUSEUM)) { said = -1; put({ held: null }) } else to(g.i)
}
function stray() { quiet(); drop(); put({ held: 'strayed' }) }
function done() { quiet(); drop(); put({ stage: 'done', held: null }) }

function face(e: Engine, yaw: number, pitch: number, dt: number, k: number) { const v = e.visitor, dy = around(yaw - v.yaw), dp = pitch - v.pitch, q = 1 - Math.exp(-dt * k); v.look(dy * q, dp * q) }
function turn(e: Engine, p: Place, dt: number) { if (turned) return; const still = get().still, t = lookAt(p.stop.looks, spent, still); face(e, t.yaw * RAD, t.pitch * RAD, still ? 1 : dt, still ? 99 : 3.2) }
function deal(p: Place) {
  const d = p.stop.deed; if (!d || dealt || spent < d.at) return; dealt = true; if (d.needs && !p.open(d.needs)) return
  tell(d.what === 'cymbals' ? { k: 'cymbals' } : { k: 'bell', id: d.what, hard: 0.8 })
}
function speak(g: Guide, p: Place) {
  if (said === g.i || spent < (p.stop.hush ?? 0)) return
  said = g.i; if (g.hush) put({ hush: false }); const w = wordsAt(p, tr()); quiet()
  if (getPrefs().voice && getPrefs().sound) { hush = talk([w.title, w.text].filter(Boolean).join('. '), tr().lang, () => { talking = false; spent = Math.max(spent, (getPage().guide?.stay ?? 0) - 1.6) }); talking = !!hush }
}
function tick(t: number) {
  raf = requestAnimationFrame(tick); const e = current(), dt = Math.min(0.1, (t - last) / 1000), g = getPage().guide; last = t
  if (!e || !g?.place) return stopGuide()
  const s = get(), v = e.visitor, p = g.place, page = getPage(); if (s.phase === 'film' || s.phase === 'loading' || s.phase === 'ready') return stopGuide()
  if (s.phase === 'inspect' || page.station || page.shoot || covered()) { if (hush) { quiet(); said = -1 } if (g.stage === 'walk' && !g.held && !jumping) { v.halt(); goal = null; drop(); search = null } return }
  if (g.held || g.stage === 'done' || jumping) return
  const at = v.body!.p
  if (g.stage === 'walk') {
    if (v.stick.x || v.stick.y) return stray()
    if (search) { const r = think(search, THINK); if (r === undefined) return; search = null; if (!r?.whole || lengthOf(at, r.path) > FAR || shutOn({ x: at.x, y: at.y, z: at.z }, r.path, open)) return jump(p); lead = new Lead(way!, r.path); asked = 0; stuck = 0 }
    if (!lead) return look(e, p)
    if (by(at, lead.end, THERE, MUSEUM)) return arrive()
    const to = v.going; if (goal && (!to || Math.abs(to.x - goal.x) + Math.abs(to.z - goal.z) > 0.01) && Math.hypot(at.x - goal.x, at.z - goal.z) > 0.2) return stray()
    asked -= dt; if (asked <= 0) { asked = EVERY; goal = lead.next(at); v.walkTo(goal) }
    stuck += dt; if (Math.hypot(at.x - seen.x, at.z - seen.z) > 0.25) { seen = { x: at.x, y: at.y, z: at.z }; stuck = 0 }
    if (stuck > 2.5) { v.halt(); drop(); if (tries++) return jump(p); return look(e, p) }
    if (goal && Math.hypot(goal.x - at.x, goal.z - at.z) > 0.8) face(e, Math.atan2(goal.x - at.x, -(goal.z - at.z)), (p.stop.gaze ?? -1.7) * RAD, dt, 2)
    return
  }
  if (p.stop.ride) {
    if (!THE_GONG.aboard(at) || Math.hypot(at.x - stood.x, at.z - stood.z) > DRIFT) return stray()
    turn(e, p, dt); if (e.post.fade < 0.6) return
    spent += dt; speak(g, p); if (gongAt() === p.stop.ride) up += dt; if (up > ARRIVED && !talking && spent > (p.stop.hush ?? 0) + 5) onward()
    return
  }
  if (!by(at, foot(p), DRIFT, MUSEUM) && !e.flight) return stray()
  turn(e, p, dt); if (e.post.fade < 0.6) return
  speak(g, p); spent += dt; deal(p); if (!talking && spent >= g.stay) onward()
}
export function heed() { if (!getPrefs().voice || !getPrefs().sound) quiet(); else said = -1 }
