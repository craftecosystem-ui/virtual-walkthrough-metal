import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { isClear, isGlass, workGlass } from '../../src/metal/engine/metal'
import { createHash } from 'node:crypto'
import { unpublished } from '../../scripts/deploy/gather.mjs'
import { bareWorks } from '../engine/bare'
import { notChecked, ownFile } from '../engine/own'

test('the glass of a work is known by its material and seen through', () => {
  assert.ok(isGlass({ name: 'glass', transparent: true })); assert.ok(!isGlass({ name: 'work', transparent: false })); assert.ok(!isGlass({ name: 'glass', transparent: false }))
  const at = { value: 1 }, m = workGlass({ uFrame: at }); assert.equal(m.transparent, true); assert.equal(m.depthWrite, false); assert.equal(m.blendDst, THREE.OneMinusSrcColorFactor); assert.equal(m.uniforms.uFrame, at); assert.equal(m.uniforms.uOpen.value.x, -1)
  assert.match(fs.readFileSync('src/metal/engine/works.ts', 'utf8'), /if \(isGlass\(std\) && isClear\(std\)\) \{ m\.material = workGlass\(q\.uniforms\);/)
})
test('coloured glass keeps its colour, its picture and how much it lets through; clear glass stays as it was', () => {
  const white = new THREE.Color(1, 1, 1), blue = new THREE.Color(0.05, 0.19, 0.31), map = new THREE.Texture(); assert.ok(isClear({ map: null, color: white })); assert.ok(!isClear({ map: null, color: blue })); assert.ok(!isClear({ map, color: white })); assert.ok(!isClear({ map: null, color: new THREE.Color(0, 0, 0) }))
  const m = workGlass({}, { map, nrm: null, mr: null, up: false, tone: new THREE.Vector4(blue.r, blue.g, blue.b, 0.3) }); assert.equal(m.uniforms.uMap.value, map); assert.deepEqual(m.uniforms.uTone.value.toArray(), [0.05, 0.19, 0.31, 0.3]); assert.equal(m.blendDst, THREE.OneMinusSrcAlphaFactor); assert.equal(m.depthWrite, false)
})
const parts = (f: string): { name?: string; alphaMode?: string }[] => { const h = fs.openSync(f, 'r'), a = Buffer.alloc(20); fs.readSync(h, a, 0, 20, 0); const b = Buffer.alloc(a.readUInt32LE(12)); fs.readSync(h, b, 0, b.length, 20); fs.closeSync(h); return JSON.parse(b.toString('utf8')).materials ?? [] }
test('every part of a work that lets light through is called glass', { skip: !fs.existsSync('public/pieces') }, () => {
  const bare = new Set([...bareWorks(), ...unpublished().map((w) => w.id)]); let glass = 0; for (const p of JSON.parse(fs.readFileSync('src/metal/world/collection.json', 'utf8'))) if (!bare.has(p.id)) for (const s of ['', '.full']) for (const m of parts(`public${p.model}${s}.glb`)) { const through = !!m.alphaMode && m.alphaMode !== 'OPAQUE'; assert.equal(through, m.name === 'glass', `${p.id}${s} ${m.name}`); if (through) glass++ }
  assert.ok(glass >= 2)
})
test('the same for the works shown by permission, on the very files that go to the store', { skip: notChecked }, () => {
  let glass = 0, n = 0
  for (const w of unpublished()) for (const [f, { sha256, bytes }] of Object.entries(w.files)) {
    const at = ownFile(w.id, f); assert.ok(at, `${f} is not in the folder`); const b = fs.readFileSync(at); assert.equal(b.length, bytes, f); assert.equal(createHash('sha256').update(b).digest('hex'), sha256, f); n++
    for (const m of parts(at)) { const through = !!m.alphaMode && m.alphaMode !== 'OPAQUE'; assert.equal(through, m.name === 'glass', `${f} ${m.name}`); if (through) glass++ }
  }
  assert.equal(n, unpublished().length * 3); assert.ok(glass >= 2); console.log(`checked: ${n} files of ${unpublished().length} works shown by permission, ${glass} parts of glass`)
})
