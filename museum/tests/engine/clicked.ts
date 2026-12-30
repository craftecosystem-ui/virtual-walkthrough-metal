import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { arriveAt } from '../../src/metal/sutradhar/shown'
import { leaveBare } from '../../src/metal/world/bare'
import { Body, REST } from '../../src/metal/world/body'
import { PIECES } from '../../src/metal/world/collection'
import * as P from '../../src/metal/world/plan'
import { colliderOf } from '../../src/metal/world/rough'
import { plainId } from '../../src/metal/world/twins'
import { Way } from '../../src/metal/world/way'
import { theRough } from '../../src/metal/engine/plain'
import { SIGN, signFor } from '../../src/metal/engine/pointers'
import { set } from '../../src/metal/engine/state'
import type { Placed } from '../../src/metal/engine/works'

/* A click on a work from further off walks up to it, and the work opens on arriving. Asked at the place where one arrives in the hall below, 5.9 m from the bust of Cosimo. */
;(globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame ??= () => 0
const { Engine } = await import('../../src/metal/engine/engine'), { Works } = await import('../../src/metal/engine/works'), { Visitor } = await import('../../src/metal/engine/visitor'), { aimAt } = await import('../../src/metal/engine/walkto')
interface Info { covers: string[]; stands?: Record<string, { top: number; at?: [number, number]; turn?: number; tilt?: P.Tilt; shift?: number[]; work?: string }>; blocked?: { x: number; z: number; r: number; y0: number; y1: number }[] }
const { rooms } = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, Info> }
for (const r of Object.values(rooms)) { for (const [id, s] of Object.entries(r.stands ?? {})) P.raise(id, s.top, s.at, s.turn, s.tilt, s); leaveBare(r.stands, r.covers) }
P.THE_GONG.set('mouth')
const V = THREE.Vector3, camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.12, 200), c = colliderOf(theRough()), pos = new V(), opened: string[] = []; c.movers = [P.THE_GONG]
const body = new Body(c), e = Object.create(Engine.prototype) as InstanceType<typeof Engine>
for (const [k, value] of Object.entries({ camera, scene: new THREE.Scene(), u: { uExpo: { value: 1 } }, lights: { expo: () => ({ value: 1 }) }, house: { clearTo: () => true, ofSlot: () => ({}), lampsOn: () => null, doors: { stops: false, lets: () => true }, furniture: Object.values(rooms).flatMap((r) => r.blocked ?? []) }, inspect: null, sight: null, stall: { aim: () => null }, visitor: { pos, body }, openPiece: (id: string) => opened.push(id) })) Object.defineProperty(e, k, { value, writable: true, configurable: true })
const works = new Works(e); Object.defineProperty(e, 'works', { value: works }); works.set(PIECES); const way = new Way(c)
const v = Object.create(Visitor.prototype) as { click(n: THREE.Vector2): void; travel(t: unknown, dt: number, ask: unknown): void; trip: { id: string } | null; yaw: number; pitch: number; to: { yaw: number; pitch: number } }
Object.assign(v, { e, pos, body, way, trip: null, marks: null, yaw: 0, pitch: 0, to: { yaw: 0, pitch: 0 } })
const stand = (x: number, y: number, z: number) => { c.movers = [P.THE_GONG]; body.place(x, y, z); body.v.set?.(0, 0, 0); pos.copy(body.p as never); camera.position.set(pos.x, pos.y + P.EYE, pos.z); v.trip = null; opened.length = 0; set({ zone: P.zoneIn(pos.x, pos.y + 1, pos.z) as P.ZoneId, phase: 'walk' }) }
const look = (at: THREE.Vector3) => { camera.lookAt(at); camera.updateMatrixWorld(true); const u = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); v.yaw = v.to.yaw = -u.y; v.pitch = v.to.pitch = u.x }
/** Walks on until something opens or the walk is over, and tells after how many seconds. */
const walks = (most = 25) => { const from = { x: pos.x, z: pos.z }; let t = 0; for (; t < most && !opened.length && v.trip; t += 1 / 30) { const ask = { ...REST }; v.travel(v.trip, 1 / 30, ask); body.step(1 / 30, ask); pos.copy(body.p as never); const k = 1 - Math.exp(-14 / 30); v.yaw += (v.to.yaw - v.yaw) * k; v.pitch += (v.to.pitch - v.pitch) * k } return { t, way: Math.hypot(pos.x - from.x, pos.z - from.z), opened: opened[0] ?? null } }
const named = (id: string) => [...works.aims].filter((q) => plainId(q.piece.id) === id), far = (q: Placed) => Math.hypot(q.mid.x - pos.x, q.mid.z - pos.z), hand = (n: THREE.Vector2) => { const a = aimAt(e, n), s = signFor(a, true); return `${a ? (a.k === 'work' ? `${a.id}${a.far ? ' from here' : ''}` : a.k) : 'nothing'}, ${s === SIGN.open ? 'hand' : s === SIGN.walk ? 'feet' : 'other'}` }

