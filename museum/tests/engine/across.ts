import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { acrossAir, awayOf, House, OUT_OF_DOORS } from '../../src/metal/engine/house'
import { set } from '../../src/metal/engine/state'
import { PLACES } from '../../src/metal/ui/plan2d'
import { arriveAt } from '../../src/metal/sutradhar/shown'
import * as P from '../../src/metal/world/plan'
import type { Seen } from '../../src/metal/world/sight'
import { openTo } from '../../src/metal/world/behind'

/* The rooms of the plan as they are packed: a bell, the crossings, the Lip, the Hold and the air outside, each with the parts it covers; what one sees across the air has its light far form beside it. */
interface Part { id: string; state: string; box?: THREE.Box3; far?: Part; gave?: boolean; seen: number; places: { covers: string[]; root: THREE.Object3D }[] }
interface Inside { there(z: P.ZoneId, s: Seen, all?: boolean, tube?: boolean): boolean; awaits(z: P.ZoneId, s: Seen, all?: boolean, tube?: boolean): string[]; stream(z: readonly P.ZoneId[], s: Seen): void; seen(s: Part, p: object, z: readonly P.ZoneId[], q: Seen): boolean; stands(s: Part, p: object, on: boolean): void }
type Info = Parameters<typeof acrossAir>[0]
const BELLS = new Set<string>(P.PLAN.bells.map((b) => b.id)), kin = (id: string) => (id.startsWith('cross-') ? 'crossings' : /^(lip|span|landing)-/.test(id) ? 'lip' : ['causeway', 'gate', 'chain', 'start', 'stair-west', 'stair-east'].includes(id) ? 'outside' : /-up-/.test(id) || id.startsWith('hold-') ? id : id.split('-')[0])
const TO_BELLS = new Set(['treasury', 'drawers'])
const HOME = new Map(P.LAYOUT.rooms.map((r) => [r.id, r.zone as string]))
const museum = (full = [0, 1e9]) => {
  const by = new Map<string, string[]>(); for (const r of P.LAYOUT.rooms) by.set(kin(r.id), [...(by.get(kin(r.id)) ?? []), r.id]); const l: Part[] = [], covered: [string, boolean][] = []
  for (const [id, covers] of by) {
    const info = { glb: `/rooms/${id}.glb`, covers, ...(BELLS.has(id) && { outer: { accepted: true } }) } as unknown as Info, one = (name: string, far?: Part): Part => ({ id: name, far, state: 'away', seen: 0, info, freed: 0, lost: -1e9, got: 0, pictures: [], box: new THREE.Box3(), places: [{ zones: new Set(covers.map((c) => HOME.get(c))), covers: far ? [] : covers, root: new THREE.Group(), light: { uFrame: { value: new THREE.Matrix4() } } }] }) as unknown as Part, s = one(id)
    l.push(s); if (acrossAir(info, covers)) l.push(one(`${id}-far`, s))
  }
  const e = { hidden: true, unseen: true, tier: 'medium', plain: { cover: (_: string[], on: boolean) => covered.push([_[0], on]) }, camera: new THREE.PerspectiveCamera(60), post: { fade: 0 } }, h = Object.create(House.prototype) as Inside, begun: string[] = []
  Object.assign(h, { doors: { asks: '', before: () => null, bell: () => true, shut: () => false }, raw: new Set(), suites: l, e, awaited: new Map(), calls: 0, pictures: { stream: () => {}, trim: () => {}, weight: 0 }, next: { want: () => {} }, clear: (s: Part) => { s.state = 'away' }, bring: (s: Part) => { begun.push(s.id); s.state = 'coming' } }); for (const [k, v] of [['held', full[0]], ['most', full[1]], ['small', false]] as const) Object.defineProperty(h, k, { value: v }); Object.defineProperty(h, 'count', { get: () => l.filter((s) => s.state === 'coming').length })
  return { h, e, l, begun, covered, by: (id: string) => l.find((q) => q.id === id)! }
}
/** Every place one can be set down in: each room by its name, and each point of the map. */
const ARRIVALS: [string, number[]][] = [...P.ZONES.map((z): [string, number[]] => [z.id, arriveAt(z.id)]), ...Object.entries(PLACES).flatMap(([f, l]) => (l as { id: string; pose?: number[] }[]).flatMap((p): [string, number[]][] => (p.pose ? [[`${f} ${p.id}`, p.pose]] : [])))]
const arrive = ([, [x, z, yaw, , y]]: [string, number[]]) => { P.dockFor(x, y, z); const zone = P.zoneIn(x, y + 1, z) as P.ZoneId; set({ zone }); return { zone, eye: new THREE.Vector3(x, y + 1.62, z), sight: P.SIGHT.look({ x, y: y + 1.62, z })!, yaw } }
const shows = (m: ReturnType<typeof museum>, yaw: number) => { m.e.camera.aspect = 16 / 9; m.e.camera.rotation.set(0, (-yaw * Math.PI) / 180, 0, 'YXZ'); m.e.camera.updateMatrixWorld() }
/** Whether nearer bells leave the middle of a bell open; what the eye is in hides nothing. */
const stands = (m: ReturnType<typeof museum>, id: string) => { const e = m.e.camera.position, b = P.PLAN.bells.find((q) => q.id === id)!; const d = Math.hypot(b.centre[0] - e.x, b.centre[1] - e.z); return P.PLAN.bells.concat({ id: 'core', centre: [0, 0] } as never).every((q) => { if (q === b) return true; const r = (q.id as string) === 'core' ? 16 : 10, x = q.centre[0] - e.x, z = q.centre[1] - e.z, on = (x * (b.centre[0] - e.x) + z * (b.centre[1] - e.z)) / d; return Math.hypot(x, z) < r + 1 || on < 0 || on > d || Math.sqrt(Math.max(0, x * x + z * z - on * on)) > r }) }
/** Whether the middle of a bell lies between the edges of the picture. */
const middle = (m: ReturnType<typeof museum>, id: string) => { const b = P.PLAN.bells.find((q) => q.id === id)!, v = new THREE.Vector3(b.centre[0], m.e.camera.position.y, b.centre[1]).applyMatrix4(m.e.camera.matrixWorld.clone().invert()); return v.z < 0 && Math.abs(v.x / v.z) < Math.tan(Math.PI / 6) * m.e.camera.aspect }
const loads = (m: ReturnType<typeof museum>, zone: P.ZoneId, sight: Seen, until = () => m.h.there(zone, sight, zone === 'gong', true)) => { for (let i = 0; i < 4000 && !until(); i++) { m.h.stream(P.SEES[zone], sight); if (i % 12 === 11) { const s = m.l.find((q) => q.state === 'coming'); if (s) { s.state = 'here'; for (const p of s.places) m.h.stands(s, p, true) } } } }

