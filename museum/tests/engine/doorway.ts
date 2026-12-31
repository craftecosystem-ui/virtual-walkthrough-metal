import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import type { Engine } from '../../src/metal/engine/engine'
import { behindLeaf } from '../../src/metal/engine/dusk'
import { House, leavesOf, onGong } from '../../src/metal/engine/house'
import { moment, renew } from '../../src/metal/engine/moment'
import { look } from '../../src/metal/engine/sight'
import { get, set } from '../../src/metal/engine/state'
import { arrival, beforeStation, beforeWork } from '../../src/metal/world/before'
import { MACHINES } from '../../src/metal/world/machines'
import { PLACES } from '../../src/metal/ui/plan2d'
import * as P from '../../src/metal/world/plan'

/* The house itself with the list of rooms that is delivered, on a machine without a screen: no file of a room is fetched, the test says which rooms are here. */
interface Room { id: string; state: string; far?: Room; of?: Room; places: { covers: string[]; steps: unknown[] }[] }
interface Asks { suites: Room[]; opens(id: string): boolean; hollow(z: P.ZoneId, s: unknown): Room[]; missing(e: object): Room[]; needed(s: Room, z: P.ZoneId, s_: unknown, all: boolean, tube: boolean): boolean; there(z: P.ZoneId, s: unknown, all?: boolean, tube?: boolean): boolean; passes(e: THREE.Vector3 | null): void; closesMouth(): void; mouth: string | null; lacksAir(s: Room): boolean; ahead_: null; waitedIn(r: ReadonlySet<string>, z: P.ZoneId, s: unknown, own: boolean): ReadonlySet<string>; leavesAhead(): { leaf: { way: { to: string } } }[] }
const nothing = (): unknown => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : nothing()), apply: () => null })
const e = { scene: new THREE.Scene(), tier: 'low', u: {}, camera: new THREE.PerspectiveCamera(), post: { fade: 0, shut: 1 }, hidden: true, unseen: true, stocked: true, film: { playing: false }, flight: null, sight: null as unknown, visitor: { pos: new THREE.Vector3(), yaw: 0 }, gl: { getContext: nothing, extensions: { has: () => false, get: () => null }, capabilities: { getMaxAnisotropy: () => 1, maxTextureSize: 4096 }, initTexture() {} } }
const fetched = globalThis.fetch; globalThis.fetch = (async (u: unknown) => new Response(readFileSync(`public${String(u).replace(/^https?:\/\/[^/]+/, '').split('?')[0]}`))) as typeof fetch
const made = new House(e as unknown as Engine); await made.open(); globalThis.fetch = fetched
Object.defineProperty(made, 'held', { get: () => 0 }) /* nothing is laid on a card here */; const h = made as unknown as Asks, LEAVES = leavesOf(), here = (id: string) => h.suites.some((s) => !s.far && !s.of && s.state === 'here' && s.places.some((p) => p.covers.includes(id))), built = (id: string) => h.suites.some((s) => s.places.some((p) => p.covers.includes(id)))
/** Whoever is here has its leaves, open or closed as the room behind them is here or not. */
const hang = () => { renew(); h.ahead_ = null; for (const s of h.suites) for (const p of s.places) p.steps = s.state !== 'here' || s.far ? [] : LEAVES.filter((l) => p.covers.includes(l.way.from) && !p.covers.includes(l.way.to) && built(l.way.to)).map((l) => ({ name: 'leaf', visible: true, userData: { leaf: l, dusk: l.way.to }, material: { uniforms: { uDusk: { value: h.opens(l.way.to) ? 0 : 1 } } } })); renew() }
const stand = (x: number, y: number, z: number, covered: boolean) => { const zone = P.zoneIn(x, y + 1, z); e.camera.position.set(x, y + P.EYE, z); e.visitor.pos.set(x, y, z); e.hidden = e.unseen = covered; e.post.fade = covered ? 0 : 1; set({ phase: 'walk', zone }); e.sight = look({ x, y: y + P.EYE, z }); renew(); return zone }
/** Under the cover: what it asks for comes, until it asks for nothing more. Gives false where the place is in no room that is built. */
function arrive(x: number, y: number, z: number) {
  for (const s of h.suites) s.state = 'away'; h.passes(null); const zone = stand(x, y, z, true); h.closesMouth()
  for (let k = 0; k < 40; k++) { hang(); const need = moment(() => new Set([...h.suites.filter((s) => s.state !== 'here' && h.needed(s, zone, e.sight, onGong(zone), !get().eager)), ...h.missing({ x, y: y + P.EYE, z }), ...h.hollow(zone, e.sight)])); if (!need.size) return zone; for (const s of need) s.state = 'here' }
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
/** What one sees by turning round, from room to room through every passage that nothing closes, and that stands there in no form. Closed are: a leaf before which one stands, while the room behind it is on its way; the leaves onto the Hold's bridges, while the open air or the crossings are; the mouths of the bell one is in; the plates over the pit (pit.ts); from the open air the lamplit halls behind the doors of the core. A small bell seen from out there fades in when it is finished. */
function open(x: number, y: number, z: number, zone: string): string[] {
  const eye = { x, y: y + P.EYE, z }, sees = (e.sight as { rooms: ReadonlySet<string> } | null)?.rooms ?? new Set<string>(), own = (id: string) => h.suites.filter((s) => !s.far && !s.of && s.places.some((p) => p.covers.includes(id))), any = (id: string) => here(id) || h.suites.some((q) => !!q.far && q.state === 'here' && own(id).includes(q.far)), bells: string[] = P.PLAN.bells.map((b) => b.id), out = ['chain', 'gate', 'cymbals', 'carillon', 'bazaar', 'start'].includes(zone) || /^(?:causeway|chain|gate|start|stair-|lip-|span-|landing-)/.test(P.SIGHT.standing(eye)[0] ?? ''), air = h.suites.some((s) => h.lacksAir(s)), wrong: string[] = []
  const on = P.SIGHT.standing(eye).filter(built), row = on.filter(any), met = new Set<string>(row); if (on.length && !row.length) wrong.push(`stands in ${on}`)
  for (let a = row.pop(); a; a = row.pop()) for (const d of P.LAYOUT.doors) {
    const b = d.a === a ? d.b : d.b === a ? d.a : null; if (!b || met.has(b) || !sees.has(b) || !built(b) || a === 'gong' || b === 'gong' || (h.mouth === a && b.startsWith('cross-'))) continue
    const leaf = LEAVES.filter((l) => l.way.from === a && l.way.to === b), before = leaf.length > 0 && !leaf.some((l) => (behindLeaf(l.way, l.level, eye) ?? -1) > 0)
    if (before && here(a) && (!here(b) || (air && /^hold-(?:engine|east|west)$/.test(a) && b.startsWith('hold-bridge')) || (/^market-(?:north|south)$/.test(b) && !(any('span-south') && here('gate'))) /* the door to a landing opens with the bridge behind it */)) continue
    if (any(b)) { met.add(b); row.push(b); continue } if (!here(a) && (!a.startsWith('cross-') || b.startsWith('mouth-')) /* a light form has its doors closed */) continue; if (out && bells.includes(b)) continue
    met.add(b); wrong.push(`${a} opens onto ${b}`)
  }
  return wrong
}
/** The loading itself, with files that come at once: whatever the cover waits for has to be asked for by it, and once here the memory rule must not take it away again. One place for every different list of rooms. */
const asked = new Set<string>(), vain = new Map<string, string>()
function never(x: number, y: number, z: number, zone: P.ZoneId) {
  const key = `${zone} ${P.SIGHT.standing(e.camera.position)} ${h.suites.filter((s) => s.state === 'here').map((s) => s.id)}`; if (asked.has(key)) return; asked.add(key); const was = h.suites.map((s) => s.state), at = `${x.toFixed(1)},${z.toFixed(1)},${y.toFixed(1)}`
  const m = h as unknown as { bring(s: Room): Promise<void>; clear(s: Room): void; stands(): void; stream(z: readonly P.ZoneId[], s: unknown): void; makeRoom(held: number, now: number, s: unknown, hand: boolean): boolean; next: object; seen?: number }, waits = () => h.suites.filter((s) => s.state !== 'here' && h.needed(s, zone, e.sight, onGong(zone), !get().eager)).concat(h.missing({ x, y: y + P.EYE, z })), own = { bring: m.bring, clear: m.clear, stands: m.stands, next: m.next }
  Object.assign(m, { bring: (s: Room) => { s.state = 'here'; return Promise.resolve() }, clear: (s: Room) => { s.state = 'away' }, stands: () => {}, next: { busy: false, want() {}, cut() {} } })
  try {
    for (const s of h.suites) s.state = 'away'; let quiet = 0; for (let n = 0; n < 300 && quiet < 6; n++) { hang(); if (!waits().length) break; const k = h.suites.filter((s) => s.state === 'here').length; m.stream(P.SEES[zone], e.sight); quiet = h.suites.filter((s) => s.state === 'here').length === k ? quiet + 1 : 0 }
    hang(); for (const s of waits()) if (!vain.has(`never asked for: ${s.id}`)) vain.set(`never asked for: ${s.id}`, at)
    for (const s of h.suites) { s.state = 'here'; Object.assign(s, { seen: -1e9 }) } hang(); for (let n = 0; n < h.suites.length && m.makeRoom(1e12, performance.now(), e.sight, true); n++) hang(); for (const s of waits()) if (!vain.has(`given back: ${s.id}`)) vain.set(`given back: ${s.id}`, at)
  } finally { Object.assign(m, own); h.suites.forEach((s, i) => { s.state = was[i] }); hang() }
}
/** What the cover of the thirteenth release waited for, by the zone and the rooms one stands in, read at all these places from its own code (waited.json). The cover may wait for more only for one of these reasons, for each of which that release showed a hole: at the north door of the Round it once waited for 13 rooms more, and took 70 s instead of 17. */
const WAITED = JSON.parse(readFileSync('tests/engine/waited.json', 'utf8')) as Record<string, string>
function longer(x: number, y: number, z: number, zone: P.ZoneId): string[] | null {
  const eye = { x, y: y + P.EYE, z }, on = P.SIGHT.standing(eye), was = WAITED[`${zone} ${on.join('+')}`]; if (was === undefined) return null
  const known = new Set(was.split(' ')), sill = on.some((id) => id.startsWith('cross-')) && on.some((id) => P.PLAN.bells.some((b) => b.id === id)), bridge = on.some((id) => id.startsWith('hold-bridge')), over = LEAVES.filter((l) => (behindLeaf(l.way, l.level, eye) ?? -1) > 0).map((l) => l.way.to)
  return h.suites.filter((s) => s.state === 'here' && !known.has(s.id)).filter((s) => !(
    /* the light form of the Lip or of the ring of bridges, a few megabytes: a strip of sky stood in its place */ s.id === 'lip-far' || s.id === 'crossings-far' ||
    /* where that release waited for the open air already, the light forms of what hangs in it: through the open door one saw it without them */ (known.has('outside') && !!s.far) ||
    /* on the sill of a small bell nothing closes the view to the open air: one saw the bare sky where the great Bell and the other small ones hang */ (sill && (s.id === 'outside' || !!s.far)) ||
    /* the bridges of the Hold hang in the open air too, between its halls and the ring */ (bridge && (!!s.far || s.id === 'crossings' || /^hold-(?:east|west)$/.test(s.id))) ||
    /* in a doorway, past its leaf: that one room, and nothing beyond it */ (!s.far && s.places.some((p) => p.covers.some((c) => over.includes(c)))))).map((s) => `${s.id} from ${on.join('+')}`)
}
test('wherever one is set down, on every step of the plan and at every place the museum itself leads to, all that one sees by turning round is here before the cover lifts', () => {
  const at = new Map<string, readonly [number, number, number]>(), add = (x: number, y: number, z: number, name: string) => { if (P.walkable(x, z, y)) at.set(`${x.toFixed(1)} ${P.groundY(x, z, y).toFixed(1)} ${z.toFixed(1)}`, [x, P.groundY(x, z, y), z]); else named.push(name) }, named: string[] = [], pose = (name: string, p: readonly number[] | null | undefined) => { if (p) add(p[0], p[4], p[1], name) }
  for (const z of P.ZONES) pose(z.id, arrival(z.id)); for (const s of P.SLOTS) pose(s.id, beforeWork([], s, 1)); for (const s of [...P.STATIONS, ...MACHINES]) pose(s.id, beforeStation([], s.id))
  for (const [f, l] of Object.entries(PLACES)) for (const p of l as { id: string; pose?: number[] }[]) pose(`${f} ${p.id}`, p.pose); const led = at.size; assert.ok(led > 150, `${led}`)
  for (let x = -90; x <= 90; x += 2) for (let z = -90; z <= 90; z += 2) for (let y = -60; y <= 70; y += 1.5) if (P.walkable(x, z, y) && Math.abs(P.groundY(x, z, y) - y) < 1.6) add(x, y, z, 'grid')
  const wrong = new Map<string, string>(), more = new Map<string, string>(); let compared = 0; for (const [x, y, z] of at.values()) { const zone = arrive(x, y, z), extra = longer(x, y, z, zone); if (extra) { compared++; for (const id of extra) if (!more.has(id)) more.set(id, `${x.toFixed(1)},${z.toFixed(1)},${y.toFixed(1)}`) } never(x, y, z, zone); for (const w of open(x, y, z, zone)) if (!wrong.has(w)) wrong.set(w, `${x.toFixed(1)},${z.toFixed(1)},${y.toFixed(1)}`) }
  assert.ok(at.size > 4500, `${at.size}`); assert.deepEqual([...wrong], []); assert.ok(asked.size > 100, `${asked.size}`); assert.deepEqual([...vain], [], 'the cover waits for ever')
  assert.ok(compared > at.size * 0.98, `${compared} of ${at.size}`); assert.deepEqual([...more], [], 'the cover waits for more than the thirteenth release did, without a reason that is written down')
})
test('set down on the gong the cover waits for the gong, the shaft, what lies open to it and the hall at whose level it hangs, not for what the closed gates of the other halls hide; and that is all that whoever walks onto it needs', () => {
  const was = P.THE_GONG.stops.find((q) => Math.abs(q.y - P.THE_GONG.y) < 0.1)?.id
  try {
    for (const stop of P.THE_GONG.stops) for (const [x, z] of [[0, 7.4], [0, -7.4], [7.4, 0], [0, 0.5]]) {
      P.THE_GONG.set(stop.id); const there = arrive(x, stop.y, z), got = h.suites.filter((s) => s.state === 'here').map((s) => s.id), at = `${stop.id} ${x} ${z}`
      assert.ok(got.includes('gong') && got.some((id) => id.startsWith('shaft-')), at); const sees = (e.sight as { rooms: ReadonlySet<string> }).rooms, works = [...h.waitedIn(sees, there, e.sight, true)]; assert.deepEqual(works.filter((id) => built(id) && id !== 'shaft' && !here(id)), [], `${at}: works waited for in a hall that is not here`); if (stop.id === 'mouth') assert.ok(works.includes('round') && !works.includes('market-west') && sees.has('market-west'), at); assert.ok(got.length <= 16, `${at}: ${got}`); if (z !== 0.5) assert.ok(stop.id === 'mouth' ? here('round') : here(`${stop.id}-hall-south`), `${at}: the hall it hangs in`)
      const zone = stand(x, stop.y, z, false); hang(); h.passes(e.camera.position); renew(); assert.ok(h.there(zone, e.sight), `${at}: dark on foot`); assert.deepEqual(h.hollow(zone, e.sight).map((s) => s.id), [], at)
    }
  } finally { if (was) P.THE_GONG.set(was) }
})
test('whoever presses “Enter without waiting” on the gong is let in with the hall, the gong and the light forms of the shaft, which the loading fetches then, and stands in no dark after it', () => {
  const was = P.THE_GONG.stops.find((q) => Math.abs(q.y - P.THE_GONG.y) < 0.1)?.id; set({ eager: true })
  try {
    for (const stop of P.THE_GONG.stops) for (const z of [7.4, -7.4]) {
      P.THE_GONG.set(stop.id); arrive(0, stop.y, z); const got = h.suites.filter((s) => s.state === 'here'), at = `${stop.id} ${z}: ${got.map((s) => s.id)}`
      assert.ok(got.some((s) => s.id === 'gong') && got.some((s) => /^shaft-.*-far$/.test(s.id)), at); assert.ok(!got.some((s) => /^shaft-[a-z]+$/.test(s.id)), at); for (const s of h.suites) if (/^shaft-/.test(s.id) && s.state !== 'here' && h.needed(s, 'gong' as P.ZoneId, e.sight, onGong('gong'), true)) assert.fail(`${at}; still fetched: ${s.id}`)
      const zone = stand(0, stop.y, z, false); hang(); h.passes(e.camera.position); renew(); assert.ok(h.there(zone, e.sight), at); assert.deepEqual(h.hollow(zone, e.sight).map((s) => s.id), [], at)
    }
  } finally { set({ eager: false }); if (was) P.THE_GONG.set(was) }
})
test('no shut leaf waits for ever: whoever stands before it on foot has all it hides asked for, and it opens, also while other rooms are on their way that never come', () => {
  const m = h as unknown as { bring(s: Room): Promise<void>; clear(s: Room): void; stands(): void; stream(z: readonly P.ZoneId[], s: unknown): void; holdDoors(t: number, l: () => boolean): void; doors: { on: boolean }; next: object }, own = { bring: m.bring, clear: m.clear, stands: m.stands, next: m.next }, was = m.doors.on, shut: string[] = []; let n = 0
  Object.assign(m, { bring: (s: Room) => { s.state = s.id === 'copper-far' ? 'coming' : 'here'; return Promise.resolve() }, clear: (s: Room) => { s.state = 'away' }, stands: () => {}, next: { busy: false, want() {}, cut() {} } }); m.doors.on = true
  try {
    for (const { way, level } of LEAVES) {
      if (!built(way.from) || !built(way.to)) continue; const x = way.at[0] - way.out[0], z = way.at[1] - way.out[1]; if (!P.walkable(x, z, level)) continue; const y = P.groundY(x, z, level); if (Math.abs(y - level) > 0.6) continue
      arrive(x, y, z); for (const s of h.suites) if (s.places.some((p) => p.covers.includes(way.to)) && !s.places.some((p) => p.covers.includes(way.from))) s.state = 'away'; const zone = stand(x, y, z, false), yaw = Math.atan2(way.out[0], -way.out[1]); e.visitor.yaw = yaw; e.camera.rotation.set(0, -yaw, 0, 'YXZ'); e.camera.updateMatrixWorld(); n++
      let k = 0; for (; k < 1500; k++) { hang(); m.holdDoors(k * 100, () => false); renew(); if (h.opens(way.to)) break; m.stream(P.SEES[zone], e.sight) } if (k === 1500) shut.push(`${way.from} to ${way.to}`)
    }
  } finally { Object.assign(m, own); m.doors.on = was; e.visitor.yaw = 0; e.camera.rotation.set(0, 0, 0) }
  assert.ok(n > 20, `${n}`); assert.deepEqual([...new Set(shut)], [])
})
test('before a door with a bridge behind it the cover lifts as soon as the hall is here, and the door stays shut until the bridge is; before every other door it waits for the room behind', () => {
  const lands = (x: number, y: number, z: number, yaw: number) => { e.visitor.yaw = (yaw * Math.PI) / 180; arrive(x, y, z); hang(); return [h.suites.filter((s) => s.state === 'here').map((s) => s.id), h.leavesAhead().map((l) => l.leaf.way.to)] }
  try {
    assert.deepEqual(lands(0, 15.4, 18.5, 180), [['market'], []]); assert.deepEqual(lands(0, 15.4, -18.5, 0), [['market'], []]); for (const id of ['outside', 'lip', 'market-up-west']) for (const s of h.suites) if (s.id === id) s.state = 'here'; hang(); e.visitor.yaw = Math.PI; stand(0, 15.4, 18.5, true); assert.deepEqual(h.leavesAhead().map((l) => l.leaf.way.to), ['market-south'], 'the bridge is here: the door opens before the cover lifts')
    const [house, door] = lands(0, 8.6, 18.5, 180); assert.deepEqual(door, ['house-south']); assert.ok(house.length > 1, `${house}`)
  } finally { e.visitor.yaw = 0 }
})
