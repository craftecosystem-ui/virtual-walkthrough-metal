import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { clearTo, openOf, pastWall, shineOf, spreadOf, STILL, TURNED, turnedIn, turnedOver } from '../../src/metal/engine/doubled'

const s = STILL.lamp, at = (r: number, a: number): [number, number] => [r * Math.sin((a * Math.PI) / 180), -r * Math.cos((a * Math.PI) / 180)]
const flame = (r: number, a: number, y: number): [number, number, number] => { const [x, z] = at(r, a); return [x, y, z] }

test('a flame stands in the floor of its own gallery', () => {
  assert.ok(clearTo(s, at(16, 60), flame(20, 60, 1.6))); assert.ok(clearTo(s, at(17, 80), flame(20, 60, 2.4)))
})
test('none shines through the core of the great bell', () => {
  assert.ok(!clearTo(s, at(12, 90), flame(20, 270, 1.6))); assert.ok(!clearTo(s, at(16, 30), flame(20, 150, 1.6)))
})
test('from the hall one sees the flames of the gallery only through its door', () => {
  assert.ok(clearTo(s, at(17, 5), flame(17.4, 25, 1))); assert.ok(!clearTo(s, at(13, 5), flame(13, 25, 1))); assert.ok(!clearTo(s, at(17, 11), flame(17, 12.6, 5)))
})
test('the four walls stand alike in all four corners', () => {
  for (const [a, b] of [[5, 25], [-5, -25], [175, 155], [185, 205]]) { assert.ok(clearTo(s, at(17, a), flame(17.4, b, 1)), `${a}`); assert.ok(!clearTo(s, at(13, a), flame(13, b, 1)), `${a}`) }
})
test('a flame close over the oil keeps its shape, one far above it grows longer than wide', () => {
  const [w0, l0] = spreadOf(0.1, 0.2, 0.5, s.sharp), [w1, l1] = spreadOf(0.1, 6, 0.3, s.sharp); assert.ok(w0 < 1.01 && l0 < 1.01); assert.ok(l1 > w1 && l1 > 1.4 && l1 < 4)
})
test('what stands turned over in a floor is a skin of its room, and never the floor itself', () => {
  const rooms = JSON.parse(readFileSync(new URL('../../public/rooms/index.json', import.meta.url), 'utf8')).rooms
  for (const [id, t] of Object.entries(TURNED)) { const floor = rooms[id === 'shaft-lamp' ? 'lamp' : id].polished; for (const k of t.skins) { assert.ok(k in rooms[id].skins, `${id} ${k}`); assert.ok(!floor.skins.includes(k), `${id} ${k}`) } for (const k of t.clear ?? []) assert.ok(t.skins.includes(k), k); assert.equal(floor.y, t.y, id) }
})
test('the open gate shines in the oil as soon as the light form of its storey is there: the bare floor lay before it as a grey square', () => {
  const rooms = JSON.parse(readFileSync(new URL('../../public/rooms/index.json', import.meta.url), 'utf8')).rooms, house = readFileSync('src/metal/engine/house.ts', 'utf8'); assert.ok(rooms['shaft-lamp'].far); assert.ok(house.includes('suiteOf(`${id}-far`'), 'so it is called')
  assert.equal(turnedIn('shaft-lamp-far'), TURNED['shaft-lamp']); assert.equal(turnedIn('voice-far'), undefined)
  const made = () => { const g = new THREE.BoxGeometry(2, 3, 0.2).translate(0, 57.5, 10.9), root = new THREE.Group(), stuff = new THREE.RawShaderMaterial({ uniforms: Object.fromEntries(['uLight', 'uColour', 'uTile', 'uTint', 'uExpo'].map((k) => [k, { value: null }])) }); g.setAttribute('uv1', g.getAttribute('uv')); stuff.userData.skin = 'shaft-mould'; root.add(new THREE.Mesh(g, stuff)); return root }
  for (const id of ['shaft-lamp', 'shaft-lamp-far']) { assert.equal(turnedOver(id, made(), true).length, 2, id); assert.ok(shineOf(id, made(), true)?.name.endsWith('the lit gates'), id) } assert.equal(shineOf('shaft-sky-far', made(), true), null)
})
test('the shine of an open gate lies in the oil only as far as its leaves are open, and never cuts through them', () => {
  assert.equal(openOf(0, 0), 0); assert.equal(openOf(1, 1), 0); assert.equal(openOf(1, 0), 1); let last = -1; for (let k = 0; k <= 1; k += 0.125) { assert.ok(openOf(k, 0) > last); last = openOf(k, 0) }
  const root = new THREE.Group(), stuff = new THREE.RawShaderMaterial({ uniforms: { uExpo: { value: 1 } } }); stuff.userData.skin = 'shaft-mould'; root.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), stuff))
  const { shaft } = JSON.parse(readFileSync(new URL('../../src/metal/world/drawn.json', import.meta.url), 'utf8'))
  for (const id of ['shaft-lamp', 'shaft-lamp-far']) {
    const m = shineOf(id, root, true)!, u = (m.material as THREE.RawShaderMaterial).uniforms, at = m.geometry.getAttribute('position'), glow = m.geometry.getAttribute('uv'); assert.equal(m.userData.shines, 'lamp'); assert.equal(u.uOpen.value, 0, 'dark until the leaves open')
    for (let i = 0; i < at.count; i++) if (glow.getX(i) < 0.5) assert.ok(Math.hypot(at.getX(i), at.getZ(i)) < shaft.r, 'within the wall in which the leaves stand')
  }
})
test('the oil shows nothing of the shaft that its wall hides: the frame and the jambs of the gate, and the rest only through the opening', () => {
  const wall = TURNED['shaft-lamp'].wall!, floor: [number, number][] = [[0, 14], [0.6, 13], [-1.8, 17], [0, -14], [2.5, -19]]
  for (const q of floor) { const z = Math.sign(q[1]); for (const x of [-1.8, 1.8]) assert.ok(pastWall(wall, q, [x, 1.5, 11.2 * z]), `the frame from ${q}`); for (const [x, y] of [[-2.2, 1.5], [2.4, 0.6], [2, 3.8]]) assert.ok(!pastWall(wall, q, [x, y, 10.4 * z]), `the moulding on the far side from ${q}`) }
  assert.ok(pastWall(wall, [0, 14], [1.4, 1, 10.7])); assert.ok(pastWall(wall, [0, 14], [0.5, 1, -10.5]), 'what one sees through the gate'); assert.ok(!pastWall(wall, [0, 14], [0.5, 14, 3]), 'above the arch'); assert.ok(!pastWall(wall, [15, 2], [0, 1, 10.4]), 'from a side hall')
  const g = new THREE.BoxGeometry(2, 1, 0.1).translate(0, 56.5, 10.8), stuff = new THREE.RawShaderMaterial({ uniforms: Object.fromEntries(['uLight', 'uColour', 'uTile', 'uTint', 'uExpo'].map((k) => [k, { value: null }])) }), root = new THREE.Group(); g.setAttribute('uv1', g.getAttribute('uv')); stuff.userData.skin = 'shaft-mould'; root.add(new THREE.Mesh(g, stuff))
  for (const m of turnedOver('shaft-lamp', root, true)) { const s = m.material as THREE.RawShaderMaterial; assert.equal(s.defines.WALL, 'vec3(10.75,1.62,3.60)'); assert.ok(s.fragmentShader.includes('#ifdef WALL')) }
})
test('of a thin leaf the oil shows the face turned to it and never both, in its depth and in its colour', () => {
  for (const [skin, thin] of [['shaft-leaf', true], ['shaft-mould', false]] as const) {
    const g = new THREE.BoxGeometry(2, 1, 0.024).translate(0, 56.5, 10.8), stuff = new THREE.RawShaderMaterial({ side: THREE.DoubleSide, uniforms: Object.fromEntries(['uLight', 'uColour', 'uTile', 'uTint', 'uExpo'].map((k) => [k, { value: null }])) }), root = new THREE.Group(); g.setAttribute('uv1', g.getAttribute('uv')); stuff.userData.skin = skin; root.add(new THREE.Mesh(g, stuff))
    const l = turnedOver('shaft-lamp', root, true); assert.equal(l.length, 2); for (const m of l) { const s = m.material as THREE.RawShaderMaterial; assert.equal('LEAF' in s.defines, thin, skin); assert.ok(s.fragmentShader.includes('#ifdef LEAF') && /in vec3 vN;/.test(s.fragmentShader)) }
  }
})
