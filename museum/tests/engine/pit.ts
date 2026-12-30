import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { House } from '../../src/metal/engine/house'
import { floorOf, Pit, TOP, topOf } from '../../src/metal/engine/pit'
import { groundIn, look } from '../../src/metal/engine/sight'
import * as P from '../../src/metal/world/plan'

/* Whoever is set down before the gong does not look through its open gate into an empty pit. */
interface Inside { needed(s: object, zone: P.ZoneId, sight: unknown, all?: boolean, tube?: boolean): boolean }
const made = (unseen: boolean, x: number, y: number, z: number) => {
  const camera = new THREE.PerspectiveCamera(60, 16 / 9), sight = look({ x, y: y + P.EYE, z }); camera.position.set(x, y + P.EYE, z); const zone = P.zoneIn(x, y + 0.2, z)
  const s = { id: 'gong', state: 'away', box: new THREE.Box3(), info: { covers: ['gong'], glb: '' }, places: [{ zones: new Set(['gong']), covers: ['gong'], root: new THREE.Group(), light: { uFrame: { value: new THREE.Matrix4() } } }] } as { gave?: boolean }
  const h = Object.create(House.prototype) as Inside; Object.assign(h, { suites: [s], raw: new Set(), e: { unseen, hidden: unseen, sight, camera } }); return { s, waits: (tube = true) => h.needed(s, zone, sight, zone === 'gong', tube) }
}
test('the cover over a start or a jump waits for the gong wherever it stands behind an open gate in sight, and for no gong elsewhere', () => {
  P.THE_GONG.set('mouth'); for (const id of ['round', 'treasury', 'drawers'] as const) { const q = P.ZONES.find((r) => r.id === id)!, m = made(true, q.arrive[0], q.floor, q.arrive[1]); assert.ok(m.waits(), id); m.s.gave = true; assert.ok(!m.waits(), `${id}: one that will not come holds nobody`) }
  for (const id of ['chain', 'copper', 'thread', 'house', 'lamps', 'hold'] as const) { const q = P.ZONES.find((r) => r.id === id)!; assert.ok(!made(true, q.arrive[0], q.floor, q.arrive[1]).waits(), id) }
  P.THE_GONG.set('lamp'); const q = P.ZONES.find((r) => r.id === 'round')!; assert.ok(!made(true, q.arrive[0], q.floor, q.arrive[1]).waits(), 'the gong is elsewhere, and its gate is up'); P.THE_GONG.set('mouth')
})
test('on foot nothing grows dark for it', () => { P.THE_GONG.set('mouth'); const q = P.ZONES.find((r) => r.id === 'round')!; for (const tube of [true, false]) assert.ok(!made(false, q.arrive[0], q.floor, q.arrive[1]).waits(tube)) })
test('on foot the gate before a missing gong stays up and stops the feet; it goes down softly when the gong is here, and at once under a cover', () => {
  const g = new Pit(P.THE_GONG), at = (z: number, x = 0, y = 0) => g.shove({ x, y, z }, 0.3, 1.7, 0.3); assert.equal(at(11), null)
  g.stands(false, 0.1); assert.equal(g.ready, 0); for (const z of [11, -11]) { const q = at(z)!; assert.equal(Math.sign(q.z), Math.sign(z), 'away from the pit'); assert.equal(at(z + q.z * q.dep), null, 'and no farther') } for (const [z, x, y] of [[7.4, 0, 0], [14, 0, 0], [11, 3, 0], [11, 0, 4]]) assert.equal(at(z, x, y), null, `${z} ${x} ${y}`)
  g.stands(true, 0.5); assert.ok(g.ready > 0 && g.ready < 1); g.stands(true, 1); assert.equal(g.ready, 1); assert.equal(at(11), null); g.stands(false, 0.1); g.stands(true, 0, true); assert.equal(g.ready, 1)
})
const EDGE = P.SHAFT.r, STOPS = P.THE_GONG.stops, yOf = (id: string) => STOPS.find((s) => s.id === id)!.y
test('from no gate above the Mouth one sees past the shaft into the open: a closed floor lies in the pit, with the gong above, below or not here', () => {
  const all = () => true; for (const f of STOPS.filter((s) => s.y > 0.5)) for (const g of STOPS) for (const here of [true, false]) for (const r of [10.9, 11.07, 11.35, 11.45, 14.6, 17]) {
    const y = floorOf({ r, y: f.y }, STOPS, { y: g.y, here }, all, EDGE), docked = g.id === f.id
    if (docked && !here) assert.equal(y, f.y, `${f.id}: in the place of the gong`); else if (here && docked && g.id === 'house') assert.equal(y, null, 'the gong closes it there'); else assert.equal(y, yOf('house'), `${f.id}, gong at ${g.id}`)
  }
})
test('a storey that is not drawn is closed off above it, and the floor is gone when it is drawn', () => {
  const at = { r: 14.6, y: yOf('field') }, gong = { y: yOf('lamp'), here: true }; let market = false; const y = () => floorOf(at, STOPS, gong, (id) => id !== 'market' || market, EDGE); assert.equal(y(), yOf('field')); market = true; assert.equal(y(), yOf('house'))
})
test('the floor is away while the gong goes through it, and lies there again behind it; whoever rides sees the whole shaft', () => {
  const at = { r: 14.6, y: yOf('house') }, y = (g: number) => floorOf(at, STOPS, { y: g, here: true }, () => true, EDGE), h = yOf('house'); assert.equal(y(0), h); assert.equal(y(h - 2), h); for (const g of [h - 1.2, h - 0.5, h]) assert.equal(y(g), null); assert.equal(y(h + 1), h); assert.equal(floorOf({ r: 7, y: h }, STOPS, { y: h, here: true }, () => false, EDGE), null)
})
test('at the Mouth the pit is open to the Fire, and closed while neither the Fire nor what stands for it is here; at the Fire nothing lies below', () => {
  const gong = { y: yOf('market'), here: true }; assert.equal(floorOf({ r: 14.6, y: 0 }, STOPS, gong, () => true, EDGE), null); assert.equal(floorOf({ r: 14.6, y: 0 }, STOPS, gong, () => false, EDGE), 0); assert.equal(floorOf({ r: 14.6, y: yOf('fire') }, STOPS, gong, () => false, EDGE), null)
})
test('the house lays the floor as wide as the shaft, seen from above, at the House with the gong at the Market, and takes it away with the last piece', () => {
  P.THE_GONG.set('market'); const root = new THREE.Group(), eye = new THREE.Vector3(0, yOf('house') + P.EYE, -14.6), sight = look(eye)!, place = () => [{ root: { visible: true } }], fire = { id: 'fire', state: 'coming', places: place() }
  const h = Object.create(House.prototype) as { closePit(sight: unknown): void }; Object.assign(h, { suites: [...STOPS.map((s) => ({ id: `shaft-${s.id}`, state: 'here', places: place() })).filter((s) => s.id !== 'shaft-mouth'), fire, { id: 'gong', state: 'here', places: place() }], root, floor_: null, e: { camera: { position: eye }, u: { uExpo: { value: 1 } } } })
  h.closePit(sight); const m = root.children[0] as THREE.Mesh; assert.ok(m.visible); assert.ok(m.position.y < yOf('house') && m.position.y > yOf('house') - 0.1)
  const at = m.geometry.getAttribute('position'), i = m.geometry.getIndex()!, [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(at, i.getX(k))); assert.ok(b.sub(a).cross(c.sub(a)).y > 0, 'seen from above'); assert.equal(m.geometry.getAttribute('normal').getY(0), 1); m.geometry.computeBoundingBox(); assert.ok(m.geometry.boundingBox!.max.x >= P.THE_GONG.form.edge)
  for (const z of [11.45, 11.35, 11.07]) { eye.z = -z; h.closePit(look(eye)); assert.ok(m.visible, `the floor stays up to the gate itself, ${z} m from the middle`) }
  eye.set(0, P.EYE, -14.6); h.closePit(look(eye)); assert.ok(m.visible && m.position.y < 0, 'at the Mouth without the Fire'); fire.state = 'here'; h.closePit(look(eye)); assert.ok(!m.visible, 'gone in the same picture'); h.closePit(null); assert.ok(!m.visible); assert.equal(root.children.length, 1); P.THE_GONG.set('mouth')
})
test('from the Fire one looks up the shaft into the Round, as the list of rooms says: it is in sight wherever the gong stands higher', () => {
  P.SIGHT.pit(['fire-hall-north', 'fire-hall-south', 'fire-east', 'fire-west'], -1, ['round'])
  for (const g of STOPS.filter((s) => s.id !== 'fire')) for (const r of [11.9, 14.6, 17]) for (const way of [1, -1]) { P.THE_GONG.set(g.id); assert.ok(look({ x: 0, y: yOf('fire') + P.EYE, z: r * way })!.rooms.has('round'), `gong at ${g.id}, ${r} m`) } P.THE_GONG.set('mouth')
})
test('from the Fire one never looks into the open sky: until the Round is drawn a closed ceiling lies in the opening of its roof, and it is gone in the same picture; who rides or stands higher does not meet it', () => {
  const low = yOf('fire') + P.EYE; for (const r of [0, 8, 11.07, 15.5, 25]) { assert.ok(topOf({ r, y: low }, true, false)); assert.ok(!topOf({ r, y: low }, true, true)); assert.ok(!topOf({ r, y: low }, false, false), 'no ceiling alone in the air') }
  for (const y of [TOP.y - 1, TOP.y, P.EYE, yOf('house') + P.EYE]) assert.ok(!topOf({ r: 8, y }, true, false)); assert.ok(!topOf({ r: 40, y: low }, true, false), 'nor for anybody outside')
  P.THE_GONG.set('market'); const root = new THREE.Group(), eye = new THREE.Vector3(0, low, 15.5), place = () => [{ root: { visible: true } }], round = { id: 'round', state: 'coming', places: place() }
  const h = Object.create(House.prototype) as { closePit(sight: unknown): void }; Object.assign(h, { suites: [{ id: 'fire', state: 'here', places: place() }, round, { id: 'gong', state: 'here', places: place() }], root, floor_: null, top_: null, e: { camera: { position: eye }, u: { uExpo: { value: 1 } } } })
  h.closePit(look(eye)); const m = root.children.find((q) => /ceiling/.test(q.name)) as THREE.Mesh; assert.ok(m.visible); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!; assert.ok(b.max.x > 10.86 && b.max.x < 10.95, 'it ends within the ring of girders'); assert.ok(b.min.y > -1.78 && b.max.y < -0.76, 'and at their height')
  const at = m.geometry.getAttribute('position'), i = m.geometry.getIndex()!, [p, q, r] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(at, i.getX(k))); assert.ok(q.sub(p).cross(r.sub(p)).y < 0, 'seen from below')
  round.state = 'here'; h.closePit(look(eye)); assert.ok(!m.visible, 'gone with the Round'); round.places[0].root.visible = false; h.closePit(look(eye)); assert.ok(m.visible); h.closePit(null); assert.ok(!m.visible); P.THE_GONG.set('mouth')
})
test('the ceiling over the Fire stays until all is here that no gong hides from below', () => {
  P.SIGHT.pit(['fire-hall-north', 'fire-hall-south', 'fire-east', 'fire-west'], -1, ['round']); const root = new THREE.Group(), eye = new THREE.Vector3(0, yOf('fire') + P.EYE, 15.5), of = (id: string, state = 'here') => ({ id, state, places: [{ root: { visible: true } }] }), gong = of('gong'), mouth = of('shaft-mouth', 'away'), field = of('shaft-field', 'away')
  const h = Object.create(House.prototype) as { closePit(sight: unknown): void }; Object.assign(h, { suites: [of('fire'), of('round'), gong, mouth, field], root, floor_: null, top_: null, e: { camera: { position: eye }, u: { uExpo: { value: 1 } } } }); const shut = () => { h.closePit(look(eye)); return !!root.children.find((q) => /over the Fire/.test(q.name))?.visible }
  P.THE_GONG.set('mouth'); assert.ok(shut(), 'the storey round the gong is missing'); mouth.state = 'here'; assert.ok(!shut(), 'the gong hides the one that is missing'); gong.state = 'away'; assert.ok(shut(), 'no gong hides it'); gong.state = 'here'; P.THE_GONG.set('fire'); assert.ok(shut(), 'the gong lies down here'); field.state = 'here'; assert.ok(!shut()); P.THE_GONG.set('mouth')
})
test('a storey that is here and lies higher than one can look leaves no closed ceiling over the Fire', () => {
  P.SIGHT.pit(['fire-hall-north', 'fire-hall-south', 'fire-east', 'fire-west'], -1, ['round']); const root = new THREE.Group(), eye = new THREE.Vector3(0, yOf('fire') + P.EYE, 14), of = (id: string, visible = true) => ({ id, state: 'here', places: [{ root: { visible } }], box: new THREE.Box3() }), lamp = of('shaft-lamp', false); P.THE_GONG.set('fire'); const high = look(eye)!.high
  const h = Object.create(House.prototype) as { closePit(sight: unknown): void }; Object.assign(h, { suites: [of('fire'), of('round'), of('gong'), lamp], root, floor_: null, top_: null, e: { camera: { position: eye }, u: { uExpo: { value: 1 } } } }); const shut = () => { h.closePit(look(eye)); return !!root.children.find((q) => /over the Fire/.test(q.name))?.visible }
  const lies = (y: number) => lamp.box.set(new THREE.Vector3(-11, y, -11), new THREE.Vector3(11, y + 8, 11)); assert.ok(shut(), 'nobody knows where it lies'); lies(high - 1); assert.ok(shut(), 'one would see that it is not drawn'); lies(high + 1); assert.ok(!shut(), 'nobody sees it from here'); lamp.state = 'coming'; assert.ok(shut(), 'while it is on its way the ceiling stays as before'); P.THE_GONG.set('mouth')
})
test('from the storey over the Mouth one looks down into the Round, but not past a gong that stands there, and from no other storey', () => {
  const at = (id: string, r: number, x = 0) => { const e = { x, y: yOf(id) + P.EYE, z: r }, was = look(e)!; return { was, is: groundIn(e, was)! } }
  for (const g of STOPS) for (const r of [11.45, 14.6, 17, -11.45, -14.6]) { P.THE_GONG.set(g.id); const { was, is } = at('house', r); assert.ok(!was.rooms.has('round')); assert.equal(is.rooms.has('round'), g.id !== 'house', `gong at ${g.id}, ${r} m`); assert.equal(is.zones.includes('round'), g.id !== 'house'); assert.equal(is.low, was.low) }
  P.THE_GONG.set('mouth'); for (const s of STOPS) if (s.id !== 'house') { const { was, is } = at(s.id, 14.6); assert.equal(is, was, s.id) } assert.equal(groundIn({ x: 0, y: 10, z: 14 }, null), null)
})
test('where the Round is drawn no closed floor lies over the Mouth; without it the floor is there', () => {
  const at = { r: 14.6, y: yOf('house') }, y = (round: boolean, drawn = (_: string) => true) => floorOf(at, STOPS, { y: yOf('market'), here: true }, drawn, EDGE, round)
  assert.equal(y(false), at.y); assert.equal(y(true), null); assert.equal(y(true, (id) => id !== 'mouth'), at.y, 'nor without the piece of the shaft'); assert.equal(y(true, (id) => id !== 'fire'), 0, 'the Fire is not there: closed at the Mouth')
})
test('under a gong at rest one storey down the floor lies, for a narrow ring is open round it; while it comes through, and before the feet, it does not', () => {
  const h = yOf('house'), y = (g: number, y = yOf('market')) => floorOf({ r: 11.07, y }, STOPS, { y: g, here: true }, () => true, EDGE); assert.equal(y(h), h); assert.equal(y(h + 0.05), h); for (const g of [h - 0.05, h - 1.4]) assert.equal(y(g), null); assert.equal(y(h, h), null)
})
