import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { House, ringsOf } from '../../src/metal/engine/house'
import { Picture, Pictures } from '../../src/metal/engine/light'
import { set } from '../../src/metal/engine/state'
import type { ZoneId } from '../../src/metal/world/plan'

interface Inside { raw: Set<string>; suites: object[]; seen(s: object, p: object, sees: string[], sight: object | null): boolean; aim(): void; round: number; rank(s: object, p: object, sees: string[], sight: object | null, here: string): number }
const air = { covers: ['chain'], zones: new Set(['chain']) }, outside = { id: 'outside', info: {}, places: [air] }, round = { covers: [] as string[], zones: air.zones }, rings = { id: 'outside-rings', info: {}, of: outside, places: [round] }, sight = (...rooms: string[]) => ({ rooms: new Set(rooms), zones: [], low: 0, high: 0 })
const house = () => { const h = Object.create(House.prototype) as Inside; Object.assign(h, { doors: { asks: '', before: () => null, bell: () => true, shut: () => false }, raw: new Set(['gold']), going: new THREE.Vector3(), e: { hidden: false, camera: new THREE.PerspectiveCamera() }, suites: [outside, rings], round: 1 }); return h }

test('who stands in the crown sees the great rings pass over it, and nothing else of the open air', () => {
  const h = house(); Object.defineProperty(h, 'outdoors', { value: false }); set({ zone: 'dancer' as ZoneId })
  assert.ok(h.seen(rings, round, ['dancer'], sight('crown'))); assert.ok(!h.seen(outside, air, ['dancer'], sight('crown')), 'the open air itself is not fetched for the crown')
  set({ zone: 'steps' as ZoneId }); assert.ok(h.seen(rings, round, ['dancer'], null), 'whoever is on the way to the crown waits for them'); assert.ok(!h.seen(rings, round, ['steps'], sight('mouth-south')))
})
test('in the crown the open air is not fetched in advance, its rings are', () => {
  const h = house(); Object.assign(h, { away: () => 0 }); Object.defineProperty(h, 'outdoors', { value: false }); set({ zone: 'dancer' as ZoneId })
  assert.equal(h.rank(outside, air, ['dancer'], sight('crown'), 'dancer'), Infinity); assert.ok(h.rank(rings, round, ['dancer'], sight('crown'), 'dancer') < 1); assert.ok(h.rank(outside, air, ['dancer', 'chain'], sight('crown', 'chain'), 'dancer') < 1, 'should it be seen after all, it comes')
  set({ zone: 'link' as ZoneId }); assert.ok(h.rank(outside, air, [], sight('round'), 'link') < 1030, 'elsewhere it comes as before')
})
test('everywhere else the rings come and go with the open air', () => {
  for (const out of [true, false]) { const h = house(); Object.defineProperty(h, 'outdoors', { value: out }); set({ zone: 'chain' as ZoneId }); for (const l of [sight('chain'), sight('round')]) assert.equal(h.seen(rings, round, [], l), h.seen(outside, air, [], l)); assert.ok(h.seen(rings, round, [], sight('chain'))) }
})
test('the rings take their shapes and their light from their own piece, and everything else from the open air', () => {
  const o = { covers: ['chain'], glb: 'a', light: 'b', skins: { x: 'x' }, captures: [], beams: [], sky: { file: 's', size: 1 }, polished: { skins: ['deck'], y: 0 }, moves: { gong: 'gong' }, lamps: [{ at: [0, 0, 0] }], crowd: {}, flames: {}, lists: { files: ['a'], cells: {} } } as unknown as Parameters<typeof ringsOf>[0]
  const r = ringsOf(o, { glb: 'c', light: 'd', lists: { files: ['c'], cells: {} }, turns: {} }); assert.deepEqual([r.glb, r.light, r.lists!.files, r.covers], ['c', 'd', ['c'], []]); assert.equal(r.sky, o.sky); assert.equal(r.beams, o.beams); assert.deepEqual(r.polished!.skins, [], 'they are mirrored by the deck and have no floor themselves')
  for (const k of ['moves', 'lamps', 'crowd', 'flames'] as const) assert.equal(r[k], undefined, k)
})
test('a picture that the open air and its rings share is as fine as the one that wants it finest', () => {
  const h = house(), sky = { want: 0, near: 0, round: 0 }, cam = new THREE.PerspectiveCamera(60), one = (of: object | undefined, on: boolean) => ({ of, id: 'x', info: {}, state: 'here', sky, light: null, pictures: [sky], points: [], places: [{ zones: air.zones, root: { visible: on }, cubes: [] }] })
  Object.assign(h, { pictures: {}, e: { tier: 'medium', camera: cam, post: { scene: { height: 720 } } }, reserve: { low: 0, medium: 0, high: 0 }, need: { spare: 0, lead: 0 }, wasAt: { p: new THREE.Vector3(), t: 0 } }); const want = (a: boolean, b: boolean) => { const o = one(undefined, a); h.suites = [o, one(o, b)]; h.aim(); return sky.want }
  assert.equal(want(true, true), 0); assert.equal(want(false, true), 1); assert.equal(want(false, false), 99)
})
test('the cover over an arrival on the gong waits for the storey round it, the clock of whoever rides or walks does not, but for the Round where the shaft has no wall', () => {
  const h = house() as Inside & { there(z: ZoneId, s: object | null, all?: boolean): boolean; awaits(z: ZoneId, s: object | null, all?: boolean): string[] }, box = new THREE.Box3(new THREE.Vector3(-30, 0, -30), new THREE.Vector3(30, 8, 30)), one = (id: string, zone: string, state: string) => ({ id, info: { covers: [id] }, state, box, places: [{ zones: new Set([zone]), covers: [id] }] }), camera = new THREE.PerspectiveCamera()
  Object.defineProperty(h, 'outdoors', { value: false }); set({ zone: 'gong' as ZoneId }); const s = { rooms: new Set(['gong', 'round']), zones: ['gong', 'round'], low: -10, high: 10 }
  camera.position.y = 20; Object.assign(h, { e: { camera }, suites: [one('gong', 'gong', 'here'), one('round', 'round', 'coming'), one('field', 'field', 'away')] })
  assert.equal(h.there('gong' as ZoneId, s), true); camera.position.y = 1.62; assert.equal(h.there('gong' as ZoneId, s), false, 'at the height of its petals the Round is the wall'); assert.equal(h.there('gong' as ZoneId, s, true), false, 'or one would look into the open sky'); assert.deepEqual(h.awaits('gong' as ZoneId, s, true), ['round'], 'and for nothing out of sight')
})
test('under the cover on the gong a room further off comes as fine as it is seen from there, and its door sizes follow', () => {
  const h = house() as unknown as { aim(): void }, cam = new THREE.PerspectiveCamera(60), pic = () => ({ want: 99, near: 1e9, round: 0, gate: 99, gateRound: 0, door: 99, known: true, w: 4096, h: 4096, files: null as object | null, plain: 0, soon: 0 }), wall = pic(), light = { ...pic(), fit: null as unknown }, e = { hidden: true, tier: 'medium', camera: cam, post: { scene: { height: 1080 } } }
  const s = { id: 'round', info: { door: true }, state: 'coming', grain: 0.6, box: new THREE.Box3(), light, lightMetres: 0.02, pictures: [wall], points: [{ colour: [wall], metres: [2, 2], at: new Float32Array([0, 0, -40]), door: 1 }], places: [{ covers: ['round'], zones: new Set(['round']), root: { visible: false }, cubes: [], light: { uFrame: { value: new THREE.Matrix4() } } }] }
  Object.assign(h, { suites: [s], pictures: {}, e, reserve: { low: 0, medium: 0, high: 0 }, need: { spare: 0, lead: 0 }, wasAt: { p: new THREE.Vector3(), t: 0 }, partFor: () => null })
  set({ zone: 'gong' as ZoneId }); h.aim(); const far = wall.want; assert.ok(far >= 4, `from 40 m ${far}`); assert.equal(wall.gate, 99, 'the cover waits for no finer one'); assert.ok(wall.door < far); assert.equal(typeof light.fit, 'function')
  s.state = 'here'; e.hidden = false; h.aim(); assert.equal(wall.want, wall.door, 'afterwards its door sizes')
  Object.assign(wall, pic()); s.state = 'coming'; e.hidden = true; set({ zone: 'round' as ZoneId }); h.aim(); assert.ok(wall.gate < far, 'whoever begins in the room itself waits for them as before')
})
test('a storey of the shaft on its way gets the light it waits for, though its far form, already here, shares the picture and wants it coarser', () => {
  const h = house() as unknown as { aim(): void }, light = Object.assign(new Picture('/light.ktx2', 'light', new THREE.Texture()), { top: 2, w: 2048, h: 2048, levels: Array.from({ length: 8 }, () => ({})) }), wall = Object.assign(new Picture('/wall.ktx2', 'skin', new THREE.Texture()), { top: 2, w: 512, h: 512, levels: Array.from({ length: 5 }, () => ({})) })
  const one = (id: string, state: string, more: object) => ({ id, state, info: { door: true, covers: ['shaft'] }, grain: 0.6, box: new THREE.Box3(), light, lightMetres: 0.02, pictures: [wall, light], points: [{ colour: [wall], metres: [2, 2], at: new Float32Array([0, 0, -60]), door: 1 }], places: [{ covers: ['shaft'], zones: new Set(['gong']), root: { visible: false }, cubes: [], light: { uFrame: { value: new THREE.Matrix4() } } }], ...more })
  const near = one('shaft-fire', 'coming', {}), far = one('shaft-fire-far', 'here', { far: near, info: { covers: ['shaft'] }, lightMetres: 0.002 }); set({ zone: 'sky' as ZoneId })
  for (const suites of [[near, far], [far, near]]) { Object.assign(h, { suites, pictures: {}, e: { hidden: false, tier: 'medium', camera: new THREE.PerspectiveCamera(60), post: { scene: { height: 720 } } }, reserve: { low: 0, medium: 0, high: 0 }, need: { spare: 0, lead: 0 }, wasAt: { p: new THREE.Vector3(), t: 0 }, partFor: () => null }); light.want = light.gate = 99; h.aim(); assert.ok(light.short); assert.ok(light.lacks, `it waits for a size nobody asks for: wanted ${light.want}, waited for ${light.gate}`) }
  near.state = 'here'; light.want = 99; h.aim(); assert.ok(light.want > 1, 'and only while it is on its way')
})
test('a bell that is here says how fine the light is that it shares with its light form, which stays beside it and is not seen', () => {
  const run = (kept: boolean) => {
    const h = house() as unknown as { aim(): void }, light = Object.assign(new Picture('/light.ktx2', 'light', new THREE.Texture()), { top: 3, w: 2048, h: 2048, levels: Array.from({ length: 8 }, () => ({})) }), wall = Object.assign(new Picture('/wall.ktx2', 'skin', new THREE.Texture()), { top: 0, w: 512, h: 512, levels: Array.from({ length: 5 }, () => ({})) })
    const one = (id: string, visible: boolean, covers: string[], more: object) => ({ id, state: 'here', info: { covers }, grain: 0.6, box: new THREE.Box3(), light, lightMetres: 60, pictures: [wall, light], points: [{ colour: [wall], metres: [2, 2], at: new Float32Array([0, 0, -1]), door: 1 }], places: [{ covers, zones: new Set(['bronze']), root: { visible }, cubes: [], light: { uFrame: { value: new THREE.Matrix4() } } }], ...more })
    const near = one('bronze', true, ['bronze'], {}), far = one('bronze-far', false, [], { far: near }); set({ zone: 'bronze' as ZoneId }); Object.assign(h, { suites: kept ? [near, far] : [near], pictures: {}, e: { hidden: false, tier: 'medium', camera: new THREE.PerspectiveCamera(60), post: { scene: { height: 720 } } }, reserve: { low: 0, medium: 0, high: 0 }, need: { spare: 0, lead: 0 }, wasAt: { p: new THREE.Vector3(), t: 0 }, partFor: () => null }); light.want = 99; h.aim(); return [light.want, light.near]
  }
  assert.deepEqual(run(true), run(false))
})
test('whatever its far form asks for, the light a storey waits for is fetched with the next turn of the loading: sizes 2 and 1 here, the next one waited for', () => {
  for (const [top, gate, want] of [[2, 1, 2], [2, 1, 3], [1, 0, 1]]) for (const turn of [false, true]) {
    const h = house() as unknown as { aim(): void }, light = Object.assign(new Picture('/light.ktx2', 'light', new THREE.Texture()), { top, w: 2048, h: 2048, levels: Array.from({ length: 8 }, () => ({})) }), wall = Object.assign(new Picture('/wall.ktx2', 'skin', new THREE.Texture()), { top: 0, w: 512, h: 512, levels: Array.from({ length: 5 }, () => ({})) })
    const one = (id: string, state: string, more: object) => ({ id, state, info: { covers: ['shaft'] }, grain: 0.6, box: new THREE.Box3(), light, lightMetres: 1e-9, pictures: [wall, light], points: [{ colour: [wall], metres: [2, 2], at: new Float32Array([0, 0, -60]), door: 1 }], places: [{ covers: ['shaft'], zones: new Set(['gong']), root: { visible: false }, cubes: [], light: { uFrame: { value: new THREE.Matrix4() } } }], ...more })
    /* one storey has door sizes and waits for size 1, the other keeps what the cover over the gong had set */ const near = one('near', 'coming', { info: { covers: ['shaft'], ...(gate ? { door: true } : {}) } }), far = one('far', 'here', { far: near }); set({ zone: 'sky' as ZoneId })
    const set_ = (suites: object[]) => { Object.assign(h, { suites, pictures: {}, e: { hidden: false, tier: 'medium', camera: new THREE.PerspectiveCamera(60), post: { scene: { height: 720 } } }, reserve: { low: 0, medium: 0, high: 0 }, need: { spare: 0, lead: 0 }, wasAt: { p: new THREE.Vector3(), t: 0 }, partFor: () => null }); light.want = 99; light.gate = gate; h.aim() }
    for (far.lightMetres = 1; far.lightMetres < 1e4; far.lightMetres *= 1.3) { set_([far]); if (light.want === want) break } assert.equal(light.want, want, 'what the far form alone asks for'); assert.ok(light.short && !light.lacks, 'and with that the storey would hang')
    near.lightMetres = far.lightMetres; set_(turn ? [near, far] : [far, near]); assert.equal(light.gate, gate); assert.ok(light.want <= gate, `size ${top}, waited for ${gate}, asked for ${light.want}`)
    const asked: Picture[] = [], q = Object.create(Pictures.prototype) as Pictures; Object.assign(q, { all: new Map([[light.url, light]]), busy: 0, quick_: false, helpers: null, walks: false, bring: (p: Picture) => { asked.push(p) } }); q.stream(); assert.deepEqual(asked, [light])
  }
})
test('a room without door sizes opens with the first size of each picture, and what is close to the visitor comes finer right after', () => {
  const h = house() as unknown as { aim(): void }, cam = new THREE.PerspectiveCamera(60), pic = () => ({ want: 99, near: 1e9, round: 0, gate: 99, gateRound: 0, door: 99, known: true, w: 2048, h: 2048, files: null as object | null, plain: 0, soon: 0 }), wall = pic(), roof = pic(), e = { hidden: false, tier: 'medium', camera: cam, post: { scene: { height: 1080 } } }, q = (p: object, z: number) => ({ colour: [p], metres: [2, 2], at: new Float32Array([0, 0, z]), door: 1e9 })
  const s = { id: 'market', info: {}, state: 'coming', grain: 0.6, box: new THREE.Box3(), light: null, pictures: [wall, roof], points: [q(wall, -2.4), q(roof, -14)], places: [{ covers: ['market'], zones: new Set(['market']), root: { visible: false }, cubes: [], light: { uFrame: { value: new THREE.Matrix4() } } }] }
  Object.assign(h, { suites: [s], pictures: {}, e, reserve: { low: 0, medium: 0, high: 0 }, need: { spare: 0, lead: 0 }, wasAt: { p: new THREE.Vector3(), t: 0 }, partFor: () => null })
  set({ zone: 'market' as ZoneId }); h.aim(); assert.equal(wall.gate, 99, 'not even for the wall at the door: on the way into the Fire that kept visitors in the dark twelve seconds longer'); assert.ok(wall.want <= 2, 'but it is the next to come'); assert.equal(roof.gate, 99)
  cam.position.set(0, 0, 40); h.aim(); assert.equal(wall.gate, 99, 'and from far off for neither')
})
test('under the cover on the gong the loading fetches all that the cover asks for, and no room out of sight', () => {
  const h = house() as unknown as { stream(s: ZoneId[], q: object): void; awaits(z: ZoneId, s: object, all: boolean): string[]; there(z: ZoneId, s: object, all: boolean): boolean }, box = (y: number) => new THREE.Box3(new THREE.Vector3(-30, y, -30), new THREE.Vector3(30, y + 8, 30)), e = { hidden: true, unseen: true, tier: 'medium', camera: new THREE.PerspectiveCamera(60), post: { fade: 0 } }
  const one = (id: string, zone: string, y = 0, covers = [id]) => ({ id, info: { glb: 'x' }, state: 'away', freed: 0, lost: -1e9, seen: 0, pictures: [], box: box(y), places: [{ zones: new Set([zone]), covers, root: new THREE.Group(), light: { uFrame: { value: new THREE.Matrix4() } } }] })
  const l = [one('gong', 'gong'), one('round', 'round'), one('fire', 'fire', -9), one('shaft-house', 'gong', 8, ['shaft']), one('brass', 'brass'), one('silver', 'silver'), one('shaft-sky', 'gong', 46, ['shaft'])], begun: string[] = [], s = { rooms: new Set(['gong', 'round', 'fire', 'shaft']), zones: ['gong', 'round', 'fire'], low: -10, high: 20 }
  let count = 0; Object.assign(h, { suites: l, e, awaited: new Map([['fire', new Set(['brass'])]]), calls: 0, pictures: { stream: () => {} }, next: { want: (f: string[]) => { if (!f.length) return; assert.ok(l.some((q) => q.state === 'away' && s.rooms.has(q.places[0].covers[0])), 'nothing out of sight is fetched ahead') } }, bring: (q: { id: string; state: string }) => { begun.push(q.id); q.state = 'coming'; count++ } }); for (const [k, v] of [['held', 0], ['most', 1e9], ['outdoors', false], ['small', false]] as const) Object.defineProperty(h, k, { value: v }); Object.defineProperty(h, 'count', { get: () => count })
  set({ zone: 'gong' as ZoneId }); let most = 0; for (let i = 0; i < 400; i++) { h.stream(s.zones as ZoneId[], s); most = Math.max(most, count); if (i % 25 === 24) { const q = l.find((x) => x.state === 'coming'); if (q) { q.state = 'here'; count-- } } }
  assert.ok(h.there('gong' as ZoneId, s, true), `the cover would wait for ever for ${h.awaits('gong' as ZoneId, s, true)}`); assert.deepEqual([...begun].sort(), ['fire', 'gong', 'round', 'shaft-house']); assert.ok(most >= 2 && most <= 4, `${most} side by side`)
  e.hidden = false; for (let i = 0; i < 400; i++) { h.stream(s.zones as ZoneId[], s); const q = l.find((x) => x.state === 'coming'); if (q) { q.state = 'here'; count-- } } assert.ok(begun.length > 4, 'the others once the cover has lifted')
})
