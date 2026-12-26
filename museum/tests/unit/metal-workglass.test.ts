import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { isGlass, workGlass } from '../../src/metal/engine/metal'

test('the glass of a work is known by its material and seen through', () => {
  assert.ok(isGlass({ name: 'glass', transparent: true })); assert.ok(!isGlass({ name: 'work', transparent: false })); assert.ok(!isGlass({ name: 'glass', transparent: false }))
  const at = { value: 1 }, m = workGlass({ uFrame: at }); assert.equal(m.transparent, true); assert.equal(m.depthWrite, false); assert.equal(m.blendDst, THREE.OneMinusSrcColorFactor); assert.equal(m.uniforms.uFrame, at); assert.equal(m.uniforms.uOpen.value.x, -1)
  assert.match(fs.readFileSync('src/metal/engine/works.ts', 'utf8'), /if \(isGlass\(std\)\) \{ m\.material = workGlass\(q\.uniforms\)/)
})
const parts = (f: string): { name?: string; alphaMode?: string }[] => { const h = fs.openSync(f, 'r'), a = Buffer.alloc(20); fs.readSync(h, a, 0, 20, 0); const b = Buffer.alloc(a.readUInt32LE(12)); fs.readSync(h, b, 0, b.length, 20); fs.closeSync(h); return JSON.parse(b.toString('utf8')).materials ?? [] }
test('every part of a work that lets light through is called glass', { skip: !fs.existsSync('public/pieces') }, () => {
  let glass = 0; for (const p of JSON.parse(fs.readFileSync('src/metal/world/collection.json', 'utf8'))) for (const s of ['', '.full']) for (const m of parts(`public${p.model}${s}.glb`)) { const through = !!m.alphaMode && m.alphaMode !== 'OPAQUE'; assert.equal(through, m.name === 'glass', `${p.id}${s} ${m.name}`); if (through) glass++ }
  assert.ok(glass >= 2)
})
