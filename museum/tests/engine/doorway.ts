import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import type { Engine } from '../../src/metal/engine/engine'
import { behindLeaf } from '../../src/metal/engine/dusk'
import { House, leavesOf } from '../../src/metal/engine/house'
import { renew } from '../../src/metal/engine/moment'
import { look } from '../../src/metal/engine/sight'
import { set } from '../../src/metal/engine/state'
import * as P from '../../src/metal/world/plan'

/* The house itself with the list of rooms that is delivered, on a machine without a screen: no file of a room is fetched, the test says which rooms are here. */
interface Room { id: string; state: string; far?: Room; of?: Room; places: { covers: string[]; steps: unknown[] }[] }
interface Asks { suites: Room[]; opens(id: string): boolean; hollow(z: P.ZoneId, s: unknown): Room[]; missing(e: object): Room[]; needed(s: Room, z: P.ZoneId, s_: unknown, all: boolean, tube: boolean): boolean; there(z: P.ZoneId, s: unknown, all?: boolean, tube?: boolean): boolean; passes(e: THREE.Vector3 | null): void }
const nothing = (): unknown => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : nothing()), apply: () => null })
const e = { scene: new THREE.Scene(), tier: 'low', u: {}, camera: new THREE.PerspectiveCamera(), post: { fade: 0, shut: 1 }, hidden: true, unseen: true, stocked: true, film: { playing: false }, flight: null, sight: null as unknown, visitor: { pos: new THREE.Vector3(), yaw: 0 }, gl: { getContext: nothing, extensions: { has: () => false, get: () => null }, capabilities: { getMaxAnisotropy: () => 1, maxTextureSize: 4096 }, initTexture() {} } }
const fetched = globalThis.fetch; globalThis.fetch = (async (u: unknown) => new Response(readFileSync(`public${String(u).replace(/^https?:\/\/[^/]+/, '').split('?')[0]}`))) as typeof fetch
const made = new House(e as unknown as Engine); await made.open(); globalThis.fetch = fetched
const h = made as unknown as Asks, LEAVES = leavesOf(), here = (id: string) => h.suites.some((s) => !s.far && !s.of && s.state === 'here' && s.places.some((p) => p.covers.includes(id))), built = (id: string) => h.suites.some((s) => s.places.some((p) => p.covers.includes(id)))
/** Whoever is here has its leaves, open or closed as the room behind them is here or not. */
const hang = () => { renew(); for (const s of h.suites) for (const p of s.places) p.steps = s.state !== 'here' || s.far ? [] : LEAVES.filter((l) => p.covers.includes(l.way.from) && !p.covers.includes(l.way.to) && built(l.way.to)).map((l) => ({ name: 'leaf', visible: true, userData: { leaf: l, dusk: l.way.to }, material: { uniforms: { uDusk: { value: h.opens(l.way.to) ? 0 : 1 } } } })); renew() }
const stand = (x: number, y: number, z: number, covered: boolean) => { const zone = P.zoneIn(x, y + 1, z); e.camera.position.set(x, y + P.EYE, z); e.visitor.pos.set(x, y, z); e.hidden = e.unseen = covered; e.post.fade = covered ? 0 : 1; set({ phase: 'walk', zone }); e.sight = look({ x, y: y + P.EYE, z }); renew(); return zone }
/** Under the cover: what it asks for comes, until it asks for nothing more. Gives false where the place is in no room that is built. */
function arrive(x: number, y: number, z: number) {
  for (const s of h.suites) s.state = 'away'; h.passes(null); const zone = stand(x, y, z, true)
  for (let k = 0; k < 40; k++) { hang(); const need = new Set([...h.suites.filter((s) => s.state !== 'here' && h.needed(s, zone, e.sight, zone === 'gong', true)), ...h.missing({ x, y: y + P.EYE, z }), ...h.hollow(zone, e.sight)]); if (!need.size) return zone; for (const s of need) s.state = 'here' }
  throw new Error(`at ${x} ${y} ${z} the cover asks without end`)
}
/** The rooms whose doorway one stands in, past the leaf that would hide them, and that are not here. */
const bare = (x: number, y: number, z: number) => LEAVES.filter((l) => (behindLeaf(l.way, l.level, { x, y: y + P.EYE, z }) ?? -1) > 0 && built(l.way.to) && !here(l.way.to)).map((l) => l.way.to)

