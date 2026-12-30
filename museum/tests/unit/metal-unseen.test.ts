import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
import { DEEP } from '../../src/metal/engine/deep'
import { nameOfPart, nameOfWork, packed, partsOf, put, roomOf, speaks, stampOf, Unseen, type Stands } from '../../src/metal/engine/unseen'
import TABLES from '../../src/metal/world/unseen.json'

const head = { tier: 'high', rooms: [['round', 'aa-bb'], ['copper', 'cc-']] as [string, string][], parts: ['p0', 'p1', 'p2', ...Array.from({ length: 400 }, (_, i) => `q${i}`)], of: [0, 0, 1, ...Array(400).fill(1)] as number[], works: ['w0'], floors: ['round'] }
const cell = (x: number, z: number, y: number, asked: number[], seen: number[], more: Partial<{ on: number; floor: number; askedBelow: number[]; seenBelow: number[] }> = {}) => ({ x, z, y, on: 0, floor: 0, askedBelow: [], seenBelow: [], asked, seen, ...more })
const table = (l: ReturnType<typeof cell>[]) => new Unseen(packed(head, l).buffer), at = (t: Unseen, x: number, z: number, floor: string | null = null) => t.hidden(x, 1.62, z, null, floor), list = (s?: ReadonlySet<number>) => [...(s ?? [])].sort((a, b) => a - b)

