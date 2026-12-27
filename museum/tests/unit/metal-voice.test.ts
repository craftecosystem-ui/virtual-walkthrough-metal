import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { depthFirst, DEEP, isSolid } from '../../src/metal/engine/deep'
import { onMoment } from '../../src/metal/engine/events'
import { leanAt, LIFE, MANY, SWING } from '../../src/metal/engine/waves'
import { ringDue, strikeVoice, Waves } from '../../src/metal/engine/voice'
import { en } from '../../src/metal/i18n/en'
import { HEARD, ofMoment } from '../../src/metal/sound/captions'
import { SOUND_CREDITS } from '../../src/metal/sound/credits'
import { answersAfter, arrives, besideSounders, otherOf, SHEAVES, sounderOn, SOUNDERS, WAVE } from '../../src/metal/world/voice'
import { FLOORS } from '../../src/metal/world/plan'

type V = [number, number, number]
const to = (o: V, p: readonly number[]): V => [p[0] - o[0], p[1] - o[1], p[2] - o[2]], eye = (x: number, z: number): V => [x, FLOORS.voice + 1.62, z]
test('whoever points at a gong or a great horn from the floor means it, and nobody else does', () => {
  SOUNDERS.forEach((s, i) => { const o = eye(s.at[0] + s.face[0] * 5, s.at[2] + s.face[2] * 5); assert.equal(sounderOn(o, to(o, s.at))?.i, i); assert.equal(sounderOn(o, to(o, [s.at[0], s.at[1] + s.r + 0.4, s.at[2]])), null, 'over its rim'); const back: V = [s.at[0] - s.face[0] * 3, s.at[1], s.at[2] - s.face[2] * 3]; assert.equal(sounderOn(back, to(back, s.at)), null, 'from behind the wall') })
  const w = eye(-16, -10); assert.equal(sounderOn(w, to(w, SOUNDERS[0].at)), null, 'not through the shaft'); const low: V = [18, 5, -10]; assert.equal(sounderOn(low, to(low, SOUNDERS[0].at)), null, 'not from another floor')
})
test('the card shows the two of the half one stands in, the nearer first, and none far from both or on another floor', () => {
  for (const [i, s] of SOUNDERS.entries()) assert.deepEqual(besideSounders({ x: s.at[0] + s.face[0] * 3, y: FLOORS.voice, z: s.at[2] + s.face[2] * 3 }), [i, otherOf(i)])
  assert.equal(besideSounders({ x: 18, y: FLOORS.body, z: -12 }), null); assert.equal(besideSounders({ x: 6, y: FLOORS.voice, z: -20 }), null)
})
test('the wave runs seven metres a second, a leaf never swings back through its rail, and every leaf hangs still at the end', () => {
  assert.equal(leanAt(1.9, 14), 0); assert.ok(leanAt(2.6, 14) > 15); let most = 0
  for (const far of [0, 3, 14, 30, 46.5]) for (let t = 0; t < 20; t += 0.01) { const a = leanAt(t, far); assert.ok(a >= 0 && a <= SWING.most); most = Math.max(most, a) }
  assert.ok(most > 20); for (const [i] of SOUNDERS.entries()) for (const way of [WAVE.from, WAVE.to]) assert.equal(leanAt(LIFE, arrives(i, way) * WAVE.speed), 0, 'nothing jumps when the wave is taken off')
})
test('the horns answer as the wave passes, and the fellow last of all', () => { for (const i of SOUNDERS.keys()) for (const h of SHEAVES) assert.ok(arrives(i, h.way) + 0.25 < answersAfter(i) + 0.3 && answersAfter(i) < 8) })

