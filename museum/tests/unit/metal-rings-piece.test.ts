import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Document } from '@gltf-transform/core'
import { points, tiles, without } from '../../scripts/rooms/rings.mjs'

const made = () => {
  const doc = new Document(), b = doc.createBuffer(), put = (name: string, uv: number[]) => doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(doc.createPrimitive().setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(9)).setBuffer(b)).setAttribute('TEXCOORD_1', doc.createAccessor().setType('VEC2').setArray(new Float32Array(uv)).setBuffer(b))))
  put('ring-a', [0.25, 0.25, 0.25, 0.25, 0.25, 0.25]); put('steel@ring-b', [0.75, 0.75, 0.75, 0.75, 0.75, 0.75]); put('deck', [0, 0, 1, 0, 1, 1]); return doc
}, turns = { 'ring-a': {}, 'ring-b': {} }, left = (doc: Document) => doc.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => n.getName())

test('the rings and the open air share nothing and lose nothing', () => {
  assert.deepEqual(left(without(made(), turns, true)), ['ring-a', 'steel@ring-b']); assert.deepEqual(left(without(made(), turns, false)), ['deck']); assert.throws(() => without(made(), { other: {} }, true), /no ring/)
})
test('each ring has the same light in the small picture as in the whole one, in every file', () => {
  const p = points(16, 8), a = without(made(), turns, true), b = without(made(), turns, true); p.move(a); p.move(b); assert.equal(p.count, 2)
  const w = 64, rgb = Float32Array.from({ length: w * w * 3 }, (_, i) => Math.floor(i / 3 / w) * 100 + (Math.floor(i / 3) % w) + (i % 3) * 0.1), t = tiles(p, { rgb, w, h: w }), at = (doc: Document, n: number) => { const e: number[] = []; doc.getRoot().listNodes().filter((q) => q.getMesh())[n].getMesh()!.listPrimitives()[0].getAttribute('TEXCOORD_1')!.getElement(2, e); const x = Math.floor(e[0] * t.w), y = Math.floor(e[1] * t.h); return t.data[(y * t.w + x) * 3] }
  for (const doc of [a, b]) { assert.ok(Math.abs(at(doc, 0) - 1565.5) < 1e-2, `${at(doc, 0)}`); assert.ok(Math.abs(at(doc, 1) - 4797.5) < 1e-2, `${at(doc, 1)}`) }
})
test('a ring that is no longer lit evenly is not cut out in silence', () => {
  const doc = new Document(), b = doc.createBuffer(); doc.createNode('ring-a').setMesh(doc.createMesh().addPrimitive(doc.createPrimitive().setAttribute('TEXCOORD_1', doc.createAccessor().setType('VEC2').setArray(Float32Array.from({ length: 200 }, (_, i) => i / 200)).setBuffer(b)))); assert.throws(() => points(16, 8).move(doc), /evenly/)
})