test('whoever is set down in a doorway, past its leaves, sees the next room whole: the cover waits for it at every door', () => {
  let n = 0; const wrong: string[] = []
  for (const { way, level } of LEAVES) if (built(way.from) && built(way.to)) for (const k of [0.15, 0.4, 0.8, 1.2]) for (const s of [0, 0.6, -0.6]) {
    const x = way.at[0] + way.out[0] * k - way.out[1] * s, z = way.at[1] + way.out[1] * k + way.out[0] * s; if (!P.walkable(x, z, level)) continue; const y = P.groundY(x, z, level); if (Math.abs(y - level) > 0.6) continue
    n++; arrive(x, y, z); const b = bare(x, y, z); if (b.length) wrong.push(`${way.from} to ${way.to}, ${k}: ${b}`)
  }
  assert.ok(n > 500, `${n}`); assert.deepEqual([...new Set(wrong)], [])
})
test('whoever sets off at once from there, or from any place one is taken to, never sees a room that is not here', () => {
  const wrong: string[] = [], from: [string, number, number, number][] = [['north side of the Round', 0, 0, -22], ['south side of the Round', 0, 0, 22], ...Object.entries(P.ARRIVE).flatMap(([id, a]) => { const [room, [x, z]] = a as unknown as readonly [string, readonly number[]], r = P.LAYOUT.rooms.find((q) => q.id === room), y = typeof r?.y === 'function' ? r.y(x, z) : (r?.y ?? 0); return r && built(room) ? [[id, x, y, z] as [string, number, number, number]] : [] })]
  assert.ok(from.length > 15, `${from.length}`)
  for (const [name, x0, y0, z0] of from) for (let a = 0; a < 8; a++) {
    arrive(x0, y0, z0); let x = x0, y = y0, z = z0
    for (let d = 0; d < 12; d += 0.1) { const u = x + Math.sin((a * Math.PI) / 4) * 0.1, w = z - Math.cos((a * Math.PI) / 4) * 0.1; if (!P.walkable(u, w, y)) break; x = u; z = w; y = P.groundY(x, z, y); const zone = stand(x, y, z, false); hang(); h.passes(e.camera.position); renew(); if (!h.there(zone, e.sight)) break /* the last whole picture stays from here on */; const b = bare(x, y, z); if (b.length) { wrong.push(`${name}, direction ${a}, after ${d.toFixed(1)} m: ${b}`); break } }
  }
  assert.deepEqual(wrong, [])
})
test('on the bridges of the Hold one never stands over the bare sky: their doors stay closed, and no picture is shown there, until the open air and the crossing are here', () => {
  for (const way of [-1, 0, 1]) for (const id of ['outside', 'crossings']) {
    const a = (way * Math.PI) / 4, at = (r: number) => [Math.sin(a) * r, 0, -Math.cos(a) * r] as const, all = () => { for (const s of h.suites) s.state = 'here' }, go = () => { for (const s of h.suites) if (s.id === id || s.far?.id === id) s.state = 'away' }; let on = 0
    for (let r = 56; r > 32; r -= 0.5) { const [x, y, z] = at(r); if (!P.walkable(x, z, y)) continue; all(); hang(); h.passes(null); const zone = stand(x, y, z, false); hang(); assert.ok(h.there(zone, e.sight), `${way} ${r}: all is here`); go(); hang(); if (!P.SIGHT.standing(e.camera.position).some((q) => q.startsWith('hold-bridge'))) continue; on++; assert.equal(h.there(zone, e.sight), false, `${way} ${r}: ${id} is not here`) }
    assert.ok(on > 20, `${on}`)
    // from the hall behind the door, walking on: the picture that stays is one before the bridge
    all(); go(); hang(); h.passes(null); let last = 0; for (let r = 57; r > 32; r -= 0.1) { const [x, y, z] = at(r); if (!P.walkable(x, z, y)) continue; const zone = stand(x, y, z, false); hang(); h.passes(e.camera.position); renew(); if (!h.there(zone, e.sight)) break; last = r }
    const doors = LEAVES.filter((l) => l.way.to.startsWith('hold-bridge') && !l.way.from.startsWith('cross-')); assert.equal(doors.length, 3); assert.ok(last > 49, `${way}: seen without ${id} as far as ${last.toFixed(1)}`)
    if (id === 'crossings') { all(); for (const s of h.suites) if (s.id === id) s.state = 'away'; const zone = stand(...at(40), false); hang(); assert.ok(h.there(zone, e.sight), 'its light form is enough') }
  }
})
