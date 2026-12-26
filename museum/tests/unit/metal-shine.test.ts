import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { WORK_FS, shineOf, workMaterial } from '../../src/metal/engine/metal'

const skin = { map: null, nrm: null, mr: null, up: true }

test('a work whose file states no shine draws exactly as before', () => {
  assert.deepEqual(shineOf(new THREE.MeshStandardMaterial()).toArray(), [0.04, 0.04, 0.04, 1])
  assert.deepEqual(workMaterial({}, skin).uniforms.uShine.value.toArray(), [0.04, 0.04, 0.04, 1])
  const plain = WORK_FS.replace('uniform vec4 uShine;', '').replace('uniform float uDull;', '').replace('*uDull', '').replace('(uDull<1.?vC.r:vC.g)', 'vC.g').replace('(uDull<1.?vC.r:vC.b)', 'vC.b').replace('mix(uShine.rgb,base,metal)', 'mix(vec3(.04),base,metal)').replace('float f9=1.-(1.-uShine.w)*(1.-metal);', '').replace('float f9,', '').replace('(f9-f0)', '(1.-f0)').replace('f9*ab.y', 'ab.y').replaceAll(',f9,', ',')
  assert.equal(workMaterial({}, skin).uniforms.uDull.value, 1); assert.ok(!/f9|uShine|uDull/.test(plain)); assert.match(plain, /vec3 f=f0\+\(1\.-f0\)\*pow\(1\.-vh,5\.\)/); assert.match(plain, /vec3 c=\(f0\*ab\.x\+ab\.y\)\*more\*mix/)
})

test('a shine that the file states goes into the light of what is not metal', () => {
  const m = new THREE.MeshPhysicalMaterial({ specularIntensity: 0.679 }); m.specularColor.setRGB(1, 0.9735, 0.95)
  const s = shineOf(m).toArray(); for (const [i, v] of [0.02716, 0.02644, 0.0258, 0.679].entries()) assert.ok(Math.abs(s[i] - v) < 1e-5, `${i}: ${s[i]}`)
  assert.equal(workMaterial({}, { ...skin, shine: shineOf(m) }).uniforms.uShine.value.w, 0.679)
})
