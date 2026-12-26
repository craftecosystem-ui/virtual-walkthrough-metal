import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { alongV, workMaterial } from '../../src/metal/engine/metal'

const src = (f: string) => readFileSync(`src/metal/engine/${f}`, 'utf8')
/** The normal as the shader of the works reckons it: from the steps of place and picture between two points of the screen. */
function turned(t: THREE.Vector3, w: number, N: THREE.Vector3, px: THREE.Vector3, py: THREE.Vector3, ux: THREE.Vector2, uy: THREE.Vector2) {
  const A = py.clone().cross(N), C = N.clone().cross(px), T = A.clone().multiplyScalar(ux.x).addScaledVector(C, uy.x), B = A.clone().multiplyScalar(ux.y).addScaledVector(C, uy.y), k = 1 / Math.sqrt(Math.max(T.dot(T), B.dot(B)))
  return new THREE.Vector3().addScaledVector(T, k * t.x).addScaledVector(B, k * t.y * w).addScaledVector(N, t.z).normalize()
}
const sign = (mark: unknown) => (workMaterial({}, { map: null, nrm: new THREE.Texture(), mr: null, up: alongV(mark) }).uniforms.uHas.value as THREE.Vector4).w

test('the reckoning here is the one of the shader', () => {
  const m = src('metal.ts'); for (const line of ['t.y*=uHas.w;', 'A=cross(py,N),C=cross(N,px),T=A*ux.x+C*uy.x,B=A*ux.y+C*uy.y;', 'n=normalize(T*k*t.x+B*k*t.y+N*t.z);']) assert.ok(m.includes(line), line)
  assert.match(src('works.ts'), /up: alongV\(std\.userData\.green\)/)
})
test('a raised dome is lit on the side of the lamp, whichever way its relief picture is written', () => {
  /* A plate that faces +z with its picture upright: the second coordinate runs down, as in every file of a work. */
  const N = new THREE.Vector3(0, 0, 1), px = new THREE.Vector3(0.001, 0, 0), py = new THREE.Vector3(0, 0.001, 0), ux = new THREE.Vector2(0.001, 0), uy = new THREE.Vector2(0, -0.001)
  for (const mark of ['down', 'up', undefined]) for (let a = 0; a < 360; a += 30) {
    const side = new THREE.Vector3(Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180), 0), lamp = side.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, 0, 0.6)), on = (s: number) => { const real = side.clone().multiplyScalar(0.5 * s).add(new THREE.Vector3(0, 0, Math.sqrt(0.75))), told = new THREE.Vector3(real.x, mark === 'up' ? real.y : -real.y, real.z), n = turned(told, sign(mark), N, px, py, ux, uy); assert.ok(n.distanceTo(real) < 1e-6, `${mark} ${a}`); return n.dot(lamp) }
    assert.ok(on(1) > on(-1) + 0.5, `${mark}: the lamp at ${a} lights the wrong side`)
  }
})
