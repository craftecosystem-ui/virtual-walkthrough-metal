import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import made from '../../src/metal/content/afar.json'
import { Afar, FADES, HOLD, paceAt, WAITS } from '../../src/metal/engine/afar'
import { Film } from '../../src/metal/engine/film'
import { FILM_STOPS, filmAt } from '../../src/metal/content/film'
import { swingOf, type Ring } from '../../src/metal/engine/rings'

const HOURS = ['day', 'gold', 'night'] as const
test('the colours of the light Bell were made from the shapes the museum has now, for every hour, and are small', () => {
  const o = (JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, { far: string; rings: { lists: { files: string[] } } }> }).rooms.outside
  assert.deepEqual(made.shapes, [o.far, o.rings.lists.files.at(-1)], 'the open air has other shapes: make the colours anew (scripts/look/afar.mjs)')
  for (const h of HOURS) { const url = (made.colours as Record<string, string>)[h]; assert.match(url ?? '', /^\/world\/bell-(?:day|gold|night)\.[0-9a-f]{8}\.bin$/, h); const b = readFileSync(`public${url}`); assert.equal(b.length, made.points * 4, h); assert.ok(b.length < 400000); const seen = (made as unknown as { pictures: Record<string, string> }).pictures[h]; assert.match(seen ?? '', /^\/world\/bell-(?:day|gold|night)\.[0-9a-f]{8}\.jpg$/, h); assert.ok(readFileSync(`public${seen}`).length < 400000)
    /* golden, never black: hardly a point that is as dark as the plain one was */ let dark = 0, warm = 0; for (let i = 0; i < b.length; i += 4) { if (Math.max(b[i], b[i + 1], b[i + 2]) < 12) dark++; if (b[i] >= b[i + 2]) warm++ } assert.ok(dark < made.points * 0.1, `${h}: ${dark} black points`); if (h === 'gold') assert.ok(warm > made.points * 0.6, `${warm} warm points of ${made.points}`) }
})
const film = (arrived: { now: string | null }) => { const e = { camera: new THREE.PerspectiveCamera(), house: { doors: { lets: () => true } }, visitor: { jump: () => {} }, get arrived() { return arrived.now } }, f = new Film(e as never); f.play(0, 24); return { f, run: (s: number) => { for (let i = 0; i < s * 30 && f.playing; i++) f.update(1 / 30) } } }
test('with the light form alone the film stays far away and does not stand still at once; with the true Bell it goes on softly', () => {
  const a = { now: 'afar' as string | null }, { f, run } = film(a); run(6); assert.ok(Math.abs(f.t - 6) < 0.2, `the first seconds are as ever: ${f.t}`); run(24); assert.ok(f.t > 11 && f.t < HOLD, `${f.t}`); const p = filmAt(FILM_STOPS, f.t).p; assert.ok(Math.hypot(p[0], p[1] - 34, p[2]) > 200)
  const was = f.t; a.now = 'whole'; run(0.1); assert.ok(f.t - was < 0.03, 'no jerk'); run(3); assert.ok(f.t - was > 1.8); run(20); assert.ok(!f.playing)
  const b = film({ now: 'whole' }); b.run(12); assert.ok(Math.abs(b.f.t - 12) < 0.05, 'with the true Bell nothing is changed'); const c = film({ now: 'afar' }); c.run(WAITS - 1); assert.ok(c.f.playing); c.run(2); assert.ok(!c.f.playing, 'nobody waits for ever'); assert.equal(paceAt(20, false), 0); assert.equal(paceAt(20, true), 1)
})
test('it gives way to the true Bell softly, at once where nobody looks from the air, and leaves the small bells their colours until the film is over', async () => {
  const make = () => { const s = new THREE.Scene(), a = new Afar(s, { shapes: ['a', 'b'], points: 6, colours: {} }), g = () => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); return q }, plain = new THREE.MeshBasicMaterial(), bell = new THREE.Mesh(g(), plain); (a as unknown as { add(l: THREE.Mesh[], t: null): void }).add([new THREE.Mesh(g(), plain)], null); a.bells = [{ mesh: bell, plain }]; return { s, a, bell, plain } }
  const { s, a, bell, plain } = make(); assert.equal(a.show(false, true, 0.1), false, 'without its colours it is not there'); assert.throws(() => a.dress(new Uint8Array(3))); a.dress(new Uint8Array(24).fill(120)); assert.ok(a.here); assert.equal(a.show(false, true, 0.1), true); assert.ok(a.root.visible); assert.notEqual(bell.material, plain)
  let n = 0; while (a.show(true, true, 0.05)) n++; assert.ok(Math.abs(n * 0.05 - FADES) < 0.11, `${n}`); assert.equal(s.children.length, 0); assert.notEqual(bell.material, plain); a.show(true, false, 0.05); assert.equal(bell.material, plain)
  /* the true rings come later than the Bell: their light form stays until they are here, the Bell's does not */ const r = make(); (r.a as unknown as { add(l: THREE.Mesh[], t: object): void }).add([new THREE.Mesh(r.bell.geometry.clone(), r.plain)], { ring: { at: [0, 0, 0], axis: [0, 1, 0], start: 0 }, swing: { step: () => 0 } }); r.a.dress(new Uint8Array(36)); for (let i = 0; i < 60; i++) assert.ok(r.a.show(true, true, 0.05, false)); assert.deepEqual(r.a.parts.map((p) => p.mesh.visible), [false, true]); let k = 0; while (r.a.show(true, true, 0.05, true)) k++; assert.ok(Math.abs(k * 0.05 - FADES) < 0.11, `${k}`); assert.equal(r.s.children.length, 0)
  /* on a phone the film may be over before the true rings are here: the light ones stay over the visitor, alone, and change over on foot */ const f = make(); (f.a as unknown as { add(l: THREE.Mesh[], t: object): void }).add([new THREE.Mesh(f.bell.geometry.clone(), f.plain)], { ring: { at: [0, 0, 0], axis: [0, 1, 0], start: 0 }, swing: { step: () => 0 } }); f.a.dress(new Uint8Array(36)); f.a.show(false, true, 0.05, false); f.a.show(true, true, 0.05, false)
  for (let i = 0; i < 60; i++) assert.equal(f.a.show(true, false, 0.05, false), false, 'the plain rooms are not kept away on foot'); assert.ok(f.a.root.visible); assert.deepEqual(f.a.parts.map((p) => p.mesh.visible), [false, true]); assert.equal(f.bell.material, f.plain); f.a.show(true, false, 0.05, true); assert.ok(f.a.root.visible, 'softly here too'); for (let i = 0; i < 25; i++) f.a.show(true, false, 0.05, true); assert.equal(f.s.children.length, 0)
  const b = make(); b.a.dress(new Uint8Array(24)); assert.equal(b.a.show(false, false, 0.1), false); assert.ok(!b.a.root.visible, 'never on foot'); assert.equal(b.a.show(true, false, 0.1), false); assert.equal(b.s.children.length, 0)
})
test('the light ring and the true one stand at the same angle, also when the true one comes later and nothing is to move', () => {
  const ring: Ring = { at: [0, 38, 0], axis: [1, 0, 0], degrees: 0.2, swing: [-76, 17], start: -76 }, T = Date.UTC(2026, 11, 29) / 1000, light = swingOf(ring).step(T, 0.03, true); assert.equal(swingOf(ring).step(T + 90, 0.03, true), light); assert.equal(swingOf(ring), swingOf(ring)); assert.notEqual(swingOf({ ...ring }), swingOf(ring))
})
