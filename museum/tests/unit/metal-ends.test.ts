import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BEHIND, bronze } from '../../src/metal/engine/door'
import { closet, dimmed, ends, leaves, LID, lid, plate } from '../../src/metal/engine/shut'

const ways = [{ a: 'here', b: 'there', p: [0, 0], q: [0, 4], w: 2 }, { a: 'done', b: 'here', p: [0, 0], q: [5, 0], w: 2 }] as never
test('a way to a room that is not built ends where the own room ends, a way to a built one stays open', () => {
  const l = ends(ways, new Set(['here']), (id) => id !== 'there', (id, _x, z) => id === 'here' && z < 1); assert.equal(l.length, 1)
  assert.equal(l[0].to, 'there'); assert.deepEqual(l[0].out, [0, 1]); assert.ok(Math.abs(l[0].at[1] - 1) < 0.03); assert.equal(ends(ways, new Set(['here']), () => true, () => false).length, 0)
  const back = ends(ways, new Set(['here']), (id) => id === 'here' || id === 'there', () => false); assert.equal(back[0].to, 'done'); assert.deepEqual(back[0].out.map((v) => v + 0), [-1, 0])
})
test('the closed way is seen from the room, wider than the opening and higher', () => {
  const b = closet({ from: 'here', to: 'there', at: [3, 7], out: [0.6, 0.8], wide: 2 }, 5), at = (i: number) => b.position.slice(i * 3, i * 3 + 3); assert.equal(b.position.length / 3, 20)
  for (let i = 0; i < b.index.length; i += 3) { const [p, q, r] = [0, 1, 2].map((k) => at(b.index[i + k])), u = q.map((v, k) => v - p[k]), v = r.map((w, k) => w - p[k]), n = b.normal.slice(b.index[i] * 3, b.index[i] * 3 + 3), c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; assert.ok(c[0] * n[0] + c[1] * n[1] + c[2] * n[2] > 0, `corner ${i}`) }
  const mid = [3 + 0.6 * 0.25, 6.6, 7 + 0.8 * 0.25]; for (let i = 0; i < 20; i++) { const p = at(i), n = b.normal.slice(i * 3, i * 3 + 3); assert.ok((mid[0] - p[0]) * n[0] + (mid[1] - p[1]) * n[1] + (mid[2] - p[2]) * n[2] > 0) }
})
test('from a finished room nothing that is not built is drawn', () => { const h = readFileSync('src/metal/engine/house.ts', 'utf8'); const at = h.indexOf('for (const c of this.unbuiltFrom(eye)) veiled.add(c)'); assert.ok(at > 0 && at < h.indexOf('plain?.veil(veiled)')); assert.match(h, /this\.lacking = \[\.\.\.ROOM\.keys\(\), TUBE\]\.filter\(\(id\) => !this\.built\(id\)\)/)
  const p = readFileSync('src/metal/engine/plain.ts', 'utf8'); for (const part of [/this\.gong\.visible = [^;]*!this\.away\('gong'\)/, /this\.post\.visible = [^;]*!this\.away\('shaft'\)/, /this\.away\('shaft'\) \|\| this\.tube\.holds\(g\.y \+ 0\.5\) : this\.away\('gong'\)/]) assert.match(p, part); assert.match(p, /away\(id: string\) \{ return this\.gone\.has\(id\) \|\| this\.veiled\.has\(id\) \}/) })
