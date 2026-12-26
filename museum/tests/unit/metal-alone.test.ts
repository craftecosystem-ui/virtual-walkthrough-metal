import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { stepOf } from '../../src/metal/engine/step'

const src = (f: string) => fs.readFileSync(f, 'utf8'), dims = JSON.parse(src('src/metal/content/dims.json')) as Record<string, { fine: number[]; alone?: boolean }>
test('a work without a file for far away starts with its near file and never loads it twice', () => {
  const w = src('src/metal/engine/works.ts'); assert.match(w, /l === 'near' \|\| \(l === 'far' && q\.alone\) \? '' : '\.' \+ l/); assert.equal(stepOf([1, 0.2, 0.05], 0.5, true, true), 'far'); assert.equal(stepOf([1, 0.2, 0.05], 0.5, true), 'near'); assert.match(w, /q\.near \|\| q\.alone \|\| l === 'near' \? l : 'near'/)
  assert.ok(Object.values(dims).some((d) => d.alone)); for (const [id, d] of Object.entries(dims)) if (d.alone) assert.equal(d.fine[0], d.fine[1], id)
})
test('every file the engine will ask for is there', { skip: !fs.existsSync('public/pieces') }, () => {
  for (const [id, d] of Object.entries(dims)) for (const s of d.alone ? ['', '.full'] : ['', '.far', '.full']) assert.ok(fs.existsSync(`public/pieces/${id}${s}.glb`), id + s)
})
