import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { gleaming, gleamOf } from '../../src/metal/engine/gleam'
import { ownOf, shineOf, WORK_FS, workMaterial } from '../../src/metal/engine/metal'

const pic = (source = new THREE.Source(null)) => { const t = new THREE.Texture(); t.source = source; return t }
const work = (o: { hue?: THREE.Texture; force?: THREE.Texture; colour?: number; k?: number } = {}) => {
  const m = new THREE.MeshPhysicalMaterial({ specularIntensity: o.k ?? 1, specularColorMap: o.hue ?? null, specularIntensityMap: o.force ?? null }); m.specularColor.setScalar(o.colour ?? 1)
  return (finish: THREE.Vector4 | null = null) => workMaterial({}, { map: null, nrm: null, mr: null, up: true, shine: shineOf(m), own: ownOf(m), gleam: gleamOf(m) }, finish)
}

test('a work without these pictures has the program it had, to the letter', () => {
  const m = work({ colour: 4, k: 0.5 })(); assert.equal(m.fragmentShader, WORK_FS); assert.deepEqual(m.defines, {}); assert.ok(!('uHue' in m.uniforms || 'uForce' in m.uniforms || 'uWhite' in m.uniforms))
  assert.equal(gleamOf(new THREE.MeshStandardMaterial()), null)
})
test('a work asks only for the pictures it has', () => {
  const a = pic(), b = pic(), told = (o: Parameters<typeof work>[0]) => { const m = work(o)(); return [Object.keys(m.defines).sort().join(), 'uHue' in m.uniforms, 'uForce' in m.uniforms] }
  assert.deepEqual(told({ hue: a }), ['GLEAM,HUE', true, false]); assert.deepEqual(told({ force: a }), ['FORCE,GLEAM', false, true]); assert.deepEqual(told({ hue: a, force: b }), ['FORCE,GLEAM,HUE', true, true])
})
test('one picture that holds both is read once', () => {
  const s = new THREE.Source(null), a = pic(s); for (const force of [a, pic(s)]) { const m = work({ hue: a, force })(); assert.deepEqual(Object.keys(m.defines).sort(), ['GLEAM', 'HUE', 'ONE']); assert.ok(!('uForce' in m.uniforms)) }
})
test('a colour above 1 comes to the shader whole and is held at 1 only after the picture', () => {
  assert.ok(Math.abs(work({ hue: pic(), colour: 40 })().uniforms.uWhite.value.x - 1.6) < 1e-6); assert.ok(gleaming(WORK_FS).includes('vec3 white=min(uWhite*hue.rgb,vec3(1.))*force;'))
})
test('it goes together with the curators\' finish, and a changed program is told', () => {
  const m = work({ hue: pic() })(new THREE.Vector4(1, 1, 1, 1)); assert.ok(m.fragmentShader.includes('base*=uFinish.rgb;') && m.fragmentShader.includes('uniform sampler2D uHue;'))
  assert.throws(() => gleaming(WORK_FS.replace('vec3 f0=mix(', 'vec3 f1=mix(')), /has changed/)
})
test('no work reads more than 16 pictures', () => assert.ok((gleaming(WORK_FS).match(/uniform sampler\w+ \w+;/g) ?? []).length <= 16))
test('the pictures are readied and given back like the others of a work', () => {
  const t = fs.readFileSync('src/metal/engine/works.ts', 'utf8'); assert.ok(t.includes("'uMR', 'uHue', 'uForce'")); assert.ok(t.includes('std.roughnessMap, gleam?.hue, gleam?.force]'))
})
