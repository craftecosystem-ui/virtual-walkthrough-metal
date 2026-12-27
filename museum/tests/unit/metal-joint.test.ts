import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { DEPTH, jointOf } from '../../src/metal/engine/joint'

test('nobody looks through the joint between the table of the gong and the floor of the Crown', () => {
  const R = 4.436, HOLE = 4.55, top = 64.83, floor = 64.82, table = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.07, 192)); table.position.y = top - 0.035
  const m = jointOf([table])!, b = new THREE.Box3().setFromObject(m); assert.ok(b.max.y < floor && b.max.y > floor - 0.07); assert.ok(Math.abs(b.max.y - (top - DEPTH)) < 1e-4)
  const ray = new THREE.Raycaster(); let seen = 0
  for (const [eye, up] of [[10.6, 1.62], [6, 1.62], [9.9, 1.1]] as const) for (let a = 0; a < 360; a += 3) {
    const to = new THREE.Vector3(Math.sin((a * Math.PI) / 180) * (R + HOLE) / 2, floor, Math.cos((a * Math.PI) / 180) * (R + HOLE) / 2), from = new THREE.Vector3(0, floor + up, eye); ray.set(from, to.clone().sub(from).normalize())
    assert.ok(ray.intersectObjects([m, table]).length, `through the joint at ${a} degrees, from ${eye} m`); seen++
  }
  assert.equal(seen, 360); assert.equal(jointOf([]), null)
})
test('it comes and goes with the table', () => { assert.match(fs.readFileSync('src/metal/engine/house.ts', 'utf8'), /jointOf\(p\.tray\)[^\n]*p\.tray\.push\(/) })
