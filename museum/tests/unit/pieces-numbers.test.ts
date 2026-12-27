import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { Document, NodeIO } from '@gltf-transform/core'
import { MOST, numbers, numbersUnder, odd } from '../../scripts/pieces/numbers.mjs'

const shape = (uv: number[], at = [0, 0, 0, 1, 0, 0, 0, 1, 0]) => { const d = new Document(), b = d.createBuffer(), a = (type: 'VEC2' | 'VEC3', l: number[]) => d.createAccessor().setType(type).setArray(new Float32Array(l)).setBuffer(b), m = d.createMesh('crown').addPrimitive(d.createPrimitive().setAttribute('POSITION', a('VEC3', at)).setAttribute('TEXCOORD_0', a('VEC2', uv))); d.createScene().addChild(d.createNode('n').setMesh(m)); return d }
test('a number that is not finite or beyond the limit is found, by its corner', () => {
  assert.equal(odd([0, -MOST, MOST, 1], 2), null); assert.deepEqual(odd([0, 0, 1.4e38, NaN, 0, 0], 2), { corners: 1, first: 1.4e38 }); for (const x of [NaN, Infinity, -Infinity, 10001, -1.4e38]) assert.equal(odd([0, x], 2)?.corners, 1, String(x))
})
test('a shape with one broken place in its picture is refused, a sound one is not', () => {
  assert.deepEqual(numbers(shape([0, 0, 1, 0, 0, 1])), []); const w = numbers(shape([0, 0, 1.4e38, 0, 0, 1])); assert.equal(w.length, 1); assert.match(w[0], /crown TEXCOORD_0: 1 of 3 corners/); assert.match(numbers(shape([0, 0, 1, 0, 0, 1], [0, 0, 0, NaN, 0, 0, 0, 1, 0]))[0], /POSITION/)
})
test('in a folder the file is told', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'numbers-')); try { const io = new NodeIO(); await io.write(path.join(dir, 'good.glb'), shape([0, 0, 1, 0, 0, 1])); await io.write(path.join(dir, 'bad.full.glb'), shape([0, 0, 1, 2e4, 0, 1])); const w = await numbersUnder(dir); assert.equal(w.length, 1); assert.match(w[0], /^bad\.full\.glb: crown TEXCOORD_0/); const sum = createHash('sha256').update(fs.readFileSync(path.join(dir, 'bad.full.glb'))).digest('hex'); assert.deepEqual(await numbersUnder(dir, { 'bad.full.glb': sum }), [], 'one that is named with its sum may pass'); assert.equal((await numbersUnder(dir, { 'bad.full.glb': 'x' })).length, 1) } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})
