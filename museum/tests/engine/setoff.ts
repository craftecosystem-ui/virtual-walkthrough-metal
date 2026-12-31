import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { behindIt, Held, isLanding, landingGates, mouthGates, porchGates } from '../../src/metal/engine/held'
import { underRim } from '../../src/metal/engine/dusk'
import { acrossAir, atBell, behindTheCore, House } from '../../src/metal/engine/house'
import { LONG, Spare } from '../../src/metal/engine/pause'
import { ends } from '../../src/metal/engine/shut'
import { groundIn, look } from '../../src/metal/engine/sight'
import { set } from '../../src/metal/engine/state'
import { arriveAt } from '../../src/metal/sutradhar/shown'
import { PLACES } from '../../src/metal/ui/plan2d'
import { outline } from '../../src/metal/world/outline'
import * as P from '../../src/metal/world/plan'
import type { Seen } from '../../src/metal/world/sight'

/* The rooms as they are packed, with their true covers and their light forms, but without a single file: what is here and what is not is said by the test. */
interface Packed { covers: string[]; far?: string; outer?: unknown; pit?: number; bounds: { min: number[]; max: number[] } }
interface Part { id: string; state: string; far?: Part; gave?: boolean; lost: number; places: { covers: string[]; zones: Set<string>; root: THREE.Object3D }[] }
interface Inside { doors: Held; mouth?: string | null; bareOf: readonly Part[]; there(z: P.ZoneId, s: Seen | null, all?: boolean, tube?: boolean): boolean; awaits(z: P.ZoneId, s: Seen | null, all?: boolean, tube?: boolean): string[]; hollow(z: P.ZoneId, s: Seen | null): Part[]; missing(e: THREE.Vector3): Part[]; stream(z: readonly P.ZoneId[], s: Seen | null): void; stands(s: Part, p: object, on: boolean): void; holdDoors(t: number, l: () => boolean): void; opens(id: string): boolean; keepsAsking(l: readonly Part[], now: number): void; tryGate(now?: number): void; refused: boolean; gateWaits: number | null; gateTo: string; gateStalls(now: number, share: number | null): boolean; hallFirst: boolean; hallAsks: boolean; wanted: { hall?: boolean } | null; awaitedZone(z: P.ZoneId, s: Seen | null): P.ZoneId | null; hasten(): void }
const ROOMS = (JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, Packed> }).rooms, LIST = Object.entries(ROOMS)
const museum = () => {
  const l: Part[] = [], begun: string[] = [], camera = new THREE.PerspectiveCamera(60, 16 / 9), e = { hidden: true, unseen: true, tier: 'low', sight: null as Seen | null, camera, plain: { cover: () => {} }, post: { fade: 0, shut: 1 } }
  const one = (id: string, info: Packed, far?: Part) => { const s = { id, far, state: 'away', seen: 0, freed: 0, lost: -1e9, got: 0, solid: 0, pictures: [], box: new THREE.Box3(new THREE.Vector3(...info.bounds.min), new THREE.Vector3(...info.bounds.max)), info: { ...info, glb: `/rooms/${id}.glb` }, places: [{ zones: new Set(info.covers.map((c) => (P.LAYOUT.rooms.find((r) => r.id === c)?.zone as string | undefined) ?? (c.startsWith('hold') ? 'hold' : 'gong'))), covers: far ? [] : info.covers, root: new THREE.Group(), steps: [], light: { uFrame: { value: new THREE.Matrix4() } } }] } as unknown as Part; l.push(s); return s }
  for (const [id, info] of LIST) { const s = one(id, info); if (info.far && (info.covers.includes('shaft') || acrossAir({ ...info, glb: '' } as never, info.covers))) one(`${id}-far`, info, s) }
  const h = Object.create(House.prototype) as Inside; Object.assign(h, { doors: new Held(), raw: new Set(), suites: l, e, awaited: new Map(), calls: 0, bareOf: [], askedAgain: -1e9, stall: null, going: new THREE.Vector3(), pictures: { stream: () => {}, trim: () => {}, weight: 0 }, next: { want: () => {} }, way: null, goal: null, stands: () => {}, clear: (s: Part) => { s.state = 'away' }, bring: (s: Part) => { begun.push(s.id); s.state = 'coming' } })
  for (const [k, v] of [['held', 0], ['most', 3e9], ['small', false]] as const) Object.defineProperty(h, k, { value: v, configurable: true }); Object.defineProperty(h, 'count', { get: () => l.filter((s) => s.state === 'coming').length })
  const at = (x: number, y: number, z: number) => { camera.position.set(x, y + P.EYE, z); camera.updateMatrixWorld(); const zone = P.zoneIn(x, y + 1, z) as P.ZoneId; set({ zone }); e.sight = look(camera.position); return zone }
  return { h, e, l, begun, at, by: (id: string) => l.find((s) => s.id === id)! }
}
type M = ReturnType<typeof museum>
const ARRIVALS: [string, number[]][] = [...P.ZONES.map((z): [string, number[]] => [z.id, arriveAt(z.id)]), ...Object.entries(PLACES).flatMap(([f, l]) => (l as { id: string; pose?: number[] }[]).flatMap((p): [string, number[]][] => (p.pose ? [[`${f} ${p.id}`, p.pose]] : [])))]
/** Under the cover: only what it waits for comes, and it lifts in the very picture in which that is here. */
const lands = (m: M, [name, [x, z, yaw, , y]]: [string, number[]]) => {
  P.dockFor(x, y, z); m.e.camera.rotation.set(0, (-yaw * Math.PI) / 180, 0, 'YXZ'); const zone = m.at(x, y, z), all = zone === 'gong', sight = all ? look(m.e.camera.position) : m.e.sight
  const lacks = () => [...new Set([...m.h.awaits(zone, sight, all, true), ...m.h.missing(m.e.camera.position).map((s) => s.id)])]
  for (let i = 0; i < 400 && lacks().length; i++) { const id = lacks()[0], s = m.by(id); s.state = 'here'; m.h.stands(s, s.places[0], true) }
  assert.deepEqual(lacks(), [], `${name}: the cover never lifts`); m.e.hidden = m.e.unseen = false; m.e.post.fade = 1; set({ phase: 'walk' }); m.h.doors.on = true; return zone
}
const here = (m: M, s: Part) => s.state === 'here' || m.l.some((q) => (q.far === s || s.far === q) && q.state === 'here')
/** Whether something of the museum lies under these feet: the room of the plan one stands in, in either form. */
const floored = (m: M, x: number, y: number, z: number) => { const on = P.SIGHT.standing({ x, y: y + P.EYE, z }), own = m.l.filter((s) => !s.far && s.places[0].covers.some((c) => on.includes(c) && c !== 'shaft')); return !own.length || own.some((s) => here(m, s)) }
const FLOOR = new Map(P.LAYOUT.rooms.map((r) => [r.id as string, { out: outline(r.shape), y: (x: number, z: number) => (typeof r.y === 'function' ? r.y(x, z) : (r.y ?? 0)) }]))
/** The way through a door, a step before it to a step behind it, in steps of twenty centimetres. */
const through = (d: (typeof P.LAYOUT.doors)[number], from: string) => {
  const [s, e] = d.a === from ? [d.p, d.q] : [d.q, d.p], to = d.a === from ? d.b : d.a, l = Math.hypot(e[0] - s[0], e[1] - s[1]) || 1, u = [(e[0] - s[0]) / l, (e[1] - s[1]) / l], way: [number, number, number][] = []
  for (let k = -1.5; k <= l + 1.5; k += 0.2) { const x = s[0] + u[0] * k, z = s[1] + u[1] * k, on = [from, to].find((id) => FLOOR.get(id)?.out.holds(x, z)) ?? (k < l / 2 ? from : to); way.push([x, FLOOR.get(on)!.y(x, z), z]) }
  return { to, way }
}

