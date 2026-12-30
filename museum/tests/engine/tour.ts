import assert from 'node:assert/strict'
import { afterEach, mock, test } from 'node:test'
import * as THREE from 'three'
import { cutAfter, filmAt } from '../../src/metal/content/course'
import { Film, KEYS } from '../../src/metal/engine/film'
import { get, set, setWeather, weatherOf } from '../../src/metal/engine/state'
import { groundY, THE_GONG, walkable } from '../../src/metal/world/plan'

type Spot = { x: number; y: number; z: number }
/** The film with a museum that holds only what `here` says; the dark comes and goes as in ui/session.ts, in a quarter of a second each. */
function filmed(here: (p: Spot, clock: number) => boolean = () => true) {
  let clock = 1000; mock.method(performance, 'now', () => clock); const jumps: number[][] = [], hours: string[] = [], shown: { t: number; ok: boolean }[] = []; let change: (() => void) | null = null, dark = 0
  const post = { fade: 1, shut: 1, snap: false }, camera = new THREE.PerspectiveCamera(), hereAt = (p: Spot) => here(p, clock)
  const e = { camera, post, sight: null, get hidden() { return post.fade <= 0 }, hereAt, setHour: (h: string) => { hours.push(h); set({ hour: h as never }) }, obstacles: () => [], visitor: { jump: (...a: number[]) => jumps.push(a) }, house: { doors: { closedOn: () => null, lets: () => true }, wish: () => {}, lacksTrip: false, trip: [], wayThere: true, onFloor: true }, arrived: 'whole' }
  const f = new Film(e as never); f.dips = (c) => { change = c; dark ||= 0.001 }
  const run = (s: number, until: () => boolean = () => false) => { for (let i = 0; i < s * 30 && f.playing && !until(); i++) {
    clock += 1000 / 30; if (dark) { dark += 1 / 30; if (change && dark > 0.25) { post.fade = 0; const c: () => void = change; change = null; c(); dark = 0.26 } else if (change) post.fade = 1 - dark * 4; else if (hereAt(camera.position)) { post.fade = Math.min(1, post.fade + 4 / 30); if (post.fade >= 1) dark = 0 } else dark = 0.26 }
    f.update(1 / 30); if (post.fade > 0.05 && f.playing) shown.push({ t: f.t, ok: hereAt(camera.position) }) } }
  return { f, run, e, jumps, hours, shown, at: () => clock }
}
afterEach(() => mock.restoreAll())
const end = KEYS[KEYS.length - 1].t, floorOf = (j: number[]) => ({ x: j[0], z: j[1], y: j[4] })