test('from every place one arrives in the cover lifts, and in the open air every room in sight across it is there then, before any other room begins', () => {
  assert.ok(ARRIVALS.length > 30, `${ARRIVALS.length}`); let open = 0
  for (const a of ARRIVALS) {
    const m = museum(), { zone, eye, sight, yaw } = arrive(a); m.e.camera.position.copy(eye); shows(m, yaw); loads(m, zone, sight); assert.deepEqual(m.h.awaits(zone, sight, zone === 'gong', true), [], a[0])
    if (!OUT_OF_DOORS.includes(zone)) { const far = m.begun.filter((id) => id.endsWith('-far')).map((id) => id.slice(0, -4)); if (zone === 'round' || (BELLS.has(zone) && (m.h as unknown as { mouth: string | null }).mouth !== zone /* its mouth is closed from within */)) assert.deepEqual([...BELLS].filter((q) => q !== zone && sight.rooms.has(q) && middle(m, q) && stands(m, q) && m.by(q)?.state !== 'here' && m.by(`${q}-far`)?.state !== 'here'), [], `${a[0]}: a bridge ends in the clouds`); else if (zone !== 'gong') { const reach = P.SIGHT.standing(eye).some((q) => q.startsWith('cross-')); assert.deepEqual(far.filter((q) => !(TO_BELLS.has(zone) && BELLS.has(q)) && !(reach && q === 'crossings') /* the ways that reach in under the feet */), [], `${a[0]}: behind a shut door nothing is waited for`) }; continue }
    const across = m.l.filter((s) => s.far && s.far.places.some((p) => p.covers.some((c) => sight.rooms.has(c)))); if (across.length) open++; const gone = across.filter((s) => s.state !== 'here' && s.far!.state !== 'here' && (m.h as unknown as { standsOut(q: Part): boolean }).standsOut(s.far!)); assert.deepEqual(gone.map((s) => s.id), [], `${a[0]}: one would see the sky there`)
    const near = m.begun.filter((id) => !id.endsWith('-far') && id !== 'outside' && !m.l.find((s) => s.id === id)!.places.some((p) => (p as unknown as { zones: Set<string> }).zones.has(zone))); assert.deepEqual(near, [], `${a[0]}: begun before the picture is whole`)
  } assert.ok(open >= 2, `${open} places in the open air`)
})
test('at the entrance: the four small bells in front and the Lip stand there when the cover lifts; what lies behind them or flat on the ground does not hold it, and comes next, before any near room but those of the hall one walks to', () => {
  for (const at of ['link', 'chain']) {
    const m = museum(), { zone, eye, sight } = arrive(ARRIVALS.find(([n]) => n === at)!); m.e.camera.position.copy(eye); loads(m, zone, sight); const far = m.begun.filter((id) => id.endsWith('-far')).map((id) => id.slice(0, -4)); assert.deepEqual([...far].sort(), ['bronze', 'copper', 'gold', 'lip', 'silver'], at); assert.deepEqual(m.begun.filter((id) => !id.endsWith('-far')), ['outside'], `${at}: nothing near beside it`); for (const id of far) assert.equal(m.by(`${id}-far`).state, 'here', id)
    m.e.hidden = m.e.unseen = false; m.e.post.fade = 1; m.begun.length = 0; const way = /^(crossings|mouth.*|round|gong|shaft-.*)$/, others = () => m.begun.filter((id) => !way.test(id)); for (let i = 0; i < 60 && others().length < 6; i++) { m.h.stream(P.SEES[zone], sight); for (const s of m.l) if (s.state === 'coming') s.state = 'here' } assert.ok(others().length > 4 && others().slice(0, 5).every((id) => id.endsWith('-far')), m.begun.join(' '))
  }
  const m = museum(), { zone, eye, sight } = arrive(ARRIVALS.find(([n]) => n === 'chain')!); m.e.camera.position.copy(eye); loads(m, zone, sight); for (const s of m.l) if (s.far && !/^shaft/.test(s.id)) s.state = 'here'
  for (const id of [...BELLS].filter((b) => m.by(b)).concat('crossings', 'lip').filter((q) => m.by(q))) assert.equal(m.by(`${id}-far`).state, 'here', id); assert.ok([...BELLS].filter((b) => m.by(b)).length >= 8)
  const gold = m.by('gold'), far = m.by('gold-far'), shown = (s: Part) => s.state === 'here' && m.h.seen(s, s.places[0], P.SEES[zone], sight); assert.ok(shown(far)); gold.state = 'coming'; assert.ok(shown(far), 'until the room itself is there'); gold.state = 'here'; m.h.stands(gold, gold.places[0], true); assert.ok(shown(gold) && !shown(far), 'never both')
  assert.ok(m.covered.some(([c, on]) => c === gold.places[0].covers[0] && on)); m.covered.length = 0; m.h.stands(gold, gold.places[0], false); assert.deepEqual(m.covered, [[gold.places[0].covers[0], true]], 'and its plain walls stay away while the far form is there')
})
test('on the Lip and on the decks of the Hold too the cover waits for the hull of the great bell and its rings; on foot nobody is put into the dark for them, and in the bells and on the Round only under a cover that lies already', () => {
  for (const at of ['link', 'chain', 'cymbals', 'carillon', 'bazaar', 'hold']) {
    const m = museum(), { zone, eye, sight } = arrive(ARRIVALS.find(([n]) => n === at)!), out = m.by('outside'), rings = { ...out, id: 'outside-rings', of: out, places: [{ ...out.places[0], covers: [] }] } as unknown as Part; m.l.push(rings); m.e.camera.position.copy(eye)
    const waits = (tube: boolean) => m.h.awaits(zone, sight, false, tube).filter((id) => id.startsWith('outside')); assert.deepEqual(waits(true), ['outside', 'outside-rings'], at); if (at === 'carillon' || at === 'hold') assert.deepEqual(waits(false), [], `${at}, on foot`); out.gave = rings.gave = true; assert.deepEqual(waits(true), [], `${at}: one that will not come`)
  }
  for (const at of ['round', 'copper', 'silver']) { const m = museum(), { zone, sight } = arrive(ARRIVALS.find(([n]) => n === at)!); const seen = sight.rooms.has('chain'); assert.equal(m.h.awaits(zone, sight, false, true).includes('outside'), seen, `${at}: under a cover it is waited for as soon as it is in sight`); m.e.unseen = false; assert.ok(!m.h.awaits(zone, sight, false, true).includes('outside') && !m.h.awaits(zone, sight).includes('outside'), `${at}, on foot`) }
})
test('whoever only walks is not put into the dark for a room across the air, and one that will not come holds nobody', () => {
  const m = museum(), { zone, sight } = arrive(ARRIVALS.find(([n]) => n === 'chain')!); m.by('outside').state = 'here'; assert.equal(m.h.there(zone, sight), true); assert.equal(m.h.there(zone, sight, false, true), false); for (const s of m.l) if (s.far) s.gave = true; assert.equal(m.h.there(zone, sight, false, true), true)
})
test('the light form is the same place with nothing in it that moves or is walked in', () => {
  const f = awayOf({ covers: ['gold'], glb: 'a', far: 'c', light: 'l', skins: { x: 'x' }, beams: [], outer: { of: 'x' }, door: 1, stands: {}, crowd: {}, motion: {}, polished: {} } as unknown as Parameters<typeof awayOf>[0]); assert.equal(f.glb, 'c'); for (const k of ['light', 'skins', 'beams', 'outer', 'covers'] as const) assert.ok(f[k], k); for (const k of ['door', 'stands', 'crowd', 'motion', 'polished', 'far'] as const) assert.equal(f[k], undefined, k)
})
test('at the entrance no work holds the cover whose room is not drawn yet; elsewhere every work in sight does', () => {
  const m = museum(), { zone, eye, sight } = arrive(ARRIVALS.find(([n]) => n === 'chain')!), h = m.h as unknown as { waitedIn(r: ReadonlySet<string>, z: P.ZoneId, s: Seen): ReadonlySet<string> }; m.e.camera.position.copy(eye); const all = new Set<string>(sight.rooms), on = h.waitedIn(all, zone, sight); assert.ok(on.has('gold') && on.has('copper') && on.has('lip-east')); for (const r of ['iron', 'thread', 'hold-west', 'hold-east']) assert.ok(!on.has(r), r)
  const lamps = arrive(ARRIVALS.find(([n]) => n === 'lamps')!); assert.equal(h.waitedIn(lamps.sight.rooms, lamps.zone, lamps.sight), lamps.sight.rooms)
})
test('how much of a bell one sees past the nearer ones', () => {
  const core = { x: 0, z: 0, r: 25 }, eye = { x: 0, y: 1.62, z: 150 }; assert.equal(openTo(eye, { x: 14.6, z: 35.3, r: 12 }, [core]), 1, 'nearer than the core'); assert.equal(openTo(eye, { x: 14.6, z: -35.3, r: 12 }, [core]), 0); const half = openTo(eye, { x: 28, z: -35, r: 12 }, [core]); assert.ok(half > 0.1 && half < 0.9, `${half}`); assert.equal(openTo({ x: 14, y: 1.6, z: 35 }, { x: 14.6, z: 35.3, r: 12 }, [core]), 1, 'who stands in it')
})
test('on the bridges and in the bells every bell is there at least in its light form, before any near one, and stays; if the bell itself never comes its closed door opens onto that form', () => {
  for (const zone of ['round', 'copper', 'treasury'] as P.ZoneId[]) {
    const m = museum(), a = arrive(ARRIVALS.find(([n]) => n === zone)!); m.e.camera.position.copy(a.eye); m.e.hidden = m.e.unseen = false; m.e.post.fade = 1; for (const s of m.l) if (s.places.some((p) => (p as unknown as { zones: Set<string> }).zones.has(zone))) s.state = 'here'
    for (let i = 0; i < 400; i++) { m.h.stream(P.SEES[zone], a.sight); if (i % 3 === 2) for (const s of m.l) if (s.state === 'coming') s.state = 'here' }
    const shown = [...BELLS].filter((b) => b !== zone), at = (id: string) => m.begun.indexOf(id); for (const b of shown) { assert.ok(at(`${b}-far`) >= 0, `${zone}: ${b}`); if (at(b) >= 0 && zone !== 'treasury') assert.ok(at(`${b}-far`) < at(b), `${zone}: ${b} begins with its light form`) }
    const h = m.h as unknown as { makeRoom(held: number, now: number): void; over: boolean; opens(id: string): boolean; doors: object; spared(s: Part): boolean }; h.over = true; h.spared = () => true; for (let i = 0; i < 60; i++) h.makeRoom(0, performance.now() + 1e6); for (const b of shown) assert.equal(m.by(`${b}-far`).state, 'here', `${zone}: ${b} is kept`)
    const [b] = shown, near = m.by(b); near.state = 'coming'; near.places[0].covers = [b]; let shut = true, waited = false; h.doors = { shut: () => shut, waited: () => waited }
    assert.equal(h.opens(b), false); waited = true; assert.equal(h.opens(b), true, 'it will not come'); m.by(`${b}-far`).state = 'away'; assert.equal(h.opens(b), false, 'never onto the sky'); near.state = 'here'; waited = false; assert.equal(h.opens(b), false, 'its works are missing'); shut = false; assert.equal(h.opens(b), true)
  }
})
test('whoever comes to the bridges on foot or by the gong has the bells on their way before stepping out; a cover waits for all in sight, a walk only for those in the picture, and the others come right after', () => {
  const go = (zone: string, at: string, y?: number) => { const m = museum(), a = arrive(ARRIVALS.find(([n]) => n === at)!); set({ zone: zone as P.ZoneId }); m.e.camera.position.copy(a.eye); if (y !== undefined) m.e.camera.position.y = y; m.e.hidden = m.e.unseen = false; m.e.post.fade = 1; for (const s of m.l) if (s.places.some((p) => (p as unknown as { zones: Set<string> }).zones.has(zone))) s.state = 'here'; for (let i = 0; i < 600; i++) { m.h.stream(P.SEES[zone as P.ZoneId], a.sight); if (i % 3 === 2) for (const s of m.l) if (s.state === 'coming') s.state = 'here' } return m.begun.filter((id) => BELLS.has(id.slice(0, -4))) }
  for (const [zone, at, y] of [['chain', 'chain'], ['link', 'link'], ['gong', 'gong', 1.6], ['hold', 'hold', -1]] as [string, string, number?][]) assert.equal(new Set(go(zone, at, y)).size, 8, zone); assert.equal(go('gong', 'gong', 30).length, 0, 'from the upper storeys none'); assert.equal(go('hold', 'hold', -20).length, 0, 'nor from deep below')
  for (const zone of ['round', ...BELLS]) {
    const m = museum(), a = arrive(ARRIVALS.find(([n]) => n === zone)!), id = a.zone; m.e.camera.position.copy(a.eye); shows(m, a.yaw); if (zone === 'round') { assert.deepEqual(m.h.awaits(id, a.sight, false, true).filter((q) => BELLS.has(q.slice(0, -4))), [], 'its closed doors hide them'); for (const k of ['mouth', 'mouth-up-east', 'mouth-up-west']) m.by(k).state = 'here' /* the two small rooms before the hall and their stairs: its doors stand open */ } const waits = m.h.awaits(id, a.sight, false, true).filter((q) => q.endsWith('-far')).map((q) => q.slice(0, -4)); for (const q of waits) assert.ok(m.by(q).places.some((p) => p.covers.some((c) => a.sight.rooms.has(c === 'hold-out' ? 'hold-bridge' /* the plan has no room for the hull: it is seen where its bridge is */ : c))), `${zone}: ${q}`); for (const b of BELLS) if (b !== zone && a.sight.rooms.has(b) && middle(m, b) && stands(m, b)) assert.ok(waits.includes(b), `${zone}: ${b}`); m.e.unseen = false; const walks = m.h.awaits(id, a.sight, false, true).filter((q) => q.endsWith('-far')); assert.ok(walks.length < 5, `${zone}, on foot: ${walks}`); m.e.unseen = true; if (zone === 'round') assert.ok(waits.length, 'something of the bells is in the picture')
    const doors = new Set(BELLS.has(zone) ? m.l.filter((s) => !s.far && (m.h as unknown as { looksOut(s: Part, bell: string): boolean }).looksOut(s, zone)).map((s) => s.id) : []) /* what the closed doors of a bell wait for: the great Bell, the ways with the closed leaves of the others, and what of the Hold has no light form */; assert.ok([...doors].every((q) => /^(outside|crossings$|hold-)/.test(q)), `${zone}: ${[...doors]}`); if (BELLS.has(zone)) assert.ok(doors.has('outside') && doors.has('crossings'), zone)
    loads(m, id, a.sight); const under = m.begun.length; m.e.hidden = m.e.unseen = false; m.e.post.fade = 1; for (let i = 0; i < 600; i++) { m.h.stream(P.SEES[id], a.sight); if (i % 3 === 2) for (const s of m.l) if (s.state === 'coming') s.state = 'here' }
    const after = m.begun.slice(under), first = after.findIndex((q) => !q.endsWith('-far') && !doors.has(q)), last = after.reduce((n, q, i) => (q !== `${zone}-far` && BELLS.has(q.slice(0, -4)) && q.endsWith('-far') ? i : n), -1); assert.ok(first < 0 || last < first, `${zone}: ${after}`); assert.equal(new Set(m.begun.filter((q) => q.endsWith('-far') && BELLS.has(q.slice(0, -4)))).size, 8, `${zone}: ${m.begun}`)
  }
})

