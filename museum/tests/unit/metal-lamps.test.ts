import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { apartOf, cellsIn, lampsOf, lampsOnly, pairAt, shareAt, strongest, type Beam, ownGleam } from '../../src/metal/engine/beams'
import { FIRE_FROM, Flames, lowered, smallFlames } from '../../src/metal/engine/flames'
import { ROOM_FS } from '../../src/metal/engine/metal'

const lamp = (x: number, y: number, z: number, p = 100): Beam => ({ at: [x, y, z], to: [x, y - 1, z], power: [p, p, p], round: 0.5 })
test('a cell names the four lamps that light it most, the strongest first', () => {
  const l = [40, 10, 30, 5, 20].map((x) => ({ at: [x, 0, 0] as [number, number, number], lum: 1 })); assert.deepEqual(strongest(l, 0, 0, 0, 0), [3, 1, 4, 2]); assert.deepEqual(strongest(l.slice(0, 2), 0, 0, 0, 0), [1, 0, 255, 255]); l[0].lum = 1e4; assert.equal(strongest(l, 0, 0, 0, 0)[0], 0)
})
test('the lamps keep their places, their width and their power', () => {
  const g = lampsOf([lamp(-40, 3, 0), lamp(40, 60, 9, 400 * Math.PI)], new THREE.Box3(new THREE.Vector3(-50, 0, -50), new THREE.Vector3(50, 80, 50))), i = g.colour.image as unknown as { width: number; height: number; data: Float32Array }
  assert.deepEqual([i.width, i.height], [2, 2]); assert.deepEqual([...i.data.slice(4, 8)], [40, 60, 9, 0.25]); assert.ok(Math.abs(i.data[12] - 100) < 1e-3); assert.equal(g.vector.magFilter, THREE.NearestFilter)
})
test('only a list of round lamps is read this way, and one program has either way, never both', () => {
  assert.ok(lampsOnly([lamp(0, 0, 0)])); assert.ok(!lampsOnly([])); assert.ok(!lampsOnly([lamp(0, 0, 0), { at: [0, 0, 0], to: [0, 1, 0], power: [1, 1, 1], cone: 30 }])); assert.ok(!lampsOnly(Array.from({ length: 255 }, () => lamp(0, 0, 0))))
  assert.match(readFileSync('src/metal/engine/metal.ts', 'utf8'), /\['BEAMS', light\.uBeam && !light\.uFew\]/)
})
test('a tall fire does not light the things about it as if it were the flame of a small lamp', () => {
  assert.deepEqual([...smallFlames(Float32Array.from([1, 2, 3, 0.0625, 4, 5, 6, 7.5]))], [1, 2, 3, 0.0625]); assert.equal(smallFlames(new Float32Array(0)).length, 0); assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /nearOf\(small\)/)
})
test('the evening air lies over the open air alone, and lamps brighten a metal toward its edge', () => {
  const s = readFileSync('src/metal/engine/metal.ts', 'utf8'); assert.equal(s.split('hazed(').length, 2); assert.match(s, /#if defined\(FEW\)\|\|defined\(OUTER\)\n {2}o3=hazed\(o3,vP,eye\);\n#endif/); assert.match(s, /#if defined\(FEW\)\|\|defined\(APART\)\n {2}o3\+=\(1\.-base\)\*rim\*more\*metal;\n#endif/)
})
test('fires cover what is behind them, small flames shine through each other', () => {
  const f = new Flames({}, { value: 1 }), dst = (m: THREE.Object3D) => ((m as THREE.Mesh).material as THREE.Material).blendDst, small = [1, 2, 3, 0.06], big = [4, 5, 6, 7.5], one = f.light(Float32Array.from(big), 'a'), two = f.light(Float32Array.from([...small, ...big]), 'b')
  assert.equal(dst(one), THREE.OneMinusSrcAlphaFactor); assert.equal(one.children.length, 0); assert.equal(dst(two), THREE.OneMinusSrcColorFactor); assert.equal(dst(two.children[0]), THREE.OneMinusSrcAlphaFactor)
})

test('a work has the lamps that its room aims at it, from where they hang', () => {
  const power: [number, number, number] = [40 * Math.PI, 40 * Math.PI, 40 * Math.PI], lamp = (at: [number, number, number]) => ({ at, to: [0, 1, 0] as [number, number, number], power, cone: 30, blend: 0.5 })
  const l = pairAt([lamp([0, 3, 0]), lamp([4, 1, 0]), lamp([4, 1.1, 0]), { ...lamp([0, 3, 3]), to: [9, 1, 3] as [number, number, number] }], 0, 1, 0)
  assert.equal(l.length, 2); assert.ok(Math.abs(l[0].light[0] - 2.5) < 1e-6 && l[0].from[1] > 0.999); assert.ok(l[1].from[0] > 0.99 && Math.abs(l[1].light[1] - 1.25) < 0.01); assert.deepEqual(pairAt([], 0, 0, 0), [])
})
test('every room that tells of its lamps lights its works with them, one that says no does not', () => {
  const h = readFileSync('src/metal/engine/house.ts', 'utf8'), added = JSON.parse(readFileSync('scripts/rooms/added.json', 'utf8'))
  assert.match(h, /\|\| !s \|\| s\.info\.aims === false \|\| lampsOnly\(s\.info\.beams\)\) return null; const lamps = lampsForWorks\(s\.info\); if \(!lamps\.length\) return null/); assert.deepEqual(Object.keys(added).filter((k) => added[k].aims === false), [], 'no room keeps its lamps from its works')
})
test('the strongest lamps have a highlight of their own, six on high and none on medium, on every maker of card', () => {
  assert.deepEqual(ownGleam('high'), [6, 2, 2]); assert.equal(ownGleam('medium'), null); assert.equal(ownGleam('low'), null); assert.deepEqual(ownGleam('low', 'own'), [6, 2, 2]); assert.equal(ownGleam('high', 'one'), null)
})
test('the fires under the Round burn half as high and none becomes a small flame', () => {
  assert.deepEqual([...lowered(Float32Array.from([1, 2, 3, 6, 4, 5, 6, 0.75]))], [1, 2, 3, 3, 4, 5, 6, FIRE_FROM]); assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /flames\.light\(fire, p\.id, s\.id === 'outside', s\.info\.expose\)/)
  const at = (low: boolean) => [...((new Flames({}, { value: 1 }).light(Float32Array.from([4, 5, 6, 6]), 'a', low).geometry.getAttribute('at') as THREE.BufferAttribute).array)][3]; assert.equal(at(true), 3); assert.equal(at(false), 6)
})
test('a narrow lamp that aims at the middle of a tall work gives its foot and its top less', () => {
  const spot = { at: [0, 1, 3], to: [0, 1, 0], power: [100, 100, 100], cone: 20, blend: 0.5 } as unknown as Beam, wide = { ...spot, at: [3, 1, 0], cone: 120 } as unknown as Beam, l = pairAt([spot, wide], 0, 1, 0), heads = l.map((q) => q.from)
  const [mid, top, foot] = [1, 1.6, 0.4].map((y) => shareAt([spot, wide], 0, y, 0, heads)), k = heads.findIndex((f) => f[2] > 0.9); assert.equal(heads.length, 2)
  assert.ok(top[k] < 0.1 * mid[k] && foot[k] < 0.1 * mid[k]); assert.ok(top[1 - k] > 0.8 * mid[1 - k]); assert.ok(Math.abs(mid[0] - Math.max(...l[0].light)) < 0.01 * mid[0])
})
test('the shader finds the names of every cell where the table holds them', () => {
  const box = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(9, 4, 6)), [X, Y, Z] = cellsIn(box).cells, a = apartOf([lamp(2, 3, 2), lamp(7, 3, 4)], box)!, { width, height, depth } = a.who.image as unknown as { width: number; height: number; depth: number }
  const s = ROOM_FS.match(/textureSize\(uWho,0\)\/ivec3\((\d+),1,1\)\);ivec3 own3=ivec3\(cell\)\*ivec3\((\d+),1,1\);/); assert.ok(s); const [part, step] = s.slice(1).map(Number), at = [...ROOM_FS.matchAll(/texelFetch\(uWho,own3(?:\+ivec3\((\d+),0,0\))?,0\)/g)].map((m) => +(m[1] ?? 0)), reads = at.length; assert.deepEqual(at, Array.from({ length: reads }, (_, i) => i))
  assert.deepEqual([height, depth], [Y, Z]); assert.equal(reads, width / X)
  for (let c = 0; c < X; c++) assert.equal(Math.floor(((c + 0.5) / X) * (width / part)) * step, c * (width / X), `cell ${c}`)
})
