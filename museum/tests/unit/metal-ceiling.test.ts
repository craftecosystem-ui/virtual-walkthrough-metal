import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { ceiling, capital, capitalShown, HIDDEN_FROM, LID, lightRound, NAMES, RAILING, rideCeiling, RING, ringAt, slotRing, THROAT, throat } from '../../src/metal/engine/ceiling'
import { FLOORS, GONG, THE_GONG } from '../../src/metal/world/plan'

/** A lid as the packing gives it: two circles of corners, with a seam in the north, and its light in a strip. */
const lid = () => { const g = new THREE.BufferGeometry(), p: number[] = [], l: number[] = [], ix: number[] = [], n = 96; for (const r of [LID.eye, 9.66, 10.62]) for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2; p.push(Math.sin(a) * r, LID.y, -Math.cos(a) * r); l.push(0.1 + (0.8 * k) / n, r / 20) } for (let k = 0; k < n; k++) ix.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv1', new THREE.Float32BufferAttribute(l, 2)); g.setIndex(ix); return g }
const light = lightRound(lid(), new THREE.Matrix4(), LID.eye)!, heights = Array.from({ length: 401 }, (_, i) => FLOORS.fire + ((GONG.dock - FLOORS.fire) * i) / 400)
const corners = (g: THREE.BufferGeometry) => { const a = g.getAttribute('position'); return Array.from({ length: a.count }, (_, i) => ({ r: Math.hypot(a.getX(i), a.getZ(i)), y: a.getY(i) })) }

test('the ring lies flush in the lid at every storey, and on the last way the railing never touches it nor it the floor of the Crown', () => {
  for (const s of THE_GONG.stops) assert.equal(ringAt(s.y), LID.y)
  for (const y of heights) { assert.ok(ringAt(y) - (y + RAILING) > 0.002, `railing at ${y}`); assert.ok(ringAt(y) + RING.thick < FLOORS.crown - 0.004, `floor of the Crown at ${y}`) }
  assert.ok(ringAt(GONG.dock) > LID.y + 0.9); for (const q of corners(slotRing(light))) assert.ok(q.r >= LID.slot[0] && q.r <= LID.slot[1] && q.y >= LID.y - 1e-4 && q.y <= LID.y + RING.thick + 1e-4)
})
test('the capital and the lining of the eye leave the table of the gong its way, at every height it reaches', () => {
  const top = GONG.dock + GONG.tableHigh + 0.04, all = corners(capital(light)); let low = 1e9
  for (const q of all) { low = Math.min(low, q.y); if (q.y <= top) assert.ok(q.r < GONG.hole - 0.015, `${q.r} m from the axis at ${q.y}`) }
  assert.ok(low > FLOORS.lamp + GONG.rim + 2 + 3, 'over the head of whoever stands on the plate at the Lamp'); assert.ok(all.some((q) => q.r > 2.2 && q.y > top + 0.05))
  for (const q of corners(throat(light))) { assert.ok(q.r > 4.436 + 0.01, 'the rim of the table'); assert.ok(q.y < FLOORS.crown - 0.02) }
  assert.ok(THROAT.from > GONG.dock + 0.09, 'over the plate where it stands under the Crown')
})
test('nobody sees the capital come or go: the plate of the gong is before it, and it never stands in the Crown', () => {
  const all = corners(capital(light)), at = (x: number, y: number) => ({ x, y: y + 1.62, z: 0 }); for (const s of THE_GONG.stops) assert.equal(capitalShown(s.y, at(7, s.y)), true); assert.equal(capitalShown(GONG.dock, at(14, FLOORS.lamp)), false); assert.equal(capitalShown(FLOORS.lamp, at(7, FLOORS.crown)), false); assert.equal(capitalShown(FLOORS.lamp, at(60, 0)), false)
  // from the storey of the Lamp and all below it, at the height where it is switched: every line of sight to it goes through the plate, through the lid outside its eye, or through the wall of the shaft over its gates and lattices
  for (const eye of [FLOORS.lamp + 1.8, FLOORS.lamp + 1.2, FLOORS.sky + 1.62, FLOORS.fire + 1.62]) for (let from = 1.7; from < 27.2; from += 0.4) for (const q of all) for (const s of [1, -1]) {
    const way = (y: number) => Math.abs(from + ((s * q.r - from) * (y - eye)) / (q.y - eye)); assert.ok(way(HIDDEN_FROM) < GONG.edge || way(LID.y) > LID.eye || (from > 10.62 && way(63) > 10.5), `eye ${eye} at ${from} m, corner ${q.r} ${q.y}`)
  }
})
test('it comes only to the storey of the Lamp, with the skin and the light of the lid, and is light', () => {
  const skin = new THREE.MeshStandardMaterial(); skin.name = LID.skin; const form = new THREE.Group(); form.add(new THREE.Mesh(lid(), skin))
  assert.equal(ceiling('shaft-sky', form), 0); assert.equal(ceiling('lamp', form), 0); assert.equal(form.children.length, 1); const n = ceiling('shaft-lamp', form); assert.ok(n > 3000 && n < 12000, `${n} triangles`); assert.equal(form.children.length, 4)
  for (const m of form.children.slice(1) as THREE.Mesh[]) {
    assert.equal(m.material, skin); const u = m.geometry.getAttribute('uv1'), ix = m.geometry.index!; for (let i = 0; i < u.count; i++) assert.ok(u.getX(i) > 0.099 && u.getX(i) < 0.901)
    for (let i = 0; i < ix.count; i += 3) { const l = [0, 1, 2].map((k) => u.getX(ix.getX(i + k))); assert.ok(Math.max(...l) - Math.min(...l) < 0.05, `${m.name}: a triangle reaches over the seam of the light`) }
    const p = m.geometry.getAttribute('position'), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = m.geometry.getAttribute('normal'), nn = new THREE.Vector3()
    for (let i = 0; i < ix.count; i += 3) { a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)).sub(a); c.fromBufferAttribute(p, ix.getX(i + 2)).sub(a); assert.ok(b.cross(c).dot(nn.fromBufferAttribute(q, ix.getX(i))) > -1e-6) }
  }
  const root = new THREE.Group(); root.add(form); const ring = form.children.find((m) => m.name === NAMES.ring)!, top = form.children.find((m) => m.name === NAMES.capital)!; for (const m of form.children) m.matrixAutoUpdate = false
  rideCeiling(root, GONG.dock, new THREE.Vector3(0, 66, 8)); assert.ok(Math.abs(ring.matrixWorld.elements[13] - (ringAt(GONG.dock) - LID.y)) < 1e-9); assert.equal(top.visible, false); rideCeiling(root, FLOORS.lamp, new THREE.Vector3(0, 57.6, 7)); assert.equal(ring.matrixWorld.elements[13], 0); assert.equal(top.visible, true)
})