test('the bust of Cosimo from where one arrives in the hall below: the pointer is the hand, one walks up to it, and it opens on arriving', () => {
  const [x, z, yaw, , y] = arriveAt('round'); stand(x, y, z); console.log(`arrives at ${x}, ${z}, looks ${yaw}`); console.log('near:', [...works.aims].filter((q) => q.slot.zone === 'round').map((q) => [plainId(q.piece.id), far(q)] as const).sort((a, b) => a[1] - b[1]).slice(0, 10).map(([i, d]) => `${i} ${d.toFixed(1)}`).join(', '))
  for (const q of named('smkDEP48')) {
    console.log(`bust ${q.root.name} at ${q.mid.toArray().map((k) => k.toFixed(2))}, stand ${q.slot.id}, ${far(q).toFixed(2)} m, radius ${q.radius.toFixed(2)}, tall ${q.tall}`); look(q.mid); const mid = new THREE.Vector2()
    for (const [dx, dy] of [[0, 0], [20, 0], [-20, 0], [40, 0], [-40, 0], [80, 0], [-80, 0], [160, 0], [-160, 0], [0, 40], [0, -40], [0, 80], [0, -80], [0, 140]]) { const n = new THREE.Vector2((dx / 1536) * 2, (-dy / 864) * 2); console.log(`${dx}, ${dy} points beside its middle: ${hand(n)}`) }
    v.click(mid); console.log(`click: ${opened.length ? 'opens at once' : v.trip ? `walks, for ${v.trip.id || 'the floor'}` : 'nothing'}`); const w = walks(); console.log(`after ${w.t.toFixed(1)} s and ${w.way.toFixed(1)} m: ${w.opened}`); assert.equal(w.opened, 'smkDEP48')
    /* the second click of that walk: from there, aimed at the small work beside the bust */ const at = [pos.x, pos.y, pos.z] as const; for (const k of named('41d25920')) { console.log(`stands at ${at.map((n) => n.toFixed(2))}, ${far(q).toFixed(1)} m from the bust, ${far(k).toFixed(1)} m from 41d25920`); stand(...at); look(k.mid); console.log(`aimed at the middle of 41d25920 from there: ${hand(mid)}`) }
    for (const s of [0.3, 0.6, 0.9, 1.2, 1.5]) { stand(x, y, z); look(q.mid); v.click(mid); walks(s); console.log(`${s} s after the click: ${far(named('41d25920')[0]).toFixed(1)} m from 41d25920, ${opened[0] ?? 'nothing open yet'}`) }
    stand(x, y, z)
  }
  assert.ok(named('smkDEP48').length)
})
test('a click on each work of the hall below from 2, 5 and 8 m opens that work, at once or on arriving', () => {
  const wrong: string[] = [], tell: string[] = []; for (const d of [2, 5, 8]) { let asked = 0, once = 0, longest = 0
    for (const q of [...works.aims].filter((k) => k.slot.zone === 'round')) for (let a = 0; a < 8; a++) {
      const x = q.mid.x + Math.sin((a * Math.PI) / 4) * d, z = q.mid.z + Math.cos((a * Math.PI) / 4) * d; if (P.zoneIn(x, q.slot.y > 1.5 ? 1 : 1, z) !== 'round' || Math.hypot(x, z) > 20 || Math.hypot(x, z) < 11) continue; stand(x, 0, z); if (Math.hypot(pos.x - x, pos.z - z) > 0.3 || Math.abs(pos.y) > 0.3) continue; look(q.mid)
      const on = aimAt(e, new THREE.Vector2()); if (on?.k !== 'work' || on.id !== plainId(q.piece.id)) continue; asked++; v.click(new THREE.Vector2()); if (opened.length) once++; const w = walks(); longest = Math.max(longest, w.t); if (w.opened !== plainId(q.piece.id)) wrong.push(`${plainId(q.piece.id)} from ${d} m, ${a * 45}: ${w.opened} after ${w.t.toFixed(1)} s`); break
    }
    tell.push(`${d} m: ${asked} clicked, ${once} open at once, the others after ${longest.toFixed(1)} s at most`)
  }
  console.log(tell.join('\n')); assert.deepEqual(wrong, [])
})
test('the copper dagger in the Blade opens from the edge of the wheat, 5 m away, with the bodies of all stands in the way', () => {
  const was = c.posts; (e as unknown as { settlePosts(): void }).settlePosts()
  try { stand(21.14, 20.8, 1.28); look(named('2e3160e8')[0].mid); v.click(new THREE.Vector2()); const w = walks(); assert.equal(w.opened, '2e3160e8'); assert.ok(w.t < 4 && w.way > 3, `${w.t} s, ${w.way} m`) } finally { c.posts = was }
})