test('with the memory full a bell gives up its near form only when its light form is here, on the ride down to the bridges too, and that form is fetched all the same', () => {
  const held = 2650 * 1048576, m = museum([held, 2900 * 1048576]), a = arrive(ARRIVALS.find(([n]) => n === 'gong')!), h = m.h as unknown as { makeRoom(held: number, now: number): void; over: boolean; way: readonly [number, number] | null; goal: string | null }; m.e.camera.position.copy(a.eye); m.e.camera.position.y = 12; m.e.hidden = m.e.unseen = false; m.e.post.fade = 1; set({ zone: 'gong' as P.ZoneId })
  for (const s of m.l) { s.places[0].root.position.x = 1; Object.assign(s, { box: new THREE.Box3(new THREE.Vector3(60, 0, 60), new THREE.Vector3(70, 5, 70)), solid: 0 }) } for (const b of BELLS) m.by(b).state = 'here'
  h.way = [0, 16]; h.goal = 'mouth'; h.over = true; const clear = () => { for (let i = 0; i < 60; i++) h.makeRoom(held, performance.now() + 1e6) }; clear(); for (const b of BELLS) assert.equal(m.by(b).state, 'here', `${b} stays without its light form`)
  for (let i = 0; i < 900; i++) { m.h.stream(P.SEES.gong, a.sight); if (i % 3 === 2) for (const s of m.l) if (s.state === 'coming') s.state = 'here' }
  for (const b of BELLS) assert.equal(m.by(`${b}-far`).state, 'here', `${b}: its light form came`); clear(); for (const b of BELLS) assert.equal(m.by(b).state, 'away', `${b} may go now`)
  h.way = null; h.goal = null; m.e.camera.position.y = 40; m.by('gold').state = 'here'; m.by('gold-far').state = 'away'; clear(); assert.equal(m.by('gold').state, 'here', 'nowhere without its light form'); m.by('gold-far').state = 'here'; clear(); assert.equal(m.by('gold').state, 'away'); clear(); assert.equal(m.by('gold-far').state, 'away', 'far above the bridges that form goes too, after the bell')
})

