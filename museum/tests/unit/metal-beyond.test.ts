import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { BEYOND, lightNear, panels } from '../../src/metal/engine/beyond'

test('whoever looks through a door of the core meets a wall, a ceiling or a floor, and its front', () => {
  const l = panels().map((q) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(q.position), 3)); g.setIndex(q.index); return new THREE.Mesh(g, new THREE.MeshBasicMaterial()) }), sill = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 54.8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(); l.push(sill); for (const x of [-1.32, 1.32]) for (const z of [-25.83, 25.83]) { const jamb = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 3.25).rotateY(Math.PI / 2), sill.material); jamb.position.set(x, 1.625, z); jamb.updateMatrixWorld(true); l.push(jamb) }
  for (const s of BEYOND.sides) for (const [x, y, z] of [[0, 1.62, 70], [4, 1.62, 28], [-6, 1.62, 27.5], [0.5, 1.62, 26.4], [0, 1.62, 150]]) for (let i = -1; i <= 1; i += 0.25) for (let h = 0.2; h < 3.25; h += 0.4) {
    const eye = new THREE.Vector3(x * s, y, z * s), to = new THREE.Vector3(i * 1.31 * s, h, 25.88 * s); ray.set(to, to.clone().sub(eye).normalize()); assert.ok(ray.intersectObjects(l).length > 0, `${s} ${x} ${z} ${i} ${h}`)
  }
  for (const q of panels()) { const p = [0, 1, 2].map((k) => new THREE.Vector3(...q.position.slice(k * 3, k * 3 + 3))), n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize(); assert.ok(n.dot(new THREE.Vector3(...q.normal.slice(0, 3))) > 0.99) }
})
test('a panel takes the light of the nearest face that looks the same way', () => {
  const g = new THREE.PlaneGeometry(1, 1); g.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(8).fill(0.25), 2)); const m = new THREE.Mesh(g)
  assert.deepEqual(lightNear([m], [0, 0, 0], [0, 0, 1]), [0.25, 0.25]); assert.equal(lightNear([m], [0, 0, 0], [0, 0, -1]), null)
})
