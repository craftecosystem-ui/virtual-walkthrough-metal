import assert from 'node:assert/strict'
import { afterEach, mock, test } from 'node:test'
import fs from 'node:fs'
import * as THREE from 'three'
import { cutAfter, filmAt, ridesOf } from '../../src/metal/content/course'
import { hear } from '../../src/metal/engine/again'
import { Film, KEYS } from '../../src/metal/engine/film'
import { House } from '../../src/metal/engine/house'
import { get, set, setWeather, weatherOf } from '../../src/metal/engine/state'
import { look } from '../../src/metal/engine/sight'
import { groundY, PLAN, SIGHT, slotOf, THE_GONG, walkable } from '../../src/metal/world/plan'

type Spot = { x: number; y: number; z: number; to?: { x: number; y: number; z: number } }
/** The film with a museum that holds only what `here` says; the dark comes and goes as in ui/session.ts, in a quarter of a second each. */
function filmed(here: (p: Spot, clock: number) => boolean = () => true) {
  let clock = 1000; mock.method(performance, 'now', () => clock); const jumps: number[][] = [], hours: string[] = [], shown: { t: number; ok: boolean }[] = []; let change: (() => void) | null = null, dark = 0
  const post = { fade: 1, shut: 1, snap: false }, camera = new THREE.PerspectiveCamera(), hereAt = (p: Spot) => here(p, clock)
  const e = { camera, post, sight: null, get hidden() { return post.fade <= 0 }, hereAt, lacksAt: () => null, setHour: (h: string) => { hours.push(h); set({ hour: h as never }) }, obstacles: () => [], visitor: { jump: (...a: number[]) => jumps.push(a) }, house: { doors: { closedOn: () => null, lets: () => true }, wish: () => {}, lacksTrip: false, hereFor: () => true, trip: [], wayThere: true, onFloor: true }, arrived: 'whole' }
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
test('while works of the next place still come in it stands and waits, however long, and says so; in a long dark likewise', () => {
  let come = Infinity; const stop = filmAt(KEYS, 40).p, m = filmed((p, clock) => { if (clock < come) hear(); return clock > come || Math.hypot(p.x - stop[0], p.y - stop[1], p.z - stop[2]) > 3 }); m.f.show(30); m.run(2); assert.ok(!m.f.waits); m.run(200); assert.ok(m.f.t > 34 && m.f.t < 40, `${m.f.t}`); assert.ok(m.f.waits); come = m.at(); m.run(6); assert.ok(m.f.t > 38 && !m.f.waits)
  mock.restoreAll(); const cut = cutAfter(KEYS, 0)!, to = filmAt(KEYS, cut.to).p, n = filmed((p) => Math.hypot(p.x - to[0], p.y - to[1], p.z - to[2]) > 6); n.f.show(cut.from - 1); n.run(3); assert.ok(!n.f.waits); n.run(6); assert.ok(n.f.waits, 'dark for more than three seconds')
})
test('the arrival is what it was: its own seven stops, 24 seconds', () => { const m = filmed(); m.f.play(); assert.equal(m.f.end, 24); m.run(12); assert.ok(Math.abs(m.f.t - 12) < 0.05); assert.ok(!m.f.tour) })
test('while only later rooms come, a closed way does not hold the film for minutes', () => {
  const cut = cutAfter(KEYS, 30)!, m = filmed(); (m.e.house.doors as { closedOn: () => string | null }).closedOn = () => 'shaft-fire'; m.f.show(cut.from - 10); m.run(200, () => m.f.t >= cut.to); assert.ok(m.f.t >= cut.to, `${m.f.t}`)
})
test('a work the film waits for goes before every finer file of the works round about, and is fetched from whatever hall it stands in', async () => {
  const { Works } = await import('../../src/metal/engine/works'), asked: string[] = [], work = (id: string, room: string, z: number, far: object | null) => ({ id, far, near: null, full: null, lost: -1e9, state: far ? 1 : 0, used: 0, radius: 0.5, slot: { room, zone: room, x: 0, y: 0, z } })
  const all = [work('beside', 'fire', 24, {}), work('awaited', 'round', 70, null), work('not in sight', 'iron', 22, null)], eye = { x: 0, y: 1.62, z: 20 }, w = Object.create(Works.prototype) as { stream(s: string[], most: number, v: object | null): void }; let n = 0
  Object.assign(w, { placed: new Map(all.map((q) => [q.id, q])), large: new Map(), e: { house: { hallFirst: false }, camera: { position: eye, matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } } }, tidy: () => {}, due: () => (q: { id: string }) => (q.id === 'beside' ? 'near' : 'far'), folded: () => false, apart: (q: { slot: { z: number } }) => q.slot.z - 20, fetch: (q: { id: string; state: number }) => { asked.push(q.id); q.state = 3; n++ } }); Object.defineProperty(w, 'busy', { get: () => n, set: () => {} })
  const view = { eye, zones: ['round'], rooms: new Set(['round']) }; w.stream(['fire'], 2, view); assert.equal(asked[0], 'beside', 'on foot what one stands before goes first'); asked.length = n = 0; for (const q of all) q.state = q.far ? 1 : 0; w.stream(['fire'], 2, { ...view, film: true }); assert.equal(asked[0], 'awaited')
})