test('on foot a closed door never stands on the bridge without its bell: while neither form is here and the bell is in the picture it is dark, by the rules of every wait', () => {
  const m = museum(), a = arrive(ARRIVALS.find(([n]) => n === 'round')!); m.e.camera.position.copy(a.eye); shows(m, a.yaw); for (const k of ['mouth', 'mouth-up-east', 'mouth-up-west']) m.by(k).state = 'here' /* the two small rooms before the hall and their stairs: its doors stand open */; m.e.unseen = false; const b = m.h.awaits(a.zone, a.sight, false, true).find((q) => BELLS.has(q.slice(0, -4)))!.slice(0, -4); m.e.unseen = true; loads(m, a.zone, a.sight); m.e.hidden = m.e.unseen = false; m.e.post.fade = 1; assert.ok(m.h.there(a.zone, a.sight))
  m.by(b).state = 'away'; m.by(`${b}-far`).state = 'away'; assert.equal(m.h.there(a.zone, a.sight), false); assert.deepEqual(m.h.awaits(a.zone, a.sight), [`${b}-far`])
  m.by(b).state = 'here'; assert.ok(m.h.there(a.zone, a.sight), 'the bell itself'); m.by(b).state = 'coming'; m.by(`${b}-far`).state = 'here'; assert.ok(m.h.there(a.zone, a.sight), 'its light form'); m.by(`${b}-far`).state = 'away'; m.by(`${b}-far`).gave = true; assert.ok(m.h.there(a.zone, a.sight), 'one that will not come holds nobody')
  m.by(`${b}-far`).gave = false; for (const q of BELLS) if (q !== b) m.by(`${q}-far`).state = 'here'; shows(m, a.yaw + 180); assert.ok(m.h.there(a.zone, a.sight), 'nor one behind the back')
})
test('the pictures of a light form on its way are waited for like those of the room one stands in, and its first size is enough', () => {
  const m = museum(), a = arrive(ARRIVALS.find(([n]) => n === 'round')!), h = m.h as unknown as { hasten(): void; waitsFor(s: Part, p: object): boolean }; m.e.camera.position.copy(a.eye); m.e.hidden = m.e.unseen = false; const of = (id: string) => { const s = m.by(id) as unknown as { pictures: { urgent?: boolean }[]; state: string }; s.state = 'coming'; s.pictures = [{}]; return s.pictures[0] }
  Object.assign(m.h, { enters: () => Infinity }); const light = of('gold-far'), other = of('hold-steam'); h.hasten(); assert.equal(light.urgent, true); assert.equal(other.urgent, false)
  const coarse = { top: 3, short: true, failed: 0 }; assert.equal(h.waitsFor(m.by('gold-far'), coarse), false); assert.equal(h.waitsFor(m.by('gold'), coarse), true); assert.equal(h.waitsFor(m.by('gold-far'), { top: 99, short: true, failed: 0 }), true)
})
test('what the cover waits for begins before all that is merely in sight, though it is out of sight itself', () => {
  const y = 0, x = 20.33, z = 20.33; P.dockFor(x, y, z); const zone = P.zoneIn(x, y + 1, z) as P.ZoneId, sight = P.SIGHT.look({ x, y: y + 1.62, z })!, m = museum(); set({ zone }); m.e.camera.position.set(x, y + 1.62, z); shows(m, 180); assert.ok(!sight.rooms.has('round'))
  const waited = new Set(m.h.awaits(zone, sight, false, true)); assert.ok(waited.has('round')); loads(m, zone, sight); const last = Math.max(...[...waited].map((q) => m.begun.indexOf(q))), idle = m.begun.slice(0, last).filter((q) => !waited.has(q)); assert.deepEqual(idle, [], `${m.begun}`)
})
test('whoever is set down on a bridge may turn right round: the great Bell and all eight bells stand there when the cover lifts, and on foot nobody waits for them', () => {
  for (const [x, z] of [[20.33, 20.33], [-20.33, 20.33], [-20.33, -20.33], [20.33, -20.33], [20.78, 18.63]]) for (const yaw of [0, 90, 180, 270]) {
    const y = 0, name = `${x}, ${z}, ${yaw}`; P.dockFor(x, y, z); const zone = P.zoneIn(x, y + 1, z) as P.ZoneId; assert.equal(zone, 'round', name); const sight = P.SIGHT.look({ x, y: y + 1.62, z })!, m = museum(); set({ zone }); m.e.camera.position.set(x, y + 1.62, z); shows(m, yaw); assert.ok(m.h.awaits(zone, sight, false, true).length > 8, name); loads(m, zone, sight)
    assert.equal(m.by('outside').state, 'here', `${name}: the great Bell`); for (const q of BELLS) assert.ok(m.by(`${q}-far`).state === 'here' || m.by(q).state === 'here', `${name}: ${q}`)
    const at = (id: string) => m.begun.indexOf(id), last = Math.max(...[...BELLS].map((q) => at(`${q}-far`))); assert.ok(at('outside') < last, `the great Bell begins beside the light forms: ${m.begun}`)
    const w = museum(); w.e.unseen = w.e.hidden = false; w.e.post.fade = 1; w.e.camera.position.copy(m.e.camera.position); shows(w, yaw); assert.ok(!w.h.awaits(zone, sight, false, true).includes('outside') && w.h.awaits(zone, sight).filter((q) => q.endsWith('-far')).length < 5, `${name}: no new cover on foot`)
  }
  const x = 20.33, z = 20.33, m = museum(); P.dockFor(x, 0, z); const zone = P.zoneIn(x, 1, z) as P.ZoneId, sight = P.SIGHT.look({ x, y: 1.62, z })!; set({ zone }); m.e.camera.position.set(x, 1.62, z); shows(m, 0); m.by('outside').gave = true; for (const q of BELLS) m.by(`${q}-far`).gave = true; assert.ok(m.h.awaits(zone, sight, false, true).every((q) => q !== 'outside' && !BELLS.has(q.slice(0, -4))), 'what will not come holds nobody')
})
test('the bell whose closed door holds the visitor comes before all others, though the feet stand still', () => {
  const x = 20.33, z = 20.33, m = museum(); P.dockFor(x, 0, z); const zone = P.zoneIn(x, 1, z) as P.ZoneId, sight = P.SIGHT.look({ x, y: 1.62, z })!; set({ zone }); m.e.camera.position.set(x, 1.62, z); shows(m, 0); loads(m, zone, sight); m.e.hidden = m.e.unseen = false; m.e.post.fade = 1
  const near = [...BELLS].filter((q) => m.by(q).state === 'away'), last = near.at(-1)!; assert.ok(near.length > 3); Object.assign(m.h, { doors: { asks: last, before: () => null, bell: () => true, shut: () => true } }); m.begun.length = 0; m.h.stream(P.SEES[zone], sight); m.h.stream(P.SEES[zone], sight); assert.ok(m.begun.slice(0, 2).includes(last), `${last}: ${m.begun}`)
})
test('the eight light forms begin side by side as soon as the visitor has chosen the ride to the bridges, before any hall out of sight, and before anything goes', () => {
  const m = museum(), a = arrive(ARRIVALS.find(([n]) => n === 'gong')!), h = m.h as unknown as { way: readonly [number, number] | null; goal: string | null }; m.e.camera.position.copy(a.eye); m.e.camera.position.y = 12; m.e.hidden = m.e.unseen = false; m.e.post.fade = 1; set({ zone: 'gong' as P.ZoneId }); for (const s of m.l) s.box = new THREE.Box3(new THREE.Vector3(60, 0, 60), new THREE.Vector3(70, 5, 70))
  h.way = [0, 16]; h.goal = 'mouth'; m.h.stream(P.SEES.gong, a.sight); assert.equal(m.begun.filter((q) => BELLS.has(q.slice(0, -4))).length, 4, `${m.begun}`); for (let i = 0; i < 90; i++) { if (i % 3 === 2) for (const s of m.l) if (s.state === 'coming') s.state = 'here'; m.h.stream(P.SEES.gong, a.sight) } assert.equal(new Set(m.begun.filter((q) => BELLS.has(q.slice(0, -4)))).size, 8, `${m.begun}`)
})

