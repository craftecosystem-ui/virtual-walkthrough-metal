import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { nearest, Ways } from '@/metal/engine/ways'

let seed = 7; const lot = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const skins = Array.from({ length: 40 }, (_, k) => ({ q: { at: Float32Array.from({ length: 3 * (20 + 13 * k) }, () => lot() * 40 - 20) }, frames: k % 5 ? [{ value: new THREE.Matrix4() }] : [{ value: new THREE.Matrix4() }, { value: new THREE.Matrix4().makeRotationY(1).setPosition(5, 0, -9) }] }))
const truly = (s: (typeof skins)[number], eye: THREE.Vector3) => Math.min(...s.frames.map((f) => { const p = eye.clone().applyMatrix4(f.value); return nearest(s.q.at, p.x, p.y, p.z) }))

test('whoever stands still gets every way as it is', () => {
  const w = new Ways(), eye = new THREE.Vector3(1, 1.6, 2); w.all(skins); for (let i = 0; i < 9; i++) w.step(eye, 9)
  for (const s of skins) assert.equal(w.to(s.q, s.frames, eye), truly(s, eye))
})
test('on the way it is never longer than it is, and hardly shorter', () => {
  const w = new Ways(), eye = new THREE.Vector3(-3, 1.6, 0); w.all(skins); for (const s of skins) w.to(s.q, s.frames, eye)
  for (let i = 0; i < 300; i++) { eye.x += 0.025; eye.z += 0.01; w.step(eye, 9); if (i % 9 === 2) for (const s of skins) { const a = Math.sqrt(w.to(s.q, s.frames, eye)), b = Math.sqrt(truly(s, eye)); assert.ok(a <= b + 1e-6, `${a} ${b}`); assert.ok(b - a < 0.027 * 2 * 11, `${a} ${b}`) } }
})
test('after a jump, and where a room itself has moved, it is reckoned at once', () => {
  const w = new Ways(), eye = new THREE.Vector3(0, 1.6, 0), s = skins[5]; w.to(s.q, s.frames, eye); eye.set(12, 1.6, 3); assert.equal(w.to(s.q, s.frames, eye), truly(s, eye))
  s.frames[1].value.setPosition(5, 3, -9); assert.equal(w.to(s.q, s.frames, eye), truly(s, eye))
})
test('a skin that lies nowhere is infinitely far', () => { const w = new Ways(), q = { at: new Float32Array(0) }, f = [{ value: new THREE.Matrix4() }]; assert.equal(w.to(q, f, new THREE.Vector3()), 1e9); assert.equal(w.to(q, f, new THREE.Vector3(0.1, 0, 0)), 1e9) })
