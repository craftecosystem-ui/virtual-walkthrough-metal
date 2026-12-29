import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { LOOK } from '../../src/metal/engine/metal'
import { acrossOf, BEAD, RING_GLSL, WALLS, WITHIN } from '../../src/metal/engine/ring'

const at = (deg: number, r: number) => [r * Math.sin((deg * Math.PI) / 180), -r * Math.cos((deg * Math.PI) / 180)] as const

test('the inner walls that a mirror of the Body has before it lie within its hull, and no more of them than the program knows', () => {
  const rooms = JSON.parse(fs.readFileSync('public/rooms/index.json', 'utf8')).rooms
  for (const [id, q] of Object.entries(WITHIN)) { const p = rooms[id].hull.profile as [number, number][]; assert.equal(q!.drum, p[p.length - 1][0]); assert.ok(q!.drum < p[0][0]); assert.ok(q!.walls.length <= WALLS) }
  const w = acrossOf('body'); assert.equal(w.length, WALLS); assert.ok(w.every(([x, z]) => Math.abs(Math.hypot(x, z) - 1) < 1e-9)); assert.ok(w[0][0] > 0.9 && w[3][0] < -0.9)
  assert.ok(acrossOf('house').every(([x, z]) => x === 0 && z === 0))
})
test('every mirror with two panoramas is told of the inner walls, or that it has none: a program keeps the numbers of the room before', () => {
  assert.equal(LOOK.split(RING_GLSL).length, 2); assert.ok(LOOK.includes('if(uDrum>0.)t=ringed(p,r,t);')); assert.ok(LOOK.indexOf('float core(') < LOOK.indexOf('float ringed(')); assert.ok(LOOK.indexOf('float ringed(') < LOOK.indexOf('float way('))
  for (const f of ['house', 'ready']) { const s = fs.readFileSync(`src/metal/engine/${f}.ts`, 'utf8'), two = s.split('l.uCap2 = {').length; assert.equal(two, 2, f); assert.equal(s.split('l.uDrum = {').length, two, f); assert.equal(s.split('l.uWalls = {').length, two, f) }
})
test('no part of a great bead mirrors the wall that it stands in, and every shield beside it does not count as a part of it', () => {
  const depth = 0.99, body = 2.72 + 0.04, shield = 4.45 - 1.28 // of the bead as it is built: its half depth, its outer radius, and where the nearest shield begins
  assert.ok(BEAD.deep > depth && BEAD.wide > body && BEAD.wide < shield); assert.ok(RING_GLSL.includes(`abs(d)<${BEAD.deep.toFixed(2)}`) && RING_GLSL.includes(`<${BEAD.wide.toFixed(2)}`)); assert.ok(!/k>1\./.test(RING_GLSL))
})
test('a ray from the shield beside a great bead meets the next wall across the ring, before it would reach the floor beyond', () => {
  const [x, z] = at(130.5, 14.03), r = [0.19, -0.11, -0.98], floor = 2.3 / 0.11, hits = acrossOf('body').flatMap(([a, b]) => { const n = [b, -a], d = r[0] * n[0] + r[2] * n[1], k = -(x * n[0] + z * n[1]) / d; return k > 1 && (x + r[0] * k) * a + (z + r[2] * k) * b > 0 ? [k] : [] }), first = Math.min(...hits)
  assert.ok(first > 9 && first < 13, String(first)); assert.ok(first < floor - 5)
})