test('whoever is set down on a bridge does not go into the dark at the first step: the cover has waited for the hall behind the gate, which was out of sight', () => {
  // three metres before the Gold bell; half a metre further on one looks through the gate
  const at = (x: number, z: number) => { const y = 0; P.dockFor(x, y, z); const zone = P.zoneIn(x, y + 1, z) as P.ZoneId; set({ zone }); return { zone, eye: new THREE.Vector3(x, y + 1.62, z), sight: P.SIGHT.look({ x, y: y + 1.62, z })! } }
  const m = museum(), a = at(20.33, 20.33); assert.equal(a.zone, 'round'); assert.ok(!a.sight.rooms.has('round')); m.e.camera.position.copy(a.eye); shows(m, 180); loads(m, a.zone, a.sight)
  assert.deepEqual(m.h.awaits(a.zone, a.sight, false, true), []); const b = at(20.085, 20.994); assert.equal(b.zone, 'round'); assert.ok(b.sight.rooms.has('round')); assert.ok(m.h.there(b.zone, b.sight), 'it would be black here')
  m.by('round').state = 'away'; assert.ok(m.h.there(a.zone, a.sight), 'on foot nobody goes dark for a hall out of sight')
  m.e.unseen = false; let asked = 0; Object.assign(m.h, { stepOn: () => { asked++; return new Set() } }); P.dockFor(20.33, 0, 20.33); m.h.awaits(a.zone, a.sight, false, true); m.h.stream(P.SEES[a.zone], a.sight); assert.equal(asked, 0, 'on foot it is not reckoned')
})