const faces = (b: ReturnType<typeof plate>) => { for (let i = 0; i < b.index.length; i += 3) { const [p, q, r] = [0, 1, 2].map((k) => b.position.slice(b.index[i + k] * 3, b.index[i + k] * 3 + 3)), u = q.map((v, k) => v - p[k]), v = r.map((w, k) => w - p[k]), n = b.normal.slice(b.index[i] * 3, b.index[i] * 3 + 3); assert.ok((u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] > 0, `corner ${i}`) } }
test('before a pit the gap in the railing is closed no higher and no wider than the gap', () => {
  const b = plate({ from: 'here', to: 'gong', at: [0, -10.88], out: [0, 1], wide: 1.9 }, -9); faces(b); const of = (k: number) => b.position.filter((_, i) => i % 3 === k)
  assert.ok(Math.max(...of(0)) <= 1.25 && Math.min(...of(0)) >= -1.25); assert.ok(Math.max(...of(1)) <= -7.93 + 1e-6 && Math.min(...of(1)) === -9); assert.ok(Math.min(...of(2)) >= -11 && Math.max(...of(2)) <= -10.91)
})
test('the opening above a room under the shaft is closed from edge to edge and seen from below', () => { const b = lid(11.1, -1); faces(b); assert.ok(b.normal.every((v, i) => v === (i % 3 === 1 ? -1 : 0))); assert.ok(11.1 * Math.cos(Math.PI / 64) > 10.92); assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /pit !== undefined && sees\?\.length && !sees\.some\(\(id\) => this\.built\(id\)\)/) })
test('the closed opening above is dark whatever its skin is, and follows the exposure of its room', () => {
  const room = { value: 2 }, d = dimmed(room, LID); assert.ok(Math.abs(d.value - 2 * LID) < 1e-9); room.value = 0.5; assert.ok(Math.abs(d.value - 0.5 * LID) < 1e-9)
  assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /uExpo: dimmed\(u\.uExpo as \{ value: number \}, keeps\)/); assert.match(readFileSync('src/metal/engine/glsl.ts', 'utf8'), /give\(vec3 c\)\{return vec4\(squeeze\(min\(max\(c\*uExpo,/)
  const b = closet({ from: 'here', to: 'there', at: [0, 0], out: [0, 1], wide: 2 }, 0), y = b.position.filter((_, i) => i % 3 === 1); assert.ok(Math.max(...y.slice(16)) > Math.min(...y.slice(0, 12)), 'no slit between the floor and the walls')
})
test('two leaves stand before the dark back, seen from the room, with a slit between them', () => {
  const way = { from: 'here', to: 'there', at: [0, 0] as [number, number], out: [0, 1] as [number, number], wide: 2 }, b = leaves(way, 5), back = closet(way, 5), of = (s: { position: number[] }, k: number) => s.position.filter((_, i) => i % 3 === k); faces(b)
  const end = Math.max(...of(back, 2)); assert.ok(Math.max(...of(b, 2)) < end && Math.min(...of(b, 2)) > 0); assert.ok(Math.max(...of(b, 0)) < Math.max(...of(back, 0)) && Math.max(...of(b, 1)) < Math.max(...of(back, 1)))
  const x = of(b, 0); assert.ok(x.every((v) => Math.abs(v) > 0.005) && x.some((v) => v < 0) && x.some((v) => v > 0)); for (let i = 0; i < b.normal.length; i += 3) assert.ok(Math.abs(Math.hypot(...b.normal.slice(i, i + 3)) - 1) < 1e-6)
})
test('the door is as bright in the picture whatever exposure its room tells, and its back is darker', () => {
  const way = { from: 'here', to: 'there', at: [0, 0] as [number, number], out: [0, 1] as [number, number], wide: 2 }, room = (expose: number) => bronze(way, 5, { value: 1.3 * 2 ** expose }, expose).uniforms.uExpo.value as number
  assert.ok(Math.abs(room(1) - room(0)) < 1e-9 && Math.abs(room(-0.5) - room(0)) < 1e-9); assert.ok(BEHIND < 0.5); const lamp = bronze(way, 5, { value: 1 }, 0).uniforms.uLamp.value as { y: number; z: number }; assert.ok(lamp.z < 0 && lamp.y > 7, 'its lamp hangs in the room, before it')
})
test('everything without a bake has one dark look, told in one place', () => {
  const p = readFileSync('src/metal/engine/plain.ts', 'utf8'); assert.equal(p.split('raw(VS, FS').length, 2); assert.doesNotMatch(p, /0x[0-9a-f]{6}|new THREE\.Mesh\w*Material|HUE/i); assert.match(p, /\/max\(uExpo,1e-4\)/)
})
