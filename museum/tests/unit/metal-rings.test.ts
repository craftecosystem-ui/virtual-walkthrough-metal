import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { alongOf, courseAt, nearestOf, Swing } from '../../src/metal/engine/rings'

const HOUSE = { degrees: 0.207, swing: [-72, 72] as [number, number], start: -8 }, MARKET = { degrees: 0.195, swing: [-76, 17] as [number, number], start: -76 }, T = Date.UTC(2026, 11, 25) / 1000
type Course = typeof courseAt
function faults(course: Course) {
  const out: string[] = []
  for (const r of [HOUSE, MARKET]) { let was = course(r, T); for (let t = 0; t < 20000; t += 0.5) { const a = course(r, T + t); if (a < r.swing[0] - 1e-6 || a > r.swing[1] + 1e-6) out.push('strikes the chain'); if (Math.abs(a - was) > r.degrees * 0.5 + 1e-6) out.push('too fast'); was = a } }
  return [...new Set(out)]
}

test('a ring stays in its range and is never faster than its maker wants', () => assert.deepEqual(faults(courseAt), []))
test('it starts where it was baked', () => { const zero = Date.UTC(2026, 0, 1) / 1000; assert.ok(Math.abs(courseAt(HOUSE, zero) + 8) < 1e-9); assert.ok(Math.abs(courseAt(MARKET, zero) + 76) < 1e-9) })
test('two visitors who came at different times see the same ring', () => {
  const a = new Swing(HOUSE), b = new Swing(HOUSE); let x = 0, y = 0; for (let t = 0; t < 300; t += 1 / 30) { x = a.step(T + t, 1 / 30, false); if (t > 200) y = b.step(T + t, 1 / 30, false) } assert.equal(x, y)
})
test('less motion: it stands, and finds back softly when motion is wanted again', () => {
  const s = new Swing(HOUSE), at = s.step(T, 0.03, true); for (let k = 1; k < 100; k++) assert.equal(s.step(T + k * 5, 0.03, true), at)
  let was = at; for (let k = 0; k < 6000; k++) { const a = s.step(T + 500 + k / 30, 1 / 30, false); assert.ok(Math.abs(a - was) < (2.5 + 0.21) / 30 + 1e-6); was = a } assert.ok(Math.abs(was - courseAt(HOUSE, T + 500 + 5999 / 30)) < 0.01)
})
test('the hour has no part in the course: by night the rings hang as in the evening, where the light was baked', () => {
  assert.equal(new Swing(HOUSE).step.length, 3); for (const f of ['house', 'plain']) assert.match(readFileSync(`src/metal/engine/${f}.ts`, 'utf8'), /swing\.step\(now, dt, still\)/)
})
test('broken on purpose: a ring that goes round instead of swinging is caught', () => assert.ok(faults((r, t) => ((r.degrees * (t - T)) % 360) + r.start).includes('strikes the chain')))
test('the way to a ring is measured to the ring, not to the box around it', () => {
  const g = new THREE.TorusGeometry(70, 1, 6, 200), m = new THREE.Mesh(g); m.position.set(0, 38, 0); m.updateMatrixWorld(true); const l = alongOf([m], new THREE.Matrix4()); assert.ok(l.length / 3 >= 384 && l.length / 3 < 800); assert.ok(Math.abs(nearestOf(l, { x: 0, y: 38, z: 0 }) - 69) < 1); assert.ok(nearestOf(l, { x: 72, y: 38, z: 0 }) < 3)
})
const o = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')).rooms.outside.rings as { glb: string; turns: Record<string, unknown> } | undefined
test('every ring that turns is found in the files of the rings', { skip: (!o || !existsSync(`public${o.glb}`)) && 'the packed rooms are not here' }, () => {
  const b = readFileSync(`public${o!.glb}`), names = (JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as { nodes: { name?: string }[] }).nodes.map((n) => n.name ?? ''); assert.deepEqual(Object.keys(o!.turns).filter((k) => !names.some((n) => n === k || n.endsWith(`@${k}`))), [])
})