/** The museum's rooms as they are packed, on a line of so many Mbit/s, fetched by the house's own list and order; only the files themselves are numbers. */
function lined(mbit: number) {
  type S = { id: string; state: string; lost: number; far?: S; of?: S; left: number; got: number; info: { covers: string[]; bytes: { first: number } } }
  const index = JSON.parse(fs.readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, { covers: string[]; far?: string; rings?: unknown; pit?: number; sees?: string[]; turned?: { covers: string | string[] }[]; bytes?: { first: number }; bounds?: { min: number[]; max: number[] } }> }, suites: S[] = []
  for (const [id, r] of Object.entries(index.rooms)) {
    const all = [r.covers, ...(r.turned ?? []).map((t) => [t.covers].flat())], first = r.bytes?.first ?? 5e6, places = all.map((covers) => ({ covers, zones: new Set() })), box = r.bounds ? new THREE.Box3(new THREE.Vector3(...r.bounds.min), new THREE.Vector3(...r.bounds.max)) : new THREE.Box3()
    const made = (name: string, bytes: number, o = {}) => { const s = { id: name, state: 'away', lost: -1e9, seen: 0, freed: 0, left: bytes, got: 0, places, box, info: { covers: r.covers, bytes: { first: bytes } }, ...o } as unknown as S; suites.push(s); return s }, own = made(id, first)
    if (r.pit !== undefined) SIGHT.pit(r.covers, r.pit, r.sees); else if (r.sees?.length) SIGHT.also(r.covers, r.sees); if (r.rings) made(`${id}-rings`, first * 0.1, { of: own }); if (r.far && all.flat().some((c) => c === 'shaft' || PLAN.bells.some((b) => b.id === c) || /^(lip|cross|hold-(out|bridge|east|west))(-|$)/.test(c))) made(`${id}-far`, Math.min(first, 6e6), { far: own })
  }
  const h = Object.create(House.prototype) as { hereFor(p: Spot): boolean; bringTrip(now: number): void; trip: S[]; tripNear: number }, held = () => suites.reduce((n, s) => n + (s.state === 'here' ? s.info.bytes.first * 2 : 0), 0), most = 2900 * 1048576
  const put = (k: string, get: () => unknown) => Object.defineProperty(h, k, { get }); put('held', held); put('most', () => most); put('small', () => false); put('wayThere', () => suites.filter((s) => s.info.covers.includes('shaft') && !s.far && h.trip.slice(0, h.tripNear).includes(s)).every((s) => s.state === 'here')); put('onFloor', () => true)
  Object.assign(h, { suites, views: new Map(), levels: new Map(), tripNear: 0, doors: { closedOn: () => null, lets: () => true }, bring: (s: S) => { s.state = 'coming' }, roomFor: (need: number) => { for (const s of suites) if (s.state === 'here' && held() + need > most * 0.8 && !h.trip.includes(s)) { s.state = 'away'; s.got = 0 } } })
  /* the works in their light form, four at a time beside the rooms, each as large as one was found to be */ const FAR = 435680, all = (JSON.parse(fs.readFileSync('src/metal/world/collection.json', 'utf8')) as { id: string; slot: string; height: number }[]).flatMap((p) => { const s = slotOf(p); return s ? [{ id: p.id, s, r: p.height / 2, state: 0, got: 0 }] : [] }), least = (6 * 2 * Math.tan((58 * Math.PI) / 360)) / 720
  type View = { eye: Spot; zones: readonly string[]; rooms: ReadonlySet<string> }; const view = (e: Spot): View | null => { const s = look(e); return s && { eye: { x: e.x, y: e.y, z: e.z }, zones: s.zones, rooms: (h as unknown as { onLevel(r: ReadonlySet<string>, e: Spot): ReadonlySet<string> }).onLevel(s.rooms, e) } }, off = (q: (typeof all)[number], e: Spot) => Math.hypot(q.s.x - e.x, q.s.y - e.y, q.s.z - e.z), misses = (v: View, state: number) => all.filter((q) => q.state <= state && v.zones.includes(q.s.zone) && v.rooms.has(q.s.room) && 2 * q.r >= least * off(q, v.eye))
  const lacksAt = (e: Spot) => { const v = view(e); return v && misses(v, 1).length ? v : null }
  return { h, suites, lacksAt, step: (dt: number, now: number, f?: Film) => {
    h.bringTrip(now); const eye = (f as unknown as { e: { camera: THREE.PerspectiveCamera } } | undefined)?.e.camera.position, next = f?.next ? view(f.next) : null; if (f && eye) for (let n = all.filter((q) => q.state === 1).length; n < 4; n++) { const from = [...(next ? [next] : []), ...((f.works as View[] | undefined) ?? [])].find((v) => misses(v, 0).length), l = from ? misses(from, 0) : all.filter((q) => !q.state && off(q, eye) < 30), q = l.sort((a, b) => off(a, eye) - off(b, eye))[0]; if (!q) break; q.state = 1 }
    const l = [...suites.filter((s) => s.state === 'coming'), ...all.filter((q) => q.state === 1)]; for (const s of l) { hear(); s.got += (mbit * 125000 * dt) / l.length; if ('s' in s) { if (s.got >= FAR) s.state = 2 } else if (s.got >= s.left) s.state = 'here' } } }
}
for (const mbit of [5, 20, 200]) test(`on a line of ${mbit} Mbit/s it comes to its end, with all three rides whole and nothing unfinished`, () => {
  let clock = 1000, dark = true, fade = 0, change: (() => void) | null = null; mock.method(performance, 'now', () => clock); const line = lined(mbit), camera = new THREE.PerspectiveCamera(), hereAt = (p: Spot) => line.h.hereFor(p) && !line.lacksAt(p), dt = 0.1, seen: { t: number; clock: number; says: boolean }[] = []; const bare: string[] = [], stood: string[] = []; let over = false
  const e = { camera, post: { get fade() { return fade }, shut: 1, snap: false }, sight: null, get hidden() { return fade <= 0 }, hereAt, lacksAt: line.lacksAt, setHour: () => {}, obstacles: () => [], visitor: { jump: () => { over = true } }, house: line.h, arrived: 'whole' }, f = new Film(e as never); f.dips = (c) => { change = c }
  f.show(0); for (let i = 0; i < 36000 && !over; i++) {
    clock += dt * 1000; if (change) { fade = 0; const c: () => void = change; change = null; c(); dark = true } else if (dark && hereAt(f.place ?? camera.position)) { dark = false; fade = 1 }
    line.step(dt, clock, f); if (over) break; f.update(dt); if (fade > 0 && f.playing) { seen.push({ t: f.t, clock, says: f.waits }); const k = seen.length - 25; if (k > 0 && f.t - seen[k].t < 0.3 && !stood.some((q) => q.startsWith(`${Math.floor(f.t)} s`)) && f.next) stood.push(`${Math.floor(f.t)} s: ${(line.h as unknown as { asksAt(p: Spot): { id: string; state: string }[] }).asksAt(f.next).filter((q) => q.state !== 'here').map((q) => q.id)}${line.lacksAt(f.next) ? ' and works' : ''}`); if (!hereAt(f.place ?? camera.position)) bare.push(`${f.t.toFixed(2)} (clear ${f.clear.toFixed(2)}): ${(line.h as unknown as { asksAt(p: Spot): { id: string; state: string }[] }).asksAt(f.place ?? camera.position).filter((s) => s.state !== 'here').map((s) => `${s.id}:${s.state}`)}`) }
  }
  assert.ok(over, `at ${f.t.toFixed(1)} s after ${(clock / 1000).toFixed(0)} s, waiting for ${line.h.trip.slice(0, line.h.tripNear).filter((s) => s.state !== 'here').map((s) => s.id)}`); assert.ok(f.t > end - 1); assert.deepEqual(bare, [], 'nothing unfinished was seen'); const rides = ridesOf(KEYS); assert.equal(rides.length, 3)
  for (const r of rides) { const l = seen.filter((s) => s.t >= r.t0 && s.t <= r.t1); assert.ok(l.length > 20 && l[0].t < r.t0 + 0.5 && l[l.length - 1].t > r.t1 - 0.5, `the ride to ${r.to} is whole: ${l.length} pictures, ${seen.filter((s, i) => i && s.t - seen[i - 1].t > 1).map((s) => `on at ${s.t.toFixed(1)} after ${(s.clock / 1000).toFixed(0)} s`)}`); assert.ok(l.every((s, i) => !i || s.t - l[i - 1].t < 0.5)); const up = l.filter((s) => s.t > r.t0 + 0.5); assert.ok((up[up.length - 1].clock - up[0].clock) / 1000 < (r.t1 - r.t0) * 1.5, `the ride to ${r.to} does not stop on its way`) }
  const late: Record<number, number> = {}; seen.forEach((s, i) => { if (i && s.clock - seen[i - 1].clock < 150) { const k = Math.floor(s.t); late[k] = (late[k] ?? 0) + (s.clock - seen[i - 1].clock) / 1000 - (s.t - seen[i - 1].t) } }); console.log(`waited for at the first late second: ${stood}`); console.log(`lit and late at ${mbit} Mbit/s: ${Object.entries(late).filter(([, n]) => n > 1.5).map(([k, n]) => `${k} s +${n.toFixed(0)}`).join(', ') || 'nowhere'}`)
  console.log(`${mbit} Mbit/s: ${(clock / 1000).toFixed(0)} s by the clock for ${end.toFixed(0)} s of film`)
  /* where it stands or creeps in the light for longer than three and a half seconds it says that it is loading */ let mute = 0; for (let i = 45, n = 0; i < seen.length; i++) { const a = seen[i - 45], b = seen[i]; if (b.clock - a.clock > 4600 || b.t - a.t > 0.8 || b.says) { n = 0; continue } mute = Math.max(mute, ++n) } assert.ok(mute === 0, `slow and mute for ${(mute / 10).toFixed(1)} s more`)
})
test('the film waits for no room that lies beside or behind its picture, and for all in it, however wide the screen', () => {
  const { h } = lined(20), on = h as unknown as { e?: object; asksAt(p: Spot): { id: string }[] }, ids = (p: Spot) => on.asksAt(p).map((s) => s.id.replace(/-far$/, '')), eye = { x: 0, y: 1.62, z: 44 }, all = ids(eye), away = ids({ ...eye, to: { x: 0, y: 1.62, z: 60 } }), into = ids({ ...eye, to: { x: 0, y: 1.62, z: 30 } }); assert.ok(all.includes('round') && into.includes('round') && !away.includes('round')); assert.ok(away.includes('outside')); assert.ok(away.length < all.length)
  assert.ok(ids({ ...eye, to: { x: 0.1, y: 12, z: 44.1 } }).length === all.length, 'who looks up nearly straight sees every side'); const side = { ...eye, to: { x: 12, y: 1.62, z: 35 } }, narrow = ids(side); on.e = { camera: { fov: 58, aspect: 3.5 } }; const wide = ids(side); assert.ok(narrow.every((id) => wide.includes(id)) && wide.length >= narrow.length)
})
test('along the Lip, with the valley given back for want of memory, it does not stand for halls under the closed hull', () => {
  let clock = 1000, dark = true, fade = 0, change: (() => void) | null = null, over = false, shown = 0, begun = 0; mock.method(performance, 'now', () => clock); const line = lined(20), camera = new THREE.PerspectiveCamera(), hereAt = (p: Spot) => line.h.hereFor(p) && !line.lacksAt(p), dt = 0.1, stood: Record<number, number> = {}, lacked = new Set<string>()
  const e = { camera, post: { get fade() { return fade }, shut: 1, snap: false }, sight: null, get hidden() { return fade <= 0 }, hereAt, lacksAt: line.lacksAt, setHour: () => {}, obstacles: () => [], visitor: { jump: () => { over = true } }, house: line.h, arrived: 'whole' }, f = new Film(e as never); f.dips = (c) => { change = c }
  f.show(366); for (let i = 0; i < 6000 && !over && f.t < 390; i++) {
    clock += dt * 1000; if (change) { fade = 0; const c: () => void = change; change = null; c(); dark = true } else if (dark && hereAt(f.place ?? camera.position)) { dark = false; fade = 1; begun ||= clock }
    line.step(dt, clock, f); const was = f.t; f.update(dt); if (fade > 0) { shown = f.t; const k = Math.floor(f.t); stood[k] = (stood[k] ?? 0) + dt - (f.t - was); if (f.t - was < 0.02 && f.next) for (const q of (line.h as unknown as { asksAt(p: Spot): { id: string; state: string }[] }).asksAt(f.next)) if (q.state !== 'here') lacked.add(q.id) }
  }
  const all = Object.values(stood).reduce((n, s) => n + s, 0); console.log(`along the Lip at 20 Mbit/s: ${all.toFixed(0)} s late from 366 to ${shown.toFixed(0)} s: ${Object.entries(stood).filter(([, n]) => n > 1).map(([k, n]) => `${k} s +${n.toFixed(0)}`).join(', ')}; for ${[...lacked].join(' ')}`); assert.ok(shown > 389); assert.ok(![...lacked].some((id) => /^hold-(engine|steam|water|hand|quiet)$/.test(id)))
})
test('from the gong in the Fire nobody waits for halls far above, and on foot nothing asks by the film\'s list', () => {
  const { h, suites } = lined(20), at = filmAt(KEYS, 166.4).p, need = (h as unknown as { asksAt(p: Spot): { id: string }[] }).asksAt({ x: at[0], y: at[1], z: at[2] }).map((s) => s.id); assert.ok(suites.length > 40); assert.ok(need.includes('fire') && need.includes('gong') && need.some((id) => id.startsWith('shaft-mouth')), `${need}`)
  for (const id of ['market', 'field', 'iron-far', 'thread-far', 'hold-bridge-far', 'hold-engine', 'house']) assert.ok(!need.includes(id), `${id} is not seen from there`)
  const from = (t: number) => { const [x, y, z] = filmAt(KEYS, t).p; return (h as unknown as { asksAt(p: Spot): { id: string }[] }).asksAt({ x, y, z }).map((s) => s.id) }; for (const t of [22.4, 28.6, 81.4, 89]) for (const id of ['crown', 'fire', 'fire-up-east', 'voice-up-east', 'voice-up-west', 'shaft-lamp-far', 'shaft-sky-far']) assert.ok(!from(t).includes(id), `${id} is not seen from outside, at ${t} s`); for (const id of ['bronze', 'lamp', 'last-steps']) assert.ok(!from(224.7).includes(id), `${id} at the House`); assert.ok(from(81.4).includes('iron'))
  const hall = /^hold-(engine|steam|water|hand|quiet)$/, on = h as unknown as { onLevel(r: ReadonlySet<string>, e: Spot): ReadonlySet<string> }; for (const t of [28.6, 38, 46, 383.5, 385.5, 390]) { const [x, y, z] = filmAt(KEYS, t).p; assert.ok(!from(t).some((id) => hall.test(id)), `the halls within the hull are not seen at ${t} s`); assert.ok(![...on.onLevel(new Set(['hold-quiet', 'round']), { x, y, z })].includes('hold-quiet')) } for (const t of [404, 410]) assert.ok(from(t).includes('hold-engine'), `${t} s`)
  const engine = fs.readFileSync('src/metal/engine/engine.ts', 'utf8'), house = fs.readFileSync('src/metal/engine/house.ts', 'utf8'), count = (s: string, q: string) => s.split(q).length - 1
  /* the film's list has three askers in the house and is reached from the engine only while the film through the museum plays */ assert.equal(count(house, 'this.asksAt('), 3); assert.equal(count(house, 'beyondCore(eye, on)'), 2); assert.equal(count(engine, 'house.hereFor('), 1); assert.equal(count(engine, 'house.onLevel('), 1); assert.equal(count(engine, 'house.wish('), 0); assert.equal(count(engine, 'this.hereAt('), 1); assert.ok(engine.includes('if (this.film.playing && this.film.tour) return this.hereAt(this.film.place)'))
  assert.equal(count(engine, 'this.viewAt('), 2); assert.ok(engine.includes('tour = this.film.playing && this.film.tour, before = tour ? (dark ? this.film.place : this.film.next) : null') && engine.includes('coming ?? first ? { ...(coming ?? first)!, film: true } : tour ? null : back ?? (this.house.keeps ? { ...this.viewFrom(zone), zones: [zone], only: zone } : dark ? this.viewFrom(zone) : null)'))
})
