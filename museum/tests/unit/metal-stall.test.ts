import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { describe, it } from 'node:test'
import * as THREE from 'three'
import { GLASS } from '../../src/metal/engine/lantern'
import { read, Stall } from '../../src/metal/engine/stall'
import { TABLE_FS } from '../../src/metal/engine/metal'
import { BOARD, CLOTH, LAID, RAIL } from '../../src/metal/market/table'
import { WARE_IDS } from '../../src/metal/market/wares'
import { PLAN } from '../../src/metal/world/plan'

const b = fs.readFileSync(path.join(import.meta.dirname, '../../src/metal/market/table.bin')), { head, near, far, shade } = read(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)
const count = (g: THREE.BufferGeometry) => g.index!.count / 3

describe('the table of the bazaar', () => {
  it('shows what can be asked for, all of it and nothing else', () => { assert.deepEqual([...new Set(LAID.map((l) => l.ware))].sort(), [...WARE_IDS].sort()); assert.deepEqual(head.boxes.map((q) => q.ware), LAID.map((l) => l.ware)) })
  it('keeps to its number of triangles', () => { assert.ok(count(near) <= 27000); assert.ok(count(far) <= 1500); assert.ok(count(far) > 500) })
  it('was laid out from the list as it stands', () => {
    for (const [i, l] of LAID.entries()) { const q = head.boxes[i], x = BOARD.x - (l.hangs ? RAIL.b : l.b), z = BOARD.z - l.a; assert.ok(x > q.min[0] - 0.02, l.ware); assert.ok(x < q.max[0] + 0.02, l.ware); assert.ok(z > q.min[2] - 0.02, l.ware); assert.ok(z < q.max[2] + 0.02, l.ware) }
  })
  it('stands on the cloth, before the rack, and nothing over the edge', () => {
    for (const [i, q] of head.boxes.entries()) {
      if (LAID[i].hangs) { assert.ok(q.max[1] > RAIL.y); assert.ok(q.min[1] > BOARD.y + 0.05); continue }
      assert.ok(Math.abs(q.min[1] - BOARD.y - CLOTH.thick) < 0.002); assert.ok(q.max[0] < BOARD.x); assert.ok(q.min[0] > BOARD.x - CLOTH.to); assert.ok(Math.max(Math.abs(q.min[2]), Math.abs(q.max[2])) < CLOTH.half)
    }
  })
  it('sets no two things into one another, and no two of a kind of one size side by side', () => {
    for (let i = 0; i < LAID.length; i++) for (let j = 0; j < i; j++) {
      const p = head.boxes[i], q = head.boxes[j], cut = [0, 1, 2].map((k) => Math.min(p.max[k], q.max[k]) - Math.max(p.min[k], q.min[k])); assert.equal(cut.every((c) => c > 0.012), false, `${j} ${q.ware} and ${i} ${p.ware}: ${cut.map((c) => c.toFixed(3))}`)
      if (LAID[i].ware === LAID[j].ware && Math.hypot(LAID[i].a - LAID[j].a, LAID[i].b - LAID[j].b) < 0.3) assert.equal(LAID[i].size !== LAID[j].size || LAID[i].turn !== LAID[j].turn, true)
    }
  })
  it('has whole numbers in every point', () => { for (const g of [near, far]) { assert.equal(g.getAttribute('position').array.every(Number.isFinite), true); const n = g.getAttribute('position').count; assert.equal(g.index!.array.every((i) => i < n), true); assert.equal(['normal', 'uv', 'color', 'make'].every((k) => g.getAttribute(k).count === n), true) } assert.equal(shade.length, head.shade.w * head.shade.h) })
  it('winds the skins in their true size: a picture of the hammer marks is some twelve centimetres wide, and not a hair', () => {
    for (const g of [near, far]) {
      const p = g.getAttribute('position'), u = g.getAttribute('uv'), a = new THREE.Vector3(), b = new THREE.Vector3(), per: number[] = []
      for (let i = 0; i < g.index!.count; i += 3) { const [j, k] = [g.index!.getX(i), g.index!.getX(i + 1)], d = a.fromBufferAttribute(p, j).distanceTo(b.fromBufferAttribute(p, k)); if (d > 1e-3) per.push(Math.hypot(u.getX(j) - u.getX(k), u.getY(j) - u.getY(k)) / d) }
      per.sort((x, y) => x - y); const half = per[per.length >> 1]; assert.ok(half > 5 && half < 40, `${half} pictures to a metre`)
    }
  })
  it('tells which ware is meant, and nothing before it is here', () => {
    const s = new Stall({} as never), i = LAID.findIndex((l) => l.ware === 'plate'), q = head.boxes[i], mid = new THREE.Vector3().fromArray(q.min).add(new THREE.Vector3().fromArray(q.max)).multiplyScalar(0.5), eye = new THREE.Vector3(-62.1, 17.02, mid.z), ray = new THREE.Ray(eye, mid.clone().sub(eye).normalize()); assert.equal(s.aim(ray), null)
    Object.assign(s, { state: 'here', parts: { near: { visible: true }, far: { visible: false } }, boxes: head.boxes.map((h) => ({ ware: h.ware, box: new THREE.Box3(new THREE.Vector3(...h.min), new THREE.Vector3(...h.max)) })) }); assert.equal(s.aim(ray)?.ware, 'plate'); assert.equal(s.aim(new THREE.Ray(eye, new THREE.Vector3(1, 0, 0))), null)
  })
  it('has eleven lanterns on the fourth stall, four of them lit, and none in another', () => {
    assert.equal(GLASS.all.length, 11); assert.equal(GLASS.all.filter((q) => q[5]).length, 4); assert.ok(GLASS.triangles < 5000)
    for (const [i, p] of GLASS.all.entries()) for (let j = 0; j < i; j++) { const q = GLASS.all[j]; assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > p[3] + q[3]) }
  })
  it('is lit by a room that the plan knows, and takes its skins from one picture of layers', () => { assert.equal(PLAN.rooms.some((r) => r.id === 'stair-west'), true); assert.ok(TABLE_FS.includes('sampler2DArray uNrm')); assert.ok(!TABLE_FS.includes('uDye;')) })
})
