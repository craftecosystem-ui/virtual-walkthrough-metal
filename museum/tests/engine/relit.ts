import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { RELIT, relight } from '../../src/metal/engine/relit'

/** A round wall of 48 parts, its light in one straight band from the south on. */
const wall = (name: string) => { const at: number[] = [], uv: number[] = [], ix: number[] = []; for (let i = 0; i <= 48; i++) for (const [y, v] of [[-9, 0.8], [-1, 0.3]]) { const a = (i * 7.5 - 180) * Math.PI / 180; at.push(Math.sin(a) * 13.7, y, -Math.cos(a) * 13.7); uv.push(i / 48, v) } for (let i = 0; i < 48; i++) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('uv1', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const m = new THREE.Mesh(g); m.name = name; const o = new THREE.Group(); o.add(m); return { o, m } }
const named = (o: THREE.Object3D) => o.name, deg = (u: number) => u * 360 - 180
/** Which degrees of the light picture are shown at each corner, with the degrees where the corner stands. */
const shown = (m: THREE.Mesh) => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = g.getAttribute('position'), l = g.getAttribute('uv1'); return Array.from({ length: p.count }, (_, i) => ({ at: Math.atan2(p.getX(i), -p.getZ(i)) * 180 / Math.PI, light: deg(l.getX(i)), v: l.getY(i), y: p.getY(i) })) }
test('nothing of the spoiled part of the light is shown any more, the rest stays as it was, and there is no step at its edges', () => {
  const { from, to } = RELIT['shaft-mouth']; for (const room of ['shaft-mouth', 'shaft-mouth-far']) {
    const { o, m } = wall('pit-lining'); assert.equal(relight(room, o, named), 12); const l = shown(m); assert.equal(l.length, 48 * 6)
    for (const q of l) { assert.ok(q.light <= from + 0.01 || q.light >= to - 0.01, `${q.at}: ${q.light}`); assert.ok(Math.abs(q.v - (q.y < -5 ? 0.8 : 0.3)) < 1e-6); if (q.at < from - 0.1 || q.at > to + 0.1) assert.ok(Math.abs(q.light - q.at) < 0.01 || Math.abs(Math.abs(q.at) - 180) < 0.01); if (Math.abs(q.at - from) < 0.1 || Math.abs(q.at - to) < 0.1) assert.ok(Math.abs(q.light - q.at) < 0.01, 'no step at the edge') }
  }
})
test('no other piece and no other room is touched', () => { const a = wall('shaft-pit'), was = a.m.geometry; assert.equal(relight('shaft-mouth', a.o, named), 0); assert.equal(a.m.geometry, was); const b = wall('pit-lining'); assert.equal(relight('fire', b.o, named), 0) })