const leaf = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)); g.setAttribute('uv2', new THREE.Float32BufferAttribute(new Float32Array(6), 2)); g.setAttribute('uv3', new THREE.Float32BufferAttribute(new Float32Array(6), 2)); return new THREE.Mesh(g, new THREE.RawShaderMaterial({ vertexShader: 'a', fragmentShader: 'b', uniforms: { uLight: { value: null } }, defines: { COLOUR: '' } })) }
test('at rest a leaf wears the skin it had; while a wave runs its twin, and then its own again', () => {
  const root = new THREE.Group(), m = leaf(), rest = m.material, plain = leaf(); plain.geometry.deleteAttribute('uv2'); root.add(m, plain); const w = new Waves(); w.add(m, 'v-leaf'); w.add(plain, 'v-horn'); w.add(leaf(), 'v-wall'); depthFirst(root)
  const deep = m.children.find((c) => c.name === DEEP)!, mask = deep.layers.mask; w.step(100); const round = m.geometry.boundingSphere!; assert.equal(m.material, rest); assert.equal(w.running, false); assert.equal(w.early.visible, false); assert.equal(w.early.children.length, 1)
  assert.ok(strikeVoice(0, false, 100)); w.step(100.5); const moved = m.material as THREE.RawShaderMaterial; assert.ok('WAVES' in moved.defines && 'COLOUR' in moved.defines); assert.equal(moved.uniforms.uLight, (rest as THREE.RawShaderMaterial).uniforms.uLight, 'the same light'); assert.ok(m.geometry.boundingSphere!.radius > round.radius + 0.7, 'a leaf that swings into the picture is drawn'); assert.equal(deep.layers.mask, 0); assert.equal(isSolid(m), false)
  const q = w.u.uWave.value[0]; assert.deepEqual([+q.x.toFixed(3), q.y, q.z, q.w], [0.5, SOUNDERS[0].way, 1, 1]); assert.notEqual(plain.material, moved)
  w.step(100 + LIFE + 0.1); assert.equal(m.material, rest); assert.equal(deep.layers.mask, mask); assert.equal(m.geometry.boundingSphere, round); assert.equal(w.u.uWave.value[0].x, -1)
})
test('the copy of a cut-out skin shares its layers with the skin: hiding it does not hide the leaf', () => {
  const m = leaf(), copy = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial()); copy.name = DEEP; copy.layers = m.layers; m.add(copy); const w = new Waves(); w.add(m, 'v-leaf'); strikeVoice(3, false, 250); w.step(250.5); assert.equal(m.layers.mask, 1); assert.equal(copy.layers.mask, 0); w.step(270); assert.equal(copy.layers, m.layers); assert.equal(m.layers.mask, 1)
})
test('a blow on a gong is told once, not twice for one touch, and the ring of light comes to its fellow when that answers', () => {
  const told: number[] = [], off = onMoment((m) => { if (m.k === 'sounder') told.push(m.i) }); assert.ok(strikeVoice(2, false, 300)); assert.ok(!strikeVoice(2, false, 300.1)); assert.ok(!strikeVoice(9, false, 300)); off(); assert.deepEqual(told, [2])
  while (ringDue(300.2) !== null); assert.equal(ringDue(301), null); assert.equal(ringDue(300 + answersAfter(2) + 0.05), 3)
  for (let k = 0; k < MANY + 3; k++) strikeVoice(k % 4, false, 400 + k); const w = new Waves(); w.step(406); assert.equal(w.u.uWave.value.filter((v) => v.x >= 0).length, MANY)
})
test('whoever wants less motion sees a gleam and nothing that moves', () => {
  strikeVoice(1, true, 600); const w = new Waves(); w.step(600.5); assert.equal(w.u.uWave.value[0].w, 0); assert.equal(ringDue(600.1), null)
})
test('gong and horns are recordings that lie ready, and the credits name who recorded them', () => {
  const shelf = JSON.parse(readFileSync(new URL('../../public/sound/index.json', import.meta.url), 'utf8')) as Record<string, { long: number }>, own = readFileSync(new URL('../../src/metal/sound/index.ts', import.meta.url), 'utf8')
  for (const n of ['gong', 'horn-great', 'horn-soft']) { assert.ok(shelf[n].long > 2, n); assert.match(own, new RegExp(`NEXT: Name\\[\\] = [^\\n]*'${n}'`), `${n} is fetched before anybody asks`) }
  assert.ok(SOUND_CREDITS.some((c) => c.by === 'RTB45' && c.url.includes('192680')))
})
test('what is struck and blown is told in words, and the card stands in the page', () => {
  assert.equal(ofMoment({ k: 'sounder', i: 1 }), 'struck'); assert.equal(ofMoment({ k: 'sounder', i: 2 }), 'blown'); for (const h of HEARD) assert.ok(`heard.${h}` in en, h)
  for (const w of ['gong', 'horn']) for (const n of ['near', 'far']) assert.ok(`voice.${w}.${n}` in en); assert.match(readFileSync(new URL('../../src/metal/ui/StoneApp.tsx', import.meta.url), 'utf8'), /<VoiceCard \/>/)
})
