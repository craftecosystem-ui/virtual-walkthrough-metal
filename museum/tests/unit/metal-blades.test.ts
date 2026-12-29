import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BufferAttribute } from 'three'
import * as P from '../../src/metal/world/plan'
import { outline } from '../../src/metal/world/outline'
import { amongPetals, bladesLast, byTheFire, flameless, leftOut } from '../../src/metal/engine/blades'

/** A face of a petal `deg` degrees round the great Bell. */
const face = (deg: number, r: number, y: number) => [[deg, r, y], [deg + 1, r + 0.5, y + 0.6], [deg - 1, r, y]].flatMap(([d, q, h]) => [q * Math.sin((d * Math.PI) / 180), h, q * Math.cos((d * Math.PI) / 180)])
const three = [0, 1, 2], next = (n: number) => three.map((i) => i + 3 * n)

test('the petals of the great Bell that stand in the flights up from the Market come last, and those beside the doorways stay', () => {
  const p = new BufferAttribute(new Float32Array([...face(-60, 27.5, 17.5), ...face(-11, 27.5, 17.5), ...face(100, 28, 18), ...face(180, 28.2, 18.2)]), 3), all = Uint16Array.from({ length: 12 }, (_, i) => i), q = bladesLast('petal-gilt@core', p, all)!
  assert.deepEqual([...q.index], [...next(1), ...next(3), ...next(0), ...next(2)]); assert.equal(q.within, 6); assert.deepEqual([...all], Array.from({ length: 12 }, (_, i) => i), 'the list of the file stays as it was')
})
test('of the skin of the Bell only the band beside the stairs goes, and no other mesh is touched', () => {
  const p = new BufferAttribute(new Float32Array([...face(-60, 27.5, 17.5), ...face(-60, 29.4, 22), ...face(-60, 31.5, 17.5)]), 3), all = Uint16Array.from({ length: 9 }, (_, i) => i)
  assert.deepEqual([...bladesLast('core@core', p, all)!.index], [...next(1), ...next(2), ...next(0)]); assert.equal(bladesLast('bronze@core', p, all), null); assert.equal(bladesLast('petal-copper@gate-west', p, all), null)
})
test('an eye on the stairs or in the Bell goes without them, and every eye outside it sees the crown whole', () => {
  for (const e of [[-24.7, 16.2, 11.9], [-27.4, 18.9, 8.9], [27.4, 18.9, -8.9], [0, 17.05, 0], [1, 17.05, 23.5], [-5.8, 22.3, -27.3], [0, 22.42, -29]]) assert.ok(amongPetals(e[0], e[1], e[2]), `${e} is within`)
  // a landing, the bridges before both doors and the one above, the Hold, the ground, the bridges of the Mouth and the House, the Crown, and the gong on its way
  for (const e of [[-37.1, 17.05, 41.8], [0, 17.05, 28], [1, 17.05, -34], [0, 22.42, -34], [45, 1.65, -36], [0, 1.65, 60], [0, 1.65, 27], [0, 10.2, 27], [30, 24.6, 2], [0, 62, 0]]) assert.ok(!amongPetals(e[0], e[1], e[2]), `${e} is not`)
})
test('the house leaves them out by where the eye stands, in every form of the Outside', () => {
  const house = readFileSync(new URL('../../src/metal/engine/house.ts', import.meta.url), 'utf8')
  assert.ok(house.includes("if (s.id === 'outside') this.throughDrum(place, o, true)")); assert.ok(house.includes('if (p.blades) for (const t of p.blades) t.g.setDrawRange(0, t.out(eye.x, eye.y, eye.z) ? t.within : Infinity)'))
})
test('the shell of the Fire is left out whole for whoever is on the stairs down to it, on both sides, and for nobody else', () => {
  const p = new BufferAttribute(new Float32Array(face(122, 23.7, -1)), 3), all = Uint16Array.from([0, 1, 2]); for (const n of ['bronze@fire', 'gilt@fire']) { const q = bladesLast(n, p, all)!; assert.equal(q.within, 0); assert.deepEqual([...q.index], [0, 1, 2]); assert.equal(leftOut(n), byTheFire) } assert.equal(leftOut('petal-gilt@core'), amongPetals)
  // where the copper stood in the way, the same on the other side, the landings above and below
  for (const e of [[20, -1.2, 12.7], [-20, -1.2, 12.7], [20, -1.2, -12.7], [23.7, 0.8, 1], [1, 1.62, 24], [1, -7.38, -24]]) assert.ok(byTheFire(e[0], e[1], e[2]), `${e} is on the stairs`)
  // the hall of the Fire, the Round, the bridges and the open air, the flight up from the Mouth
  for (const e of [[0, -7.38, 15.5], [0, 1.62, 20], [0, 1.62, 27], [0, -14, 40], [30, -3, 30], [20, 4, 12.7]]) assert.ok(!byTheFire(e[0], e[1], e[2]), `${e} is not`)
})
test('no flame of the open air is drawn for whoever is in one of the twenty flights or on the lower landings beside the bed of the Fire', () => {
  const flights = P.LAYOUT.rooms.filter((r) => /-up-/.test(r.id)); assert.equal(flights.length, 20); let asked = 0
  for (const r of flights) {
    const out = outline(r.shape), room = P.PLAN.rooms.find((q) => q.id === r.id), own: string[] = []; let n = 0; assert.ok(room, r.id)
    for (let x = -31; x <= 31; x += 0.5) for (let z = -31; z <= 31; z += 0.5) if (out.holds(x, z)) for (let y = -9; y < 66; y += 0.5) { const e = { x, y: y + P.EYE, z }, on = P.SIGHT.standing(e); if (on.length !== 1 || on[0] !== r.id) continue; n++; if (!flameless(on, e)) own.push(`${x} ${y} ${z}`) }
    assert.ok(n > 20, `${r.id}: ${n} places`); assert.deepEqual(own, [], r.id); asked += n
  }
  assert.ok(asked > 1000, `${asked}`); for (const z of [-23.9, 23.9]) { const e = { x: 0, y: -9 + P.EYE, z }; assert.ok(flameless(P.SIGHT.standing(e), e), 'a landing of the Fire') }
  // from the bridges, the open valley and nowhere at all they are seen as ever
  for (const [on, x, y, z] of [['cross-0', 0, 0, 30], ['chain', 0, -14, 45], ['', 40, 5, 0]] as const) assert.ok(!flameless(on ? [on] : [], { x, y: y + P.EYE, z }), `${on}`)
  for (const [on, y, z] of [['mouth-south', 0, 23.9], ['round', 0, 12.2], ['house-hall-south', 8.6, 12.2], ['gong', 0, 3]] as const) assert.ok(flameless([on], { x: 0, y: y + P.EYE, z }), `${on}: nobody within the Bell sees tall flames in an empty pit`)
  const house = readFileSync(new URL('../../src/metal/engine/house.ts', import.meta.url), 'utf8'); assert.ok(house.includes("if (s.id === 'outside') for (const f of p.flames.children) f.visible = !this.inside && !bare")); assert.ok(house.includes('bare = flameless(this.standing, eye)'))
})