test('whoever sets off right after the lift, from every place one arrives in and through every door, with every neighbour five minutes late: the feet stop before a closed door, or it is dark and says so; never a place without a floor in the light', () => {
  let doors = 0, stopped = 0, dark = 0; const same = new Set<string>()
  for (const a of ARRIVALS) {
    const m = museum(); lands(m, a); const [x, z, , , y] = a[1]; m.h.holdDoors(0, () => false); m.at(x, y, z); assert.ok(floored(m, x, y, z), `${a[0]}: set down on nothing`)
    const start = P.SIGHT.standing(m.e.camera.position).join() + m.l.filter((s) => s.state === 'here').map((s) => s.id).join(); if (same.has(start)) continue; same.add(start) /* the same museum round the same room */; const seen = new Set<string>(), row = P.SIGHT.standing(m.e.camera.position).filter((id) => FLOOR.has(id)).slice(0, 1).map((id) => ({ id, far: 0 }))
    for (let next = row.shift(); next; next = row.shift()) { const { id: from, far } = next
      if (seen.has(from) || far > 1) continue; seen.add(from) // two doors on
      for (const d of P.LAYOUT.doors) {
        if (d.a !== from && d.b !== from) continue; if (d.a === 'gong' || d.b === 'gong') continue /* the storeys and the halls from the gong have their own tests in shaft.ts */; const { to, way } = through(d, from); let past = true; doors++
        for (const [px, py, pz] of way) {
          if (m.h.doors.shove({ x: px, y: py, z: pz }, 0.3, 1.7, 0.3)) { stopped++; past = false; break }
          const zone = m.at(px, py, pz), sight = m.e.sight && groundIn(m.e.camera.position, m.e.sight as never), hollow = m.h.hollow(zone, sight)
          if (hollow.length) { dark++; past = false; break }
          assert.ok(floored(m, px, py, pz), `${a[0]}: from ${from} to ${to} one stands on nothing at ${[px, py, pz].map((v) => v.toFixed(1))}, five minutes on`)
        }
        if (past) row.push({ id: to, far: far + 1 })
      }
    }
  }
  assert.ok(doors > 200 && stopped > 12 && dark > 20, `${doors} doors, ${stopped} stopped, ${dark} dark`)
})
test('the doors from the small rooms by the stairs: the feet stop before each until the hall behind it is here, whatever the time; the way out of the hall is free, and it opens by itself', () => {
  const gates = landingGates(P.LAYOUT.doors); assert.equal(gates.length, 19); assert.ok(gates.every((g) => isLanding(g.to)))
  for (const g of gates) {
    const m = museum(), id = behindIt(g.to), p = (k: number) => ({ x: g.at[0] + g.out[0] * k, y: g.floor, z: g.at[1] + g.out[1] * k }), own = m.l.find((s) => !s.far && s.places[0].covers.includes(id))!; for (const s of m.l) s.state = 'here'; own.state = 'away'; for (const s of m.l) if (s.far === own) s.state = 'away'
    m.h.doors.on = true; m.e.hidden = m.e.unseen = false; set({ phase: 'walk' }); const q = p(-0.5); m.e.camera.rotation.set(0, Math.atan2(-g.out[0], -g.out[1]), 0); m.at(q.x, q.y, q.z); for (let t = 0; t < 1200000; t += 5000) m.h.holdDoors(t, () => false)
    assert.ok(m.h.doors.shut(g.to), id); const s = m.h.doors.shove(p(0.1), 0.3, 1.7, 0.3); assert.ok(s && s.x * g.out[0] + s.z * g.out[1] < 0, `${id}: through the closed door`); assert.ok(!m.h.doors.lets(p(-1), p(1.5)), 'no leap either'); assert.ok(m.h.doors.lets(p(1.5), p(-1)), 'and out one may leap')
    assert.equal(typeof m.h.gateWaits, 'number', `${id}: no words before it`); assert.equal(m.h.gateTo, P.LAYOUT.rooms.find((r) => r.id === id)!.zone, `${id} ${JSON.stringify(q)}`); m.begun.length = 0; m.h.stream(P.SEES[P.zoneIn(q.x, q.y + 1, q.z) as P.ZoneId], m.e.sight); assert.ok(m.begun[0] === own.id || m.begun[0] === `${own.id}-far`, `${id}: first comes ${m.begun[0]}`)
    m.h.holdDoors(1202000, () => false); m.e.camera.rotation.y += Math.PI; m.at(q.x, q.y, q.z); assert.equal(m.h.gateWaits, null, `${id}: words for a door behind one's back`); m.e.camera.rotation.y -= Math.PI; m.at(q.x, q.y, q.z)
    m.h.gateStalls(1e6, 0); own.state = 'coming'; assert.equal(m.h.gateStalls(1.2e6, 0), true, 'one may ask anew'); assert.equal(m.h.refused, false, `${id}: it is only slow, nothing was refused`); own.lost = 1.1e6; assert.equal(m.h.refused, true, 'a try has failed'); own.state = 'here'; m.h.holdDoors(1300000, () => false); m.h.holdDoors(1305000, () => false) /* the leaves have swung open */; assert.ok(!m.h.doors.shut(g.to), id); assert.equal(m.h.doors.shove(p(0.1), 0.3, 1.7, 0.3), null, `${id}: it is open and still stops the feet`)
  }
})
test('the dark on foot has no end while the room one stands in or walks into is here in no form, given up or not; the button asks for it at once, and any form of it is enough', () => {
  const m = museum(), [x, z, , , y] = arriveAt('table'), house = m.by('house'), zone = m.at(x, y, z); m.e.hidden = m.e.unseen = false; for (const s of m.l) s.state = 'here'; assert.deepEqual(m.h.hollow(zone, m.e.sight), [])
  house.state = 'away'; assert.deepEqual(m.h.hollow(zone, m.e.sight), [house]); house.gave = true; house.lost = Infinity; assert.deepEqual(m.h.hollow(zone, m.e.sight), [house], 'given up is not here')
  m.h.bareOf = [house]; m.h.keepsAsking([house], 1000); assert.deepEqual(m.begun, ['house']); house.state = 'away'; m.h.keepsAsking([house], 30000); assert.equal(m.begun.length, 1); m.h.tryGate(31000); assert.equal(m.begun.length, 2, 'the button does not wait'); house.state = 'here'; assert.deepEqual(m.h.hollow(zone, m.e.sight), [])
  const c = m.by('crossings'), far = m.by('crossings-far'); m.at(0, 0, 27); const on = P.SIGHT.standing(m.e.camera.position); assert.ok(on.some((id) => id.startsWith('cross-'))); const at = P.zoneIn(0, 1, 27) as P.ZoneId; c.state = far.state = 'away'; assert.ok(m.h.hollow(at, m.e.sight).includes(c)); far.state = 'here'; assert.ok(!m.h.hollow(at, m.e.sight).includes(c))
  const engine = readFileSync('src/metal/engine/engine.ts', 'utf8'); assert.match(engine, /ended = over && !hollow\.length/); assert.match(engine, /stalled = over && hollow\.length > 0/)
})
test('the hall behind a closed door is asked for as soon as one is in the small room before it, by whichever door one wants to leave, and however slow the pictures are', (c) => {
  for (const [name, x, z] of [['drawers', 0.6, -24.3], ['treasury', -0.6, 24.3]] as const) {
    let now = 1e6; c.mock.method(performance, 'now', () => now); const m = museum(); lands(m, [name, [x, z, 0, 0, 0]]); m.at(x, 0, z); m.h.holdDoors(now, () => false); m.begun.length = 0; Object.assign(m.h, { askedAt: 0 })
    for (let i = 0; i < 3 && !m.begun.includes('round'); i++) { now += 8000; m.h.holdDoors(now, () => false); m.h.stream(P.SEES[P.zoneIn(x, 1, z) as P.ZoneId], m.e.sight) } assert.ok(m.begun.includes('round'), `${name}, three pictures of eight seconds: ${m.begun}`); c.mock.restoreAll()
  }
})
test('a room somebody waits for before its door is set up first, the others stand still meanwhile and go on after it', async () => {
  const m = museum(); m.at(0.6, 0, -24.3); m.e.hidden = m.e.unseen = false; set({ phase: 'walk' }); for (const s of m.l) s.state = 'here'; const round = m.by('round') as Part & { made: number }, iron = m.by('iron') as Part & { made: number }; round.state = iron.state = 'coming'; m.h.holdDoors(0, () => false)
  const g = globalThis as { requestAnimationFrame?: unknown }, was = g.requestAnimationFrame; g.requestAnimationFrame = (f: () => void) => setTimeout(f, 1); const turn = (s: Part) => (m.h as unknown as { turn(s: Part): Promise<void> }).turn(s), sets = () => (m.h as unknown as { setsUp: boolean }).setsUp
  try {
    round.made = 0; iron.made = 0.3; assert.equal(sets(), false, 'its files are still coming: nobody stands still for that'); await turn(iron); round.made = 0.3; assert.equal(sets(), true); let went = false; const other = turn(iron).then(() => { went = true }); for (let i = 0; i < 5; i++) await turn(round); await new Promise((r) => setTimeout(r, 30)); assert.equal(went, false); round.state = 'here'; await other; assert.equal(went, true); assert.equal(sets(), false)
  } finally { g.requestAnimationFrame = was }
})
test('on a slow machine a part of the time of a picture goes to the room that is waited for, on a quick one nothing', () => {
  const run = (took: number, waited: boolean) => { const s = new Spare(); s.drew(1000); let now = 1000 + took, n = 0; while (s.holds(now, waited)) { now += 16; n++ } return n * 16 }
  assert.equal(run(16, true), 0); assert.equal(run(LONG, true), 0); assert.ok(run(400, true) >= 200 && run(400, true) < 220); assert.ok(run(8000, true) >= 1000 && run(8000, true) < 1020, 'a second at most'); assert.equal(run(8000, false), 0)
  const s = new Spare(); assert.equal(s.holds(5, true), false, 'the first picture of all')
})
test('under the cover the hall one is set down in is the first to be asked for, everywhere; until its shapes are here and its first pictures are asked for nothing begins for another', () => {
  for (const id of ['iron', 'thread', 'treasury', 'drawers', 'round', 'house', 'hold'] as const) {
    const m = museum(), [x, z, yaw, , y] = arriveAt(id as P.ZoneId); P.dockFor(x, y, z); m.e.camera.rotation.set(0, (-yaw * Math.PI) / 180, 0, 'YXZ'); const zone = m.at(x, y, z), on = P.SIGHT.standing(m.e.camera.position); set({ phase: 'walk' }); m.h.stream(P.SEES[zone], m.e.sight)
    const first = m.by(m.begun[0]) as Part & { solid: number; pictures: object[] }; if (id !== 'treasury' && id !== 'drawers') assert.ok(!first.far && first.places[0].covers.some((c) => on.includes(c)), `${id}: ${m.begun[0]} comes first`)
    const own = m.l.filter((s) => !s.far && s.places[0].covers.some((c) => on.includes(c)) && s.places[0].zones.has(zone)) as (typeof first)[]; assert.ok(own.length, id); assert.ok(m.h.hallFirst && m.h.hallAsks, id); for (const s of own) { s.state = 'coming'; s.solid = 9 } assert.ok(m.h.hallFirst && !m.h.hallAsks, `${id}: the shapes are here`)
    const p = { short: true, busy: false, failed: 0, want: 0, urgent: false, ahead: false }; own[0].pictures = [p]; assert.ok(m.h.hallAsks, `${id}: a first picture is not asked for`); m.h.hasten(); assert.ok(p.ahead && p.urgent, id); p.busy = true; assert.ok(!m.h.hallAsks); for (const s of own) s.state = 'here'; assert.ok(!m.h.hallFirst, `${id}: the hall is here`)
  }
})
test('before every closed door somebody stands at there are words, whichever way he looks while he leans against it, and at once, without any failure; the reason only after a failure', () => {
  let doors = 0; for (const g of new Held().gates) {
    if (/^shaft-|^sill |-hall-(?:north|south)$/.test(g.to)) continue /* those from the gong and before it, with doors and without: shaft.ts */; const m = museum(); m.e.hidden = m.e.unseen = false; set({ phase: 'walk' }); m.h.doors.on = true; for (const s of m.l) if (inShaftOnly(s)) s.state = 'here'; doors++
    const p = { x: g.at[0] - g.out[0] * 0.2, y: g.floor, z: g.at[1] - g.out[1] * 0.2 }; m.e.camera.rotation.set(0, Math.atan2(-g.out[0], -g.out[1]), 0); m.at(p.x, p.y, p.z); const bell = / out$/.test(behindIt(g.to)) ? behindIt(g.to).slice(0, -4) : null; if (bell) m.h.mouth = bell /* closed from within since the arrival */; m.h.holdDoors(1e6, () => false); assert.ok(m.h.doors.shut(g.to), g.to); assert.equal(typeof m.h.gateWaits, 'number', `${g.to}: no words in the first picture`)
    const room = bell || /^mouth-/.test(g.to) /* from the bridge one goes to the hall, through the small room */ ? { zone: 'round' } : P.LAYOUT.rooms.find((r) => r.id === behindIt(g.to))!; assert.equal(m.h.gateTo, room.zone, g.to); assert.equal(m.h.gateStalls(1e6, m.h.gateWaits), false); assert.equal(m.h.refused, false, `${g.to}: nothing has failed`)
    m.e.camera.rotation.set(0, Math.atan2(-g.out[1], g.out[0]), 0); m.at(p.x, p.y, p.z); assert.ok(m.h.doors.shove(p, 0.3, 1.7, 0.3), g.to); assert.equal(typeof m.h.gateWaits, 'number', `${g.to}: he leans against it and looks aside`); assert.equal(m.h.gateTo, room.zone, `${g.to}, looking aside`)
    for (const s of m.l) if (s.state !== 'here') s.lost = 5; m.h.gateStalls(1e6 + 31000, m.h.gateWaits); assert.equal(m.h.refused, true, `${g.to}: a try has failed`)
  }
  assert.ok(doors > 25, `${doors}`)
})
test('on both bridges of the Market and in the rooms they begin in, step by step, the picture asks for the floor of the bridge and for the wall it goes through; both are fetched from the hall on; and the leaf to such a room waits for them, half a minute at most, and the words name the bridge', () => {
  const links = P.PLAN.links.filter(([a]) => /^span-/.test(a)); assert.equal(links.length, 2)
  for (const [span, room] of links) {
    const side = room.endsWith('north') ? -1 : 1, hall = room.replace('-', '-hall-'), floor = P.PLAN.rooms.find((r) => r.id === span)!.y as number, m = museum(), h = m.h as unknown as { allFrom: () => boolean; leafOpen(q: object): boolean }, deck = m.l.find((s) => !s.far && s.places[0].covers.includes(span))!; m.e.hidden = m.e.unseen = false; m.e.post.fade = 1; set({ phase: 'walk' })
    let n = 0; for (let r = 23.6; r < 57; r += 0.4) { const on = P.SIGHT.standing({ x: 0, y: floor + P.EYE, z: side * r }); if (!on.includes(span) && !on.includes(room)) continue; const zone = m.at(0, floor, side * r); for (const id of [deck.id, 'outside']) { assert.ok(m.h.awaits(zone, m.e.sight).includes(id), `${span}, ${r.toFixed(1)} m: nothing asks for ${id}`); n++ } } assert.ok(n > 100, `${n}`)
    for (const s of m.l) s.state = 'here'; deck.state = 'away'; m.by('outside').state = 'away'; m.begun.length = 0; const zone = m.at(0, floor, side * 20.4); assert.ok(P.SIGHT.standing(m.e.camera.position).includes(hall)); for (let i = 0; i < 40; i++) m.h.stream(P.SEES[zone], m.e.sight); assert.deepEqual([...m.begun].sort(), [deck.id, 'outside'].sort(), `${hall}: ${m.begun}`)
    const leaf = { userData: { dusk: room, leaf: { way: { from: hall, to: room, at: [0, side * 21.4], out: [0, side], wide: 3 }, level: floor } } as { near?: number; bare?: object } & object }; h.allFrom = () => true; assert.equal(h.leafOpen(leaf), false, `${room}: open without its bridge`); leaf.userData.near = performance.now() - 29000; leaf.userData.bare = undefined; assert.equal(h.leafOpen(leaf), false); leaf.userData.near = performance.now() - 31000; leaf.userData.bare = undefined; assert.equal(h.leafOpen(leaf), true, 'half a minute at most'); assert.equal(m.h.awaitedZone(m.at(0, floor, side * 24.4), m.e.sight), 'carillon'); m.at(0, floor, side * 20.4)
    const again = { userData: { ...leaf.userData, near: 0, went: false, bare: undefined } }; assert.equal(h.leafOpen(again), false); deck.state = m.by('outside').state = 'here'; again.userData.bare = undefined; assert.equal(h.leafOpen(again), true, 'it opens as soon as the bridge is here')
  }
})
const inShaftOnly = (s: Part) => (s.far ?? s).places[0].covers.includes('shaft')
test('the card in the dark names the room that is waited for: between the small rooms and the hall that is the hall, not the zone the visitor counts to', () => {
  for (const z of [-22.54, 22.54]) { const m = museum(); m.e.hidden = m.e.unseen = false; m.e.post.fade = 1; m.e.post.shut = 0; const zone = m.at(0.04, 0, z); assert.equal(zone, 'treasury'); for (const s of m.l) if (!s.places[0].covers.includes('round')) s.state = 'here'; assert.equal(m.h.awaitedZone(zone, m.e.sight), 'round', `${z}`); m.by('round').state = 'here'; assert.equal(m.h.awaitedZone(zone, m.e.sight), null, 'nothing is missing: the zone itself') }
  { const m = museum(), [x, z, , , y] = arriveAt('house'); m.e.hidden = m.e.unseen = false; const zone = m.at(x, y, z); for (const s of m.l) s.state = 'here'; m.by('house').state = 'away'; assert.equal(m.h.awaitedZone(zone, m.e.sight), 'house', 'the room itself') }
  { P.THE_GONG.set('house'); const m = museum(); m.e.hidden = m.e.unseen = false; const zone = m.at(4.6, P.THE_GONG.y, 7.6); assert.equal(zone, 'gong'); assert.equal(m.h.awaitedZone(zone, m.e.sight), 'gong', 'on the gong no far bell is named'); P.THE_GONG.set('mouth'); m.at(4.6, P.THE_GONG.y, 7.6); assert.equal(m.h.awaitedZone(zone, m.e.sight), 'round', 'but the hall that is open to it'); m.by('round').state = 'here'; assert.equal(m.h.awaitedZone(zone, m.e.sight), 'gong') }
})
test('the card over an arrival names the room one is set down in from the first word to the last, also while it still waits for other bells', () => {
  for (const id of ['copper', 'iron', 'thread', 'gold', 'round', 'treasury', 'drawers', 'house'] as const) {
    const m = museum(), [x, z, yaw, , y] = arriveAt(id); P.dockFor(x, y, z); m.e.camera.rotation.set(0, (-yaw * Math.PI) / 180, 0, 'YXZ'); const zone = m.at(x, y, z), on = P.SIGHT.standing(m.e.camera.position); assert.equal(m.h.awaitedZone(zone, m.e.sight), id, `${id}, nothing is here`)
    for (const s of m.l) if (!s.far && s.places[0].covers.some((c) => on.includes(c))) s.state = 'here'; assert.equal(m.h.awaitedZone(zone, m.e.sight), id, `${id}, the hall is here`)
  }
})
test('the words of the dark stand in its first picture, however long a picture takes, and those before a door in the one in which somebody comes to it', () => {
  const engine = readFileSync('src/metal/engine/engine.ts', 'utf8'), dark = engine.slice(engine.indexOf('if (lack) {'), engine.indexOf('} else {', engine.indexOf('if (lack) {'))); assert.match(dark, /if \(this\.post\.fade > 0\) \{/); assert.ok(!/SAY|long >\s*S(?!LOW)/.test(dark), 'no clock before the first words')
  assert.match(engine, /this\.post\.shut = 0; if \(this\.post\.fade > 0\) \{ this\.told = true; [^\n]*set\(\{ bringing: true/, 'a dark that begins after the step says so in that picture'); assert.ok(engine.indexOf('if (!lack) this.saysGate(t0, step)') > engine.indexOf('this.step(k); left -= k'), 'asked after the feet have moved')
  assert.match(readFileSync('src/metal/ui/StoneApp.tsx', 'utf8'), /s\.behind \?\? s\.awaited \?\? s\.zone/)
})
test('no place one arrives in shows a strip of open sky for want of a room across the air: the light form of each that is seen is asked for by the cover', () => {
  let shells = 0
  for (const a of ARRIVALS) {
    const m = museum(), zone = lands(m, a); if (!P.PLAN.bells.some((b) => b.id === zone)) continue; const sight = m.e.sight!
    for (const s of m.l) if (!s.far && s.places[0].covers.some((c) => /^(hold-(out|east|west|bridge)|lip|span)/.test(c) && (sight.rooms.has(c) || (c === 'hold-out' && sight.rooms.has('hold-bridge'))))) { shells++; assert.ok(here(m, s), `${a[0]}: ${s.id} is seen and was not asked for`) }
  }
  assert.ok(shells >= 8, `${shells}`)
  for (const id of ['iron', 'thread']) { const m = museum(); lands(m, [id, arriveAt(id as P.ZoneId)]); assert.equal(m.by('hold-out-far').state, 'here', id); assert.notEqual(m.by('hold-out').state, 'here', 'its light form is enough') }
})
test('whoever is set down in a small bell waits for that bell alone: its mouth is closed from within, the feet stop at both doors, and it opens when all that one sees outside is here, and closes no more', () => {
  for (const b of P.PLAN.bells) {
    const m = museum(), id = b.id as P.ZoneId, [x, z, yaw, , y] = arriveAt(id); P.dockFor(x, y, z); m.e.camera.rotation.set(0, (-yaw * Math.PI) / 180, 0, 'YXZ'); const zone = m.at(x, y, z), gates = mouthGates(P.LAYOUT.doors).filter((g) => behindIt(g.to) === `${id} out`); assert.equal(zone, id); assert.equal(gates.length, 2, id); set({ phase: 'walk' })
    const comes = (until: () => boolean) => { for (let i = 0; i < 6000 && !until(); i++) { m.h.stream(P.SEES[zone], m.e.sight); if (i % 12 === 11) for (const s of m.l) if (s.state === 'coming') s.state = 'here' } }
    comes(() => !m.h.awaits(zone, m.e.sight, false, true).length && !m.h.missing(m.e.camera.position).length); assert.deepEqual(m.begun, [id], `${id}: nothing else is begun under the cover`); assert.equal(m.h.mouth, id)
    m.e.hidden = m.e.unseen = false; m.e.post.fade = 1; m.h.doors.on = true; m.h.holdDoors(0, () => false); assert.deepEqual(m.h.awaits(zone, m.e.sight), [], `${id}: no dark on foot`); assert.equal(m.h.hollow(zone, m.e.sight).length, 0)
    const stops = (g: (typeof gates)[number]) => Array.from({ length: 24 }, (_, k) => k / 10 - 2).some((k) => m.h.doors.shove({ x: g.at[0] + g.out[0] * k, y: 0, z: g.at[1] + g.out[1] * k }, 0.3, 1.7, 0.3)); for (const g of gates) assert.ok(stops(g), `${id}: one walks through its closed door`)
    const first = m.begun.length; let last = first; const line = (m.h as unknown as { pictures: { only: string | null; bound: boolean } }).pictures, most = () => m.l.filter((s) => s.state === 'coming').length; let many = 0, turn = 0; comes(() => { if (m.h.mouth === null) return true; if (turn++) assert.deepEqual([line.only, line.bound], ['dark', true], `${id}: the line carries something else`); last = m.begun.length; many = Math.max(many, most()); return false }); assert.ok(many > 2 && many <= 6, `${id}: ${many} side by side`); assert.deepEqual(m.begun.slice(first, last).filter((q) => /^shaft|^mouth|^round|^gong$/.test(q) || P.PLAN.bells.some((k) => (k.id as string) === q)), [], `${id}: something begins that its doors do not wait for`); assert.equal(m.h.mouth, null, `${id}: it never opens`); assert.equal(m.by('crossings').state, 'here', `${id}: the closed leaves of the others would come before one's eyes`); for (const q of [...P.PLAN.bells.map((k) => k.id), 'outside', 'lip', 'hold-out', 'crossings', 'hold-engine']) { const s = m.by(q); if (s && !behindTheCore(id, q)) assert.ok(here(m, s), `${id}: it opens without ${q}`) }
    m.h.holdDoors(1000, () => false); m.h.holdDoors(1000 + 2000 * LONG, () => false); for (const g of gates) assert.ok(!stops(g), `${id}: still held`); m.by('outside').state = 'away'; m.h.stream(P.SEES[zone], m.e.sight); assert.equal(m.h.mouth, null, `${id}: closed on foot`)
  }
})
test('before a closed gate the gong comes beside whatever is on its way, once the light storeys behind it have begun', () => {
  P.THE_GONG.set('house'); const m = museum(), zone = m.at(0, P.FLOORS.house, 15); m.e.hidden = m.e.unseen = false; m.e.post.fade = 1; m.h.doors.on = true; set({ phase: 'walk' }); m.by('house').state = 'here'
  const slow = m.l.filter((s) => ['crossings-far', 'copper-far', 'gold-far'].includes(s.id)); assert.equal(slow.length, 3); for (const s of slow) s.state = 'coming' /* and they do not come to an end */
  let turns = 0; for (; turns < 400 && !m.begun.includes('gong'); turns++) { m.h.stream(P.SEES[zone], m.e.sight); if (turns % 24 === 23) for (const s of m.l) if (s.state === 'coming' && /^shaft-/.test(s.id)) s.state = 'here' }
  const at = m.begun.indexOf('gong'); assert.ok(at > 0, `the gong is never asked for: ${m.begun}`); assert.ok(m.begun.slice(0, at).some((id) => id === 'shaft-house-far'), 'the storey behind the gate first'); assert.ok(slow.every((s) => s.state === 'coming'), 'it waits for none of them')
})
test('whoever is set down in the hall below waits for nothing behind its closed doors: the leaves to the small rooms hide the bridges and the bells until all of it is here', () => {
  const m = museum(), [x, z, yaw, , y] = arriveAt('round'); P.dockFor(x, y, z); m.e.camera.rotation.set(0, (-yaw * Math.PI) / 180, 0, 'YXZ'); const zone = m.at(x, y, z); set({ phase: 'walk' }); m.by('round').state = 'here'
  const leaf = (to: string) => ({ userData: { dusk: to, leaf: { way: { from: 'round', to, at: [0, to.endsWith('south') ? 21 : -21], out: [0, to.endsWith('south') ? 1 : -1], wide: 3 }, level: 0 } }, material: { uniforms: { uDusk: { value: 1 } } } }), leaves = ['mouth-north', 'mouth-south'].map(leaf); Object.assign(m.by('round').places[0], { steps: leaves })
  const waits = () => [...new Set([...m.h.awaits(zone, m.e.sight, false, true), ...m.h.missing(m.e.camera.position).map((s) => s.id)])].sort(); assert.deepEqual(waits().filter((id) => !/^shaft-|^gong$/.test(id)), []); assert.ok(waits().includes('gong') && waits().includes('shaft-mouth-far'), `the shaft is open here: ${waits()}`); assert.deepEqual(m.h.awaits(zone, m.e.sight), [], 'nor is it dark on foot')
  for (const l of leaves) l.material.uniforms.uDusk.value = 0; for (const k of ['mouth-up-east', 'mouth-up-west']) m.by(k).state = 'here'; assert.ok(waits().includes('outside'), 'through open leaves all of it counts')
})
test('before the closed door of the hall below, on both bridges, it never grows dark: the feet stop, the hall comes at once, nothing behind that door or behind the great Bell is waited for, and the door opens onto the hall', () => {
  const gates = porchGates(P.LAYOUT.doors); assert.deepEqual(gates.map((g) => g.to).sort(), ['mouth-north', 'mouth-south'])
  for (const g of gates) {
    const way = g.to === 'mouth-south' ? 1 : -1, own = way > 0 ? 'mouth-up-west' : 'mouth-up-east', p = (k: number) => ({ x: g.at[0] + g.out[0] * k, y: 0, z: g.at[1] + g.out[1] * k }), m = museum(); P.dockFor(0, 0, way * 28); m.e.hidden = m.e.unseen = false; m.e.post.fade = 1; set({ phase: 'walk' }); m.h.doors.on = true; for (const k of ['outside', 'crossings']) m.by(k).state = 'here'
    m.e.camera.rotation.set(0, way > 0 ? 0 : Math.PI, 0, 'YXZ'); for (const k of ['gong', 'shaft-mouth-far']) m.by(k).state = 'here'; m.at(0, 0, way * 29); m.h.holdDoors(0, () => false); assert.ok(m.h.doors.shut(g.to), g.to)
    for (const r of [28.9, 28, 27.4, 26.95]) { const zone = m.at(0, 0, way * r); assert.equal(zone, 'round'); assert.deepEqual([m.h.awaits(zone, m.e.sight), m.h.hollow(zone, m.e.sight).map((s) => s.id)], [[], []], `${g.to}, ${r}: dark`) }
    const s = m.h.doors.shove(p(0.1), 0.3, 1.7, 0.3); assert.ok(s && s.x * g.out[0] + s.z * g.out[1] < 0, `${g.to}: through the closed door`); assert.ok(!m.h.doors.lets(p(-1), p(1.5))); const own_ = new Held([g]); own_.on = true; own_.step(0, () => true, () => false, () => 0, 0); assert.ok(own_.lets(p(1.5), p(-1)), 'and out one may go'); for (let k = 1.5; k > -1; k -= 0.1) { const q = own_.shove(p(k), 0.3, 1.7, 0.3); assert.ok(!q || q.x * g.out[0] + q.z * g.out[1] < 0, `${g.to}: whoever comes out is pushed back in`) } assert.equal(m.h.gateTo, 'round')
    m.h.stream(P.SEES.round, m.e.sight); assert.ok(m.begun.includes(own) && m.begun.includes('round'), `${g.to}: ${m.begun}`)
    m.by(own).state = 'here'; m.h.holdDoors(1000, () => false); assert.ok(m.h.doors.shut(g.to), 'the hall itself is still on its way'); m.by('round').state = 'here'
    const under = way > 0 ? 'fire-up-east' : 'fire-up-west'
    const last = way > 0 ? 'bidri-far' : 'copper-far', lit = (from: number, to: number) => { for (let r = from; r > to; r -= 0.2) { const zone = m.at(0, 0, way * r); assert.deepEqual([m.h.awaits(zone, m.e.sight), m.h.hollow(zone, m.e.sight).map((q) => q.id)], [[], []], `${g.to}, ${r}: dark, though ${m.h.doors.shut(g.to) ? 'the leaves are closed' : 'all is here'}`) } }
    for (const b of P.PLAN.bells) m.by(`${b.id}-far`).state = 'here'; m.by(last).state = 'away'; m.at(0, 0, way * 26.97); m.h.holdDoors(2000, () => false); assert.ok(m.h.doors.shut(g.to), `${g.to}: it opens without ${last}`); assert.equal(m.h.gateTo, 'round'); assert.ok(m.h.gateWaits !== null && m.h.gateWaits < 1, 'the words say that something is still to come')
    { const n = m.begun.length, before = m.l.map((s) => s.state); for (const b of P.PLAN.bells) m.by(`${b.id}-far`).state = 'away'; for (let k = 0; k < 40; k++) { m.at(0, 0, way * 26.97); m.h.stream(P.SEES.round, m.e.sight); for (const s of m.l) if (s.state === 'coming') s.state = 'here' } for (const b of P.PLAN.bells) assert.ok(m.begun.slice(n).includes(`${b.id}-far`), `${g.to}: nobody asks for ${b.id}, and the door waits for it: ${m.begun.slice(n)}`); m.l.forEach((s, i) => { s.state = before[i] }) /* the bells themselves came too */ }
    m.by(last).state = 'coming'; m.h.holdDoors(3000, () => false); assert.ok(m.h.doors.shut(g.to)); const held = m.h.doors.shove(p(0.1), 0.3, 1.7, 0.3); assert.ok(held && held.x * g.out[0] + held.z * g.out[1] < 0, `${g.to}: the feet are not held`); lit(28.9, 26.6)
    m.by(last).state = 'here'; for (const k of [under /* its floor reaches into the small room */, 'gong', 'shaft-mouth-far']) { m.by(k).state = 'coming'; m.h.holdDoors(3500, () => false); assert.ok(m.h.doors.shut(g.to), `${g.to}: it opens without ${k}`); m.by(k).state = 'here' } let bare = true; Object.assign(m.h, { allFrom: () => !bare }); m.at(0, 0, way * 26.97); m.h.holdDoors(4000, () => false); assert.ok(m.h.doors.shut(g.to), `${g.to}: it opens without the works of the hall`); assert.equal(m.h.wanted?.hall, true, `${g.to}: nobody asks for them`); bare = false
    m.h.holdDoors(5000, () => false); assert.ok(!m.h.doors.shut(g.to), `${g.to}: all is here`); m.h.holdDoors(5000 + 2000 * LONG, () => false); assert.equal(m.h.doors.shove(p(0.1), 0.3, 1.7, 0.3), null, `${g.to}: open, and it still stops the feet`); lit(28.9, 19.5); m.at(0, 0, way * 26.97)
    for (const b of P.PLAN.bells) if (Math.sign(b.centre[1]) !== way) m.by(`${b.id}-far`).state = 'away'; lit(28.9, 21.2) /* the core hides these, open or closed */; for (const b of P.PLAN.bells) m.by(`${b.id}-far`).state = 'here'
    m.at(0, 0, way * 26.97); m.by('round').state = 'away'; m.h.holdDoors(1e6, () => false); assert.ok(!m.h.doors.shut(g.to), 'closed before one\'s eyes')
  }
})
test('from the open doors of a bell to the hall below: what its closed leaves wait for has the line for itself, they open within forty seconds at 20 Mbit/s, and whoever walks straight on to the far edge of the hall finds no dark', () => { for (const [side, stair, late, from, hand] of [[1, 'mouth-up-west', ['bidri-far', 'iron-far', 'hold-out-far'], 'copper', 1], [1, 'mouth-up-west', ['bidri-far', 'iron-far', 'hold-out-far'], 'gold', -1], [-1, 'mouth-up-east', ['copper-far', 'gold-far', 'hold-out-far'], 'thread', 1], [-1, 'mouth-up-east', ['copper-far', 'gold-far', 'hold-out-far'], 'iron', -1]] as const) {
  /* Two walks on a real machine, from Copper and from Thread: the hall was here after 16.5 s, and the leaves opened after 96.5 and 90.8, for behind it came seven storeys of the shaft, the ground storey whole and the Gold Bell whole. Megabytes: the first files as they are packed; of the light forms more than the largest measured. */
  /* Behind the leaves of a8e732a0 it was black for 4.4 s, for the stairs from the Fire: beside the middle line the floor of the small room is theirs too. So the leaves wait for those stairs as well, 10.8 MB more on the line: that is why the limit is forty seconds. */ const need = side > 0 ? 'fire-up-east' : 'fire-up-west'
  const MB: Record<string, number> = { 'fire-up-east': 10.8, 'fire-up-west': 10.8, round: 33.1, 'mouth-up-west': 13.9, 'mouth-up-east': 14.4, gong: 14.7 }, LINE = 2.5, way: [number, number, number][] = [[0, -12, 38], [1.5, -8.2, 31.9], [3.1, -0.3, 29.5], [5.7, 0, 26.97], [1e9, 0, 26.97]]
  const m = museum(), g = porchGates(P.LAYOUT.doors).find((q) => q.to === (side > 0 ? 'mouth-south' : 'mouth-north'))!, left = new Map<string, number>(); m.e.hidden = m.e.unseen = false; m.e.post.fade = 1; set({ phase: 'walk' }); m.h.doors.on = true; m.e.camera.rotation.set(0, side > 0 ? 0 : Math.PI, 0, 'YXZ')
  for (const k of [from, 'outside', 'crossings', 'hold-engine', 'hold-bridge', ...P.PLAN.bells.map((b) => `${b.id}-far`)]) if (m.by(k)) m.by(k).state = 'here'; for (const k of late) if (m.by(k)) { m.by(k).state = 'coming'; left.set(k, 4) }
  /* the plain riveted hall that stands in behind each door for the open air: drawn after the doors were asked, as in the museum, and before the next room arrives */ const walls = [1, -1].map((s) => ({ visible: true, userData: { beyond: true, side: s } })), wall = walls.find((w) => w.userData.side === side)!, inner = m.h as unknown as { hallsAt(s: number): boolean }, draw = () => { for (const w of walls) w.visible = inner.hallsAt(w.userData.side) }; Object.assign(m.by('outside').places[0], { steps: walls }); let stood = 0, asked = 0 /* begun while the leaves still wait for a room: in the one picture between that and their opening the line is free for the next */
  let t = 0, opens = -1; const came: string[] = []; for (; t < 200 && opens < 0; t += 0.1) {
    const k = way.findIndex((q) => q[0] > t), [a, b] = [way[k - 1], way[k]], f = k === way.length - 1 ? 0 : (t - a[0]) / (b[0] - a[0]); m.at(hand * (a[1] + (b[1] - a[1]) * f), 0, side * (a[2] + (b[2] - a[2]) * f))
    m.h.holdDoors(t * 1000, () => false); if (t > 6 && !m.h.doors.shut(g.to)) { assert.equal(wall.visible, false, `from ${from}: the leaves open while the riveted wall stands across the way`); opens = t; break } draw(); if (wall.visible) stood = t; const waits = (m.h as unknown as { behindPorch(id: string): Part[] }).behindPorch(g.to).length > 0; m.h.stream(P.SEES[P.zoneIn(m.e.camera.position.x, 1, m.e.camera.position.z) as P.ZoneId], m.e.sight); if (waits) asked = m.begun.length
    const on = m.l.filter((s) => s.state === 'coming'); for (const s of on) { const n = (left.get(s.id) ?? MB[s.id] ?? (s.far ? 4 : 27)) - (LINE * 0.1) / on.length; left.set(s.id, n); if (n <= 0) { s.state = 'here'; came.push(`${s.id} ${t.toFixed(1)}`) } }
  }
  const told = `from ${from}: opens ${opens.toFixed(1)}; begun ${m.begun}; came ${came}`; console.log(told); assert.deepEqual(m.begun.slice(0, asked).filter((id) => ![stair, 'round', need, 'gong', 'shaft-mouth-far'].includes(id)), [], `something else comes between: ${told}`); assert.deepEqual(m.begun.slice(0, 3), [stair, 'round', need], told); assert.ok(opens > 0 && opens < 40, told)
  /* straight on after they have opened, nothing more arriving: in the middle and on both sides, in steps of twenty centimetres, looking every way */ const dark: string[] = []; m.h.doors.on = true; assert.ok(stood > 6 && stood < opens, `the wall stood until ${stood}`); for (const x of [0, 0.5, 0.9, 1.2, 2.8, -0.5, -0.9, -1.2, -2.8]) for (let r = Math.abs(x) > 2 ? 24.4 : Math.abs(x) > 0.9 ? 25.2 : 26.4 /* in the leaves the frame keeps the feet nearer to the middle */; r > (Math.abs(x) > 2 ? 23 : 11.1); r -= 0.2) for (let a = 0; a < 8; a++) { m.e.camera.rotation.set(0, (a * Math.PI) / 4, 0, 'YXZ'); const z = m.at(x, 0, side * r); draw(); assert.equal(wall.visible, false, `from ${from}: the riveted wall at ${x}, ${r.toFixed(1)}`); for (const id of new Set([...m.h.awaits(z, m.e.sight), ...m.h.hollow(z, m.e.sight).map((s) => s.id)])) { const k = `${id} at ${x}`; if (!dark.some((d) => d.startsWith(k + ','))) dark.push(`${k}, ${r.toFixed(1)}, ${a * 45} degrees`) } }
  assert.deepEqual(dark, [], `dark behind the leaves; ${told}`)
  /* and nothing closes the way from the small room into the hall before whoever comes from the bridge */ m.at(0, 0, side * 26.97); const free = m.h as unknown as { fromBridge(q: object): boolean }, leaf = (from: string, to: string) => ({ userData: { dusk: to, leaf: { way: { from, to } } } }); for (const w of [[g.to, 'round'], ['round', g.to]]) assert.ok(free.fromBridge(leaf(w[0], w[1])), `${w}`); assert.ok(!free.fromBridge(leaf(g.to, stair))); m.by('round').state = 'away'; assert.ok(!free.fromBridge(leaf(g.to, 'round')), 'the hall was given up and nothing closes the way to it'); m.by('round').state = 'here'; m.at(0, 0, side * 24); assert.ok(!free.fromBridge(leaf(g.to, 'round')), 'inside the leaves dissolve as ever')
  /* whoever leans on the door of another bell, or goes back, is not held up by the hall */ const n = museum(), h = n.h as unknown as { going: THREE.Vector3; toPorch: Part[] }; n.e.hidden = n.e.unseen = false; n.e.post.fade = 1; for (const k of ['copper', 'thread', 'outside', 'crossings']) n.by(k).state = 'here'; n.at(0, 0, side * 28); n.h.holdDoors(0, () => false); assert.ok(h.toPorch.length > 0); h.going.set(0, 0, -side * 1.4); assert.ok(h.toPorch.length > 0, 'on the way to it'); h.going.set(0, 0, side * 1.4); assert.deepEqual(h.toPorch, [], 'on the way back'); h.going.set(0, 0, 0); (n.h.doors as unknown as { asked: string }).asked = 'gold'; assert.deepEqual(h.toPorch, [], 'before the door of another bell')
} })
test('the hall one is set down in begins at once, whatever is on its way already from the start of the page', () => {
  for (const id of ['cymbals', 'round', 'fire'] as const) { const m = museum(), [x, z, yaw, , y] = arriveAt(id); P.dockFor(x, y, z); m.e.camera.rotation.set(0, (-yaw * Math.PI) / 180, 0, 'YXZ'); for (const k of ['copper-far', 'crossings-far', 'gold-far', 'silver-far']) m.by(k).state = 'coming'; const zone = m.at(x, y, z); set({ phase: 'walk' }); const on = P.SIGHT.standing(m.e.camera.position); m.h.stream(P.SEES[zone], m.e.sight); assert.ok(m.begun.length && m.by(m.begun[0]).places[0].covers.some((c) => on.includes(c)), `${id}: ${m.begun}`) }
})
test('behind the closed doors to the bridges it does not grow dark again when the Round comes, in both small rooms, whichever way one looks', () => {
  for (const [id, room, stair] of [['treasury', 'mouth-south', 'mouth-up-west'], ['drawers', 'mouth-north', 'mouth-up-east']] as const) for (const stop of ['mouth', 'house']) {
    const m = museum(), [x, z, yaw, , y] = arriveAt(id); P.THE_GONG.set(stop); m.e.camera.rotation.set(0, (-yaw * Math.PI) / 180, 0, 'YXZ'); const zone = m.at(x, y, z), way = room === 'mouth-south' ? 1 : -1; set({ phase: 'walk' }); assert.ok(P.SIGHT.standing(m.e.camera.position).includes(room), id); m.e.hidden = m.e.unseen = false; m.e.post.fade = 1
    const to = way > 0 ? 'cross-4' : 'cross-0'; Object.assign(m.by(stair).places[0], { steps: [{ userData: { dusk: to, air: true, leaf: { way: { from: room, to, at: [0, way * 25.5], out: [0, way], wide: 2.4 }, level: 0 } }, material: { uniforms: { uDusk: { value: 1 } } } }] }); m.by(stair).state = 'here'
    for (const k of ['round', 'fire-up-west', 'fire-up-east', 'gong', 'mouth-up-east', 'mouth-up-west'] as const) { if (k !== stair && k.startsWith('mouth-up')) continue; const s = m.by(k); if (s) s.state = 'here'; for (let a = 0; a < 8; a++) { m.e.camera.rotation.set(0, (a * Math.PI) / 4, 0, 'YXZ'); m.e.camera.updateMatrixWorld(); assert.deepEqual(m.h.awaits(zone, m.e.sight).filter((q) => !q.startsWith('fire-up')), [], `${id}, the gong at ${stop}, after ${k}`) } }
  }
  P.THE_GONG.set('mouth')
})
test('the band as the museum builds it is closed all round every bell, and no railing comes through it at a corner', () => {
  const shapes = new Map(P.LAYOUT.rooms.map((r) => [r.id as string, outline(r.shape)])), holds = (id: string, x: number, z: number) => !!shapes.get(id)?.holds(x, z), h = Object.create(House.prototype) as { closedRound(w: object, floor: number, rise?: number): { band: { position: number[]; index: number[] }; depth: [number, number] } }
  for (const { id, centre } of P.PLAN.bells) {
    const doors: number[][] = [], band_: number[][] = []; for (const d of P.LAYOUT.doors) { const from = d.a === id ? d.b : d.b === id ? d.a : null; if (!from) continue; const way = atBell(ends([d], new Set([from]), () => false, holds)[0], holds), { band, depth } = h.closedRound(way, 0, 1.2), c = underRim(way, 0, depth, 1.2); doors.push([c[0], c[2], c[3], c[5]]); for (let i = 0; i < band.index.length; i += 6) band_.push([band.index[i], band.index[i + 1]].flatMap((k) => [band.position[k * 3], band.position[k * 3 + 2]])) }
    const walls = [...doors, ...band_]; for (let a = 0; a < 720; a++) { const u = Math.sin((a * Math.PI) / 360), w = Math.cos((a * Math.PI) / 360); assert.ok(walls.some(([x0, z0, x1, z1]) => { const ax = x0 - centre[0], az = z0 - centre[1], ex = x1 - x0, ez = z1 - z0, D = u * ez - w * ex, k = (ax * ez - az * ex) / D, m = (ax * w - az * u) / D; return k > 0 && m > -1e-3 && m < 1.001 }), `${id}: open at ${a / 2} degrees`) }
    const o = shapes.get(id)!; for (const [x0, z0, x1, z1] of band_) for (const k of [0, 0.5, 1]) { const x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k; assert.ok(o.depth(x, z) > 0.36, `${id}: ${o.depth(x, z)} from the edge`) }
  }
})
test('the closed doors of a small bell wait for what one sees from it, and for nothing that the great Bell hides: the three farthest of the seven others but for two wide strips, and of the Hold only what is not behind the core', () => {
  const bells = P.PLAN.bells.map((b) => b.id as string), sees = (b: string, l: string[]) => l.filter((q) => q !== b && !behindTheCore(b, q)); for (const b of bells) assert.equal(sees(b, bells).length, b === 'copper' || b === 'brass' ? 5 : 4, `${b}: ${sees(b, bells)}`); assert.deepEqual(sees('copper', bells).sort(), ['brass', 'bronze', 'gold', 'silver', 'thread']); assert.ok(!behindTheCore('brass', 'gold'))
  for (const b of ['copper', 'gold']) assert.deepEqual(sees(b, ['hold-out', 'hold-bridge', 'hold-engine', 'hold-steam', 'hold-water']), [], b); for (const b of ['thread', 'iron']) assert.deepEqual(sees(b, ['hold-out', 'hold-bridge', 'hold-engine']), ['hold-out', 'hold-bridge', 'hold-engine'], b); for (const b of bells) for (const q of ['cross-0', 'cross-4', 'lip-east', 'span-north', 'copper-nothing']) assert.ok(!behindTheCore(b, q), `${b}: ${q}`)
})
