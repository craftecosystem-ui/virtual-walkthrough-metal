import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { face, faced } from '../../src/metal/engine/door'
import { doorway, dusk, duskOf, dusky, ownLeaves, GATE, plateAt, SECOND, toTheAir } from '../../src/metal/engine/dusk'

test('the doorway of a room on its way is dark at once and softly gone when the room is there', () => {
  assert.equal(dusk(0, false, 0.016), 1); let k = 1, n = 0; while (k > 0 && n < 100) { const was = k; k = dusk(k, true, 0.05); assert.ok(k < was && was - k < 0.1); n++ } assert.ok(n > 8 && n < 20); assert.equal(dusk(1, true, 0.016, true), 0, 'who asked for no movement sees none')
})
test('a bell and an inner room are dark, the open air and the pit of the lift are not', () => {
  const open = (id: string) => ['causeway', 'cross-0'].includes(id); assert.ok(dusky('cross-0', 'iron', open)); assert.ok(dusky('here', 'hall', open)); assert.ok(!dusky('iron', 'cross-0', open)); assert.ok(!dusky('cross-4', 'causeway', open)); assert.ok(!dusky('round', 'gong', open)); assert.ok(dusky('mouth-north', 'cross-0', open), 'no gap behind the porch')
})
test('it fills the opening that the frame leaves free, and none where a wall stands', () => {
  // a wall of 6 by 4 m with an opening of 2 by 3 m
  type C = [number, number, number]; const wall = (l: [number, number, number, number, number?][]) => (take: (a: C, b: C, c: C) => void) => { for (const [x0, x1, y0, y1, z = 0] of l) { take([x0, y0, z], [x1, y0, z], [x1, y1, z]); take([x0, y0, z], [x1, y1, z], [x0, y1, z]) } }
  const end = { from: 'a', to: 'b', at: [0, 0] as [number, number], out: [0, 1] as [number, number], wide: 2 }, c = doorway(end, 0, wall([[-3, -1, 0, 4], [1, 3, 0, 4], [-1, 1, 3, 4]]))!
  const x = c.filter((_, i) => i % 3 === 0), y = c.filter((_, i) => i % 3 === 1); assert.ok(Math.max(...x) > 1.6 && Math.max(...x) < 3 && Math.min(...x) < -1.6 && Math.min(...x) > -3, `it goes on behind the frame, where one sees past the narrowest place: ${x}`); assert.ok(Math.max(...y) > 3.6 && Math.max(...y) < 4, `${y}`)
  for (const [far, up] of [[1, 1.62], [2, 1.62], [8, 6]]) { const ends = Math.min(...y), z = c[2]; assert.ok(-(up * z) / far > ends, `from ${far} m one looks under it over the end of the floor`) }
  const behind = doorway(end, 0, wall([[-3, -1.3, 0, 4, 0.2], [1.3, 3, 0, 4, 0.2], [-1.3, -1, 0, 4], [1, 1.3, 0, 4], [-1.3, 1.3, 3, 4]]))!.filter((_, i) => i % 3 === 0); assert.ok(Math.max(...behind) <= 1.34 && Math.max(...behind) > 1.2, `and never comes out before a wall: ${behind}`)
  assert.equal(doorway(end, 0, wall([[-3, 3, 0, 4]])), null)
  const o = doorway(end, 0, wall([]))!, ox = o.filter((_, i) => i % 3 === 0), oy = o.filter((_, i) => i % 3 === 1); assert.ok(Math.max(...ox) >= 1.6 && Math.min(...ox) <= -1.6 && Math.max(...oy) >= 3.2 && Math.min(...oy) <= -0.2, 'no edge of it is seen where no frame closes the way')
  const porch = doorway({ ...end, from: 'cross-0', to: 'mouth-north' }, 0, wall([[-3, -1, 0, 4], [1, 3, 0, 4], [-1, 1, 3, 4]]))!; const top = Math.max(...porch.filter((_, i) => i % 3 === 1)), side = Math.max(...porch.filter((_, i) => i % 3 === 0)); assert.ok(top > 3.2 && top < 3.6 && side > 1.4 && side < 1.6, `it closes the opening in the wall of the great Bell, above the door of the landing too, and its edges lie behind the frame: ${side}, ${top}`); assert.ok(porch.filter((_, i) => i % 3 === 2).every((z) => z > 0.42 && z < 0.58), 'behind that frame and before the arch of the landing')
  const m = duskOf(c, 'b', new THREE.Matrix4()), s = m.material as THREE.RawShaderMaterial, drawn = () => { (m.onBeforeRender as () => void)(); return s.depthWrite }; assert.equal(m.userData.dusk, 'b'); assert.equal(drawn(), true, 'no flame burns in the dark'); s.uniforms.uDusk.value = 0.9; assert.equal(drawn(), false, 'and nothing is cut out of the room that has come')
  assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /m\.userData\.dusk\) \{ const k/)
})
test('a room may tell what its doorways show meanwhile; without that it is a quiet dark', () => {
  const c = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], tone = (t?: [number, number, number]) => ((duskOf(c, 'b', new THREE.Matrix4(), t).material as THREE.RawShaderMaterial).uniforms.uTone.value as THREE.Vector3).toArray()
  assert.deepEqual(tone([0.05, 0.04, 0.03]), [0.05, 0.04, 0.03]); assert.deepEqual(tone(), [0.006, 0.005, 0.004])
})
test('the plate wears the bronze of the closed doors, keeps its fading, and is dark for whoever rides on the gong', () => {
  const end = { from: 'a', to: 'b', at: [3, 7] as [number, number], out: [0, 1] as [number, number], wide: 2 }, turn = new THREE.Matrix4().makeRotationY(0.7), c = [2, 5, 7.1, 4, 5, 7.1, 4, 8, 7.1, 2, 8, 7.1], m = faced(duskOf(c, 'b', turn.clone().invert()), end, 5, turn, { value: 1 }, 0), u = (m.material as THREE.RawShaderMaterial).uniforms, size = u.uSize.value as THREE.Vector2
  assert.ok(Math.abs(size.x - 1) < 1e-4 && Math.abs(size.y - 3) < 1e-4, `${size.toArray()}`); assert.equal(u.uDusk.value, 1); assert.equal(u.uFace.value, 1); assert.equal((m.material as THREE.RawShaderMaterial).premultipliedAlpha, true)
  let k = 1, n = 0; while (k > 0 && n < 100) { const was = k; k = face(k, true, 0.05); assert.ok(was - k < 0.1); n++ } assert.ok(n > 8 && n < 20); assert.ok(face(0, false, 0.05) > 0); assert.equal(face(1, true, 0.01, true), 0)
})
test('the two doorways of the hall below stay closed until the open air is here too: through the bridge alone one looked into the bare sky', () => {
  assert.ok(toTheAir('mouth-south', 'cross-4') && toTheAir('mouth-north', 'cross-0')); for (const [a, b] of [['mouth-south', 'mouth-up-west'], ['cross-4', 'mouth-south'], ['cross-4', 'copper'], ['mouth-up-west', 'house-north'], ['round', 'mouth-south']]) assert.ok(!toTheAir(a, b), `${a} ${b}`)
  assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /m\.userData\.air = toTheAir\(way\.from, way\.to\)/); assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /!m\.userData\.air \|\| \(this\.airHere && !this\.suites\.some\(\(s\) => this\.lacksBell\(s\)\)\) \|\| this\.doors\.waited\(/)
})
test('behind the closed gate of a storey stands a second plate, larger where the wall hides it, and before the leaves nothing of the plain shaft is drawn', () => {
  type C = [number, number, number]; const wall = (l: number[][]) => (take: (a: C, b: C, c: C) => void) => { for (const [x0, x1, y0, y1, z] of l) { take([x0, y0, z], [x1, y0, z], [x1, y1, z]); take([x0, y0, z], [x1, y1, z], [x0, y1, z]) } }
  const end = { from: 'a', to: 'shaft-lamp', at: [0, -11.6] as [number, number], out: [0, 1] as [number, number], wide: 1.9 }, l = [[-3, -1.3, 0, 5, 0.2], [1.3, 3, 0, 5, 0.2], [-1.3, 1.3, 3, 5, 0.2]].map(([a, b, c, d, z]) => [a, b, c, d, z - 11.6]), a = doorway(end, 0, wall(l), GATE)!, b = doorway(end, 0, wall(l), SECOND.back)!, high = (c: number[]) => Math.max(...c.filter((_, i) => i % 3 === 1)), wide = (c: number[]) => Math.max(...c.filter((_, i) => i % 3 === 0))
  assert.ok(high(b) > high(a) + 0.5 && wide(b) > wide(a) + 0.5, `${high(a)} ${high(b)}`); assert.ok(b[2] > a[2] + 0.2, 'behind it'); assert.ok(Math.abs(Math.abs(a[2]) - plateAt(end)) < 1e-6)
  const plain = readFileSync('src/metal/engine/plain.ts', 'utf8'); assert.match(plain, /uTube>0\.&&vW\.y>uGate\.x&&vW\.y<uGate\.y&&abs\(vW\.x\)<3\.&&abs\(vW\.z\)>uGate\.z\)discard/); assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /STOREY\.test\(q\.to\) && this\.doors\.shut\(q\.to\)[^;]*Math\.hypot\(eye\.x, eye\.z\) > plateAt\(q\.way\)/)
})
test('the plate of a closed gate stands behind the round wall of the core up to its own edge: it stood out of it above the leaves, left and right of the arch', () => {
  type C = [number, number, number]; const at = 11.28, R = 11.3, z = (x: number) => Math.sqrt(R * R - x * x), end = { from: 'a', to: 'shaft-lamp', at: [0, at] as [number, number], out: [0, -1] as [number, number], wide: 1.9 }
  const each = (take: (a: C, b: C, c: C) => void) => { for (let x = -3; x < 2.99; x += 0.1) { const u = Math.round((x + 0.1) * 100) / 100, x0 = Math.round(x * 100) / 100, low = Math.abs((x0 + u) / 2) < 1.8 ? 3.5 - 0.6 * ((x0 + u) / 3.6) ** 2 : 0, a: C = [x0, low, z(x0)], b: C = [u, low, z(u)], c: C = [u, 5, z(u)], d: C = [x0, 5, z(x0)]; take(a, b, c); take(a, c, d) } }
  const c = doorway(end, 0, each, GATE)!, half = Math.max(...c.filter((_, i) => i % 3 === 0)); assert.ok(half >= 1.8, `${half}`); assert.ok(Math.abs(c[2]) < z(half) - 0.02, `the plate at ${c[2]}, the wall at its edge at ${z(half)}`)
  const was = doorway(end, 0, each)!; assert.ok(Math.abs(was[2]) > z(Math.max(...was.filter((_, i) => i % 3 === 0))), 'at the depth of other doorways it stood before the wall'); assert.ok(Math.abs(Math.abs(c[2]) - plateAt(end)) < 1e-6)
})
test('where a room brings its own leaves for a way, no plate is drawn before them: at the Crown it stood as a dark door alone against the sky', () => {
  const rooms = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')).rooms, none = new THREE.Matrix4(), own = (id: string, at: [number, number], y: number) => ownLeaves(rooms[id].moves, { at }, y, none)
  for (const z of [11.9, -11.9]) assert.equal(own('crown', [0, z], 64.82), 'last-steps'); assert.equal(own('crown', [11.9, 0], 64.82), null); assert.equal(own('crown', [0, 11.9], 56), null); assert.equal(ownLeaves(undefined, { at: [0, 0] }, 0, none), null)
  for (const [id, r] of Object.entries(rooms) as [string, { moves?: Record<string, { waits?: string }> }][]) if (Object.values(r.moves ?? {}).some((m) => m.waits)) assert.ok(['crown', 'last-steps'].includes(id), `${id}: look at its doorway with and without the plate`)
  assert.ok(readFileSync('src/metal/engine/house.ts', 'utf8').includes('!(m.userData.own && this.suites.some((q) => q.id === m.userData.own && !q.gave))'))
})