test('nor on a landing or on a deck of the Hold: what one step brings into sight there has been waited for, and nothing that is further off', () => {
  // on a landing beside the flights, at the head of a flight, and in the rooms of the Hold beside their doors
  const spots: [number, number, number][] = [[-2.1, -23.8, 0], [-0.9, 22.7, 0], [-0.9, -23.8, 15.4], [0.3, 22.7, 8.6], [-4.6, -23.6, 8.3], [5.4, 26.7, 20.6], [-1.3, 26.8, 40.4], [-33.1, -48.7, 0], [-8, -57, 0], [30.7, -47.7, 0], [-38.5, -37.3, 0], [-0.1, -48.4, 0]]; let more = 0
  for (const [x, z, y] of spots) {
    const set_ = (u: number, w: number, v: number) => { P.dockFor(u, v, w); const zone = P.zoneIn(u, v + 1, w) as P.ZoneId; set({ zone }); return { zone, sight: P.SIGHT.look({ x: u, y: v + 1.62, z: w }) } }
    const m = museum(), a = set_(x, z, y); m.e.camera.position.set(x, y + 1.62, z); shows(m, 0); loads(m, a.zone, a.sight!); assert.deepEqual(m.h.awaits(a.zone, a.sight!, false, true), [], `${[x, z, y]}: the cover lifts`)
    if (m.h.awaits(a.zone, a.sight!, false, true).length === 0 && m.l.some((s) => !s.far && s.state === 'here' && !s.places.some((p) => p.covers.some((c) => a.sight!.rooms.has(c))))) more++
    for (let k = 0; k < 8; k++) { const u = x + Math.cos((k * Math.PI) / 4) * 1.1, w = z + Math.sin((k * Math.PI) / 4) * 1.1; if (![0.25, 0.5, 0.75, 1].every((f) => P.walkable(x + (u - x) * f, z + (w - z) * f, y))) continue; const v = P.groundY(u, w, y); if (Math.abs(v - y) > 0.8) continue; const b = set_(u, w, v); if (b.zone === a.zone && b.sight) assert.deepEqual(m.h.awaits(b.zone, b.sight), [], `${[x, z, y]}: it would be black one step on`) }
  }
  assert.ok(more >= 6, `${more} of these places wait for a room out of sight`)
})