test('with everything here the film runs through from its first to its last second and ends where one can walk', () => {
  const m = filmed(); setWeather('rain'); m.f.show(0); m.run(end * 1.4); assert.ok(!m.f.playing); assert.ok(m.f.t >= end - 0.5, `${m.f.t}`); const seen = m.shown.map((s) => s.t); assert.ok(seen.every((t, i) => !i || t >= seen[i - 1] - 1e-9))
  assert.equal(weatherOf(get()), 'rain', 'his own weather comes back'); assert.equal(m.jumps.length, 1); const { x, z, y } = floorOf(m.jumps[0]); assert.ok(walkable(x, z, y), `${x} ${z} ${y}`); assert.ok(Math.abs(groundY(x, z, y) - y) < 0.3); setWeather('clear')
})
test('it slows down before a place that is not here, stands still before it, and goes on when it has come', () => {
  let come = Infinity; const stop = filmAt(KEYS, 40).p, m = filmed((p, clock) => clock > come || Math.hypot(p.x - stop[0], p.y - stop[1], p.z - stop[2]) > 3); m.f.show(26); m.run(16, () => m.f.t > 39); const held = m.f.t; assert.ok(held > 30 && held < 40, `${held}`)
  m.run(6); assert.ok(m.shown.every((s) => s.ok), 'nothing unfinished was seen'); const still = m.f.t; assert.ok(still < 40); come = m.at(); m.run(8); assert.ok(m.f.t > still + 3, `${m.f.t}`); for (let i = 1; i < m.shown.length; i++) assert.ok(m.shown[i].t - m.shown[i - 1].t < 0.04, 'no jump')
})
test('at a cut it grows dark, and the light comes only when the next place is here; to any second likewise', () => {
  const cut = cutAfter(KEYS, 0)!, to = filmAt(KEYS, cut.to).p, open = 1000 + 20000; const m = filmed((p, clock) => clock > open || Math.hypot(p.x - to[0], p.y - to[1], p.z - to[2]) > 6); m.f.show(cut.from - 3); m.run(12); assert.ok(Math.abs(m.f.t - cut.to) < 1e-6, `${m.f.t}`); assert.equal(m.e.post.fade, 0); m.run(14); assert.ok(m.f.t > cut.to + 1); assert.ok(m.shown.every((s) => s.ok)); assert.ok(!m.shown.some((s) => s.t > cut.from + 1e-6 && s.t < cut.to - 1e-6), 'between the two nothing is seen')
  m.f.go(end - 20); m.run(1); assert.ok(m.f.t >= end - 20 && m.f.t < end - 18.5)
})
test('what never comes does not hold it for ever: it goes on behind the next cut', () => {
  const cut = cutAfter(KEYS, 30)!, a = filmAt(KEYS, cut.from - 8).p, m = filmed((p) => Math.hypot(p.x - a[0], p.y - a[1], p.z - a[2]) > 2); m.f.show(cut.from - 14); m.run(90, () => m.f.t >= cut.to); assert.ok(m.f.t >= cut.to, `${m.f.t}`); assert.ok(m.shown.every((s) => s.ok))
})
test('from any second one is set down where one can walk, and the gong stands where the film has it', () => {
  for (let t = 1; t < end; t += 4) { const m = filmed(); m.f.show(t); m.run(0.3); m.f.leave(); const { x, z, y } = floorOf(m.jumps[0]); assert.ok(walkable(x, z, y), `${t} s: ${m.jumps[0].map((n) => n.toFixed(2))}`); mock.restoreAll() }
  const ride = KEYS.findIndex((k, i) => k.gong && KEYS.slice(i + 1).find((q) => q.gong)?.gong !== k.gong), next = KEYS.slice(ride + 1).find((q) => q.gong)!, m = filmed(); m.f.show(KEYS[ride].t + 0.05); m.run(20, () => m.f.t > next.t + 0.1); assert.ok(THE_GONG.still, THE_GONG.state); assert.equal(THE_GONG.stops[THE_GONG.at]?.id, next.gong)
})
test('the arrival is what it was: its own seven stops, 24 seconds', () => { const m = filmed(); m.f.play(); assert.equal(m.f.end, 24); m.run(12); assert.ok(Math.abs(m.f.t - 12) < 0.05); assert.ok(!m.f.tour) })
test('while only later rooms come, a closed way does not hold the film for minutes', () => {
  const cut = cutAfter(KEYS, 30)!, m = filmed(); (m.e.house.doors as { closedOn: () => string | null }).closedOn = () => 'shaft-fire'; m.f.show(cut.from - 10); m.run(40, () => m.f.t >= cut.to); assert.ok(m.f.t >= cut.to, `${m.f.t}`)
})
test('a work the film waits for goes before every finer file of the works round about, and is fetched from whatever hall it stands in', async () => {
  const { Works } = await import('../../src/metal/engine/works'), asked: string[] = [], work = (id: string, room: string, z: number, far: object | null) => ({ id, far, near: null, full: null, lost: -1e9, state: far ? 1 : 0, used: 0, radius: 0.5, slot: { room, zone: room, x: 0, y: 0, z } })
  const all = [work('beside', 'fire', 24, {}), work('awaited', 'round', 70, null), work('not in sight', 'iron', 22, null)], eye = { x: 0, y: 1.62, z: 20 }, w = Object.create(Works.prototype) as { stream(s: string[], most: number, v: object | null): void }; let n = 0
  Object.assign(w, { placed: new Map(all.map((q) => [q.id, q])), large: new Map(), e: { house: { hallFirst: false }, camera: { position: eye, matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } } }, tidy: () => {}, due: () => (q: { id: string }) => (q.id === 'beside' ? 'near' : 'far'), folded: () => false, apart: (q: { slot: { z: number } }) => q.slot.z - 20, fetch: (q: { id: string; state: number }) => { asked.push(q.id); q.state = 3; n++ } }); Object.defineProperty(w, 'busy', { get: () => n, set: () => {} })
  const view = { eye, zones: ['round'], rooms: new Set(['round']) }; w.stream(['fire'], 2, view); assert.equal(asked[0], 'beside', 'on foot what one stands before goes first'); asked.length = n = 0; for (const q of all) q.state = q.far ? 1 : 0; w.stream(['fire'], 2, { ...view, film: true }); assert.equal(asked[0], 'awaited')
})