test('hidden is only what was asked there and seen neither there nor beside it', () => {
  const t = table([cell(0, 0, 0, [0, 1, 2, 402, 403], [0]), cell(1, 1, 0, [0], [2]), cell(3, 0, 0, [], [1]), cell(4, 0, 0, [], [402]), cell(-7, -3, 0, [1, 2], [])]), h = at(t, 0.5, 0.5)!
  assert.deepEqual(list(h.eye), [402, 403], 'the third is seen from the next square metre, the second from three metres off; four away does not count'); assert.deepEqual([...h.needs].sort(), ['copper', 'round']); assert.equal(at(t, 0.99, 0.01), h, 'the same answer all over the place')
  assert.deepEqual([...h.looked].sort(), ['copper', 'round']); assert.equal(at(t, 5, 5), null, 'nobody looked from there'); assert.deepEqual(list(at(t, -6.5, -2.5)!.eye), [1, 2], 'left of nought and before it')
  assert.equal(t.number('q399'), 402); assert.equal(t.number('w0'), 403); assert.equal(t.number('other'), undefined)
})
test('it is known how far the nearest place is that sees a thing', () => {
  const t = table([cell(0, 0, 0, [0, 1, 2], [0]), cell(4, 1, 0, [], [1]), cell(-6, 0, 0, [], [1]), cell(1, 0, 9, [], [2])]), far = (n: number) => t.nearest(n, 0.5, 1.62, 0.5, null)
  assert.deepEqual([0, 1, 2].map(far), [0, 4, null], 'another storey does not count'); assert.equal(t.nearest(0, 30, 1.62, 0, null), null)
})
test('another storey, an eye too low or too high, and the gong have their own answers', () => {
  const t = table([cell(5, 0, 0, [0, 1], []), cell(5, 0, 8.6, [2], []), cell(5, 1, 0.5, [], [0]), cell(5, 1, 8.6, [], [1]), cell(5, 0, 0, [402], [], { on: 1 }), cell(0, 0, 4, [403], [], { on: 2 })])
  assert.deepEqual(list(t.hidden(5.5, 1.6, 0.5, null, null)!.eye), [1], 'a step beside counts, a storey above does not'); assert.deepEqual(list(t.hidden(5.5, 10.2, 0.5, null, null)!.eye), [2])
  for (const y of [0.9, 2, 5]) assert.equal(t.hidden(5.5, y, 0.5, null, null), null); assert.deepEqual(list(t.hidden(5.5, 1.6, 0.5, 0, null)!.eye), [402]); assert.equal(t.hidden(5.5, 5.6, 0.5, 4, null), null, 'between two storeys'); for (const [x, z] of [[5.5, 0.5], [-8, 3]]) assert.deepEqual(list(t.hidden(x, 5.9, z, 4.3, null, true)!.eye), [403], 'under way all of the plate is one place'); assert.equal(t.hidden(5.5, 9, 0.5, 7.4, null, true), null); assert.equal(t.hidden(5.5, 2.4, 0.5, 0, null), null)
})
test('the mirror has an answer of its own, for one floor only', () => {
  const t = table([cell(0, 0, 0, [0, 1, 2], [], { floor: 1, askedBelow: [0, 1], seenBelow: [] }), cell(0, 1, 0, [], [], { floor: 1, seenBelow: [1] })])
  assert.deepEqual(list(at(t, 0.5, 0.5, 'round')!.below), [0]); assert.deepEqual(list(at(t, 0.5, 0.5, 'copper')!.below), [], 'under another floor nothing is hidden'); assert.equal(at(t, 0.5, 0.5, 'copper')!.eye.size, 3)
})
test('a part is known by what it is and where, and what moves is no part', () => {
  const g = new THREE.BoxGeometry(1, 1, 1), a = new THREE.Mesh(g), b = new THREE.Mesh(g.clone().translate(0.2, 0, 0)), deep = new THREE.Mesh(g), door = new THREE.Group(), leaf = new THREE.Mesh(g), many = new THREE.InstancedMesh(g, new THREE.Material(), 3), all = new THREE.Group(), always = new THREE.Mesh(g)
  always.frustumCulled = false; a.name = b.name = 'wall'; deep.name = DEEP; a.add(deep); door.add(leaf); all.add(a, b, door, many, always); assert.deepEqual(partsOf([all], new Set([door])), [a, b])
  assert.equal(nameOfPart('round', a), nameOfPart('round', a)); assert.notEqual(nameOfPart('round', a), nameOfPart('round', b)); assert.notEqual(nameOfPart('round', a), nameOfPart('copper', a)); assert.notEqual(nameOfWork('w', { x: 1, y: 0, z: 0 }), nameOfWork('w', { x: 1.5, y: 0, z: 0 }))
  const eye = new THREE.PerspectiveCamera(60, 1, 0.1, 50), f = new THREE.Frustum(); eye.position.z = 5; eye.updateMatrixWorld(); f.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)); a.updateMatrixWorld()
  const drawn = () => [a, deep].map((m) => m.intersectsFrustum(f)); assert.deepEqual(drawn(), [true, true]); put(a, true); assert.deepEqual(drawn(), [false, false], 'with the copy that is drawn before it'); assert.equal(a.visible, true, 'whoever shows and hides it finds it as before'); put(a, false); assert.deepEqual(drawn(), [true, true]); assert.equal(a.intersectsFrustum, THREE.Mesh.prototype.intersectsFrustum)
})
test('the table speaks when all that is in sight is here, and waits for nothing that is not', () => {
  const as = (o: Partial<Stands>): Stands => ({ form: 'a', old: false, in: true, ...o }), of = (l: Record<string, Stands>) => (id: string) => l[id], needs = ['a', 'b'], both = new Set(['a', 'b'])
  assert.ok(speaks(needs, both, of({ a: as({}), b: as({ form: 'b' }) }))); assert.ok(!speaks(needs, both, of({ a: as({}), b: as({ form: null }) })), 'in sight and on its way: it may be what hides the rest')
  assert.ok(speaks(needs, both, of({ a: as({}), b: as({ form: null, in: false }) })), 'seen only from the metres beside'); assert.ok(!speaks(needs, both, of({ a: as({}), b: as({ form: null, in: false, old: true }) })), 'packed anew')
  assert.ok(!speaks(needs, both, of({ a: as({}), b: as({ form: 'b-far' }) })), 'another form of it than the one it was looked with'); assert.ok(speaks(needs, new Set([...both, 'b-far']), of({ a: as({}), b: as({ form: 'b-far' }) })), 'it was looked with both')
  assert.ok(!speaks(needs, both, of({ a: as({}) })), 'a room nobody knows')
})
test('a room is known by its files, its rings and its form for afar among them', () => {
  const r = { glb: '/rooms/a/room.6d09cd1b.glb', far: '/rooms/a/far.17b35172.glb' }; assert.equal(stampOf(r), '6d09cd1b-17b35172'); assert.equal(stampOf({ ...r, rings: { glb: '/rooms/a/rings-room.ea5b6caa.glb' } }), '6d09cd1b-17b35172-ea5b6caa'); assert.deepEqual(['outside-rings', 'copper-far', 'copper'].map(roomOf), ['outside', 'copper', 'copper'])
})
test('the tables that are there belong to the rooms that are there', () => {
  const rooms = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')).rooms as Record<string, { glb?: string; far?: string; rings?: { glb?: string } }>
  assert.ok(Object.values(rooms).every((r) => stampOf(r)!.length > 1), 'every room has a name that changes with it'); assert.equal(stampOf(undefined), undefined)
  for (const [tier, file] of Object.entries(TABLES as Record<string, string>)) {
    assert.ok(existsSync(`public${file}`), file); const z = gunzipSync(readFileSync(`public${file}`)), t = new Unseen(z.buffer.slice(z.byteOffset, z.byteOffset + z.byteLength) as ArrayBuffer); /* the rooms have the same files on every step, so one table may serve several; it is entered only by a proof on that step */ assert.ok(['low', 'medium', 'high'].includes(tier) && file.includes(`unseen-${t.head.tier}.`), `${tier} ${file}`)
    assert.deepEqual(t.changed((id) => stampOf(rooms[roomOf(id)])), [], 'these rooms are others now, and all places that see them are drawn whole: node scripts/look/unseen.mjs make <folder>')
  }
})
