import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { after } from 'node:test'
import { list, unpublished, wrongOwn } from '../../scripts/deploy/gather.mjs'
import { faults, ownFaults, release } from '../../scripts/deploy/pieces.mjs'

const hold = fs.mkdtempSync(path.join(os.tmpdir(), 'own-')), sha = (b: Buffer) => createHash('sha256').update(b).digest('hex'); after(() => fs.rmSync(hold, { recursive: true, force: true }))
const glb = (word: string) => { const b = Buffer.alloc(24); b.write('glTF'); b.writeUInt32LE(2, 4); b.writeUInt32LE(24, 8); b.write(word, 12); return b }
const own = path.join(hold, 'own'), public_ = path.join(hold, 'delivery'); fs.mkdirSync(own); fs.mkdirSync(path.join(public_, 'pieces'), { recursive: true })
fs.writeFileSync(path.join(own, 'b.glb'), glb('mine')); fs.writeFileSync(path.join(public_, 'pieces/a.glb'), glb('all'))
const works = { files: { 'a.glb': sha(glb('all')), 'b.glb': sha(glb('mine')) }, unpublished: { 'b.glb': 24 } }, r = release({ rooms: {}, skins: {} }, works)

test('a work shown by permission counts in the release, and must not lie where others can fetch it', () => {
  assert.deepEqual(r.works, ['a.glb', 'b.glb']); assert.deepEqual(faults(public_, r, works), [])
  fs.copyFileSync(path.join(own, 'b.glb'), path.join(public_, 'pieces/b.glb')); try { assert.match(faults(public_, r, works).join(), /b\.glb may not lie here/) } finally { fs.rmSync(path.join(public_, 'pieces/b.glb')) }
})
test('from this machine only the very file that was proven is sent', () => {
  assert.deepEqual(ownFaults(own, works), []); fs.writeFileSync(path.join(own, 'b.glb'), glb('else')); assert.match(ownFaults(own, works).join(), /another file/); fs.rmSync(path.join(own, 'b.glb')); assert.match(ownFaults(own, works).join(), /not there/)
  assert.equal(ownFaults(own, { files: works.files }).length, 1)
})
test('the list knows names, sums and sizes; no archive that is entered is called after such a work', () => {
  assert.deepEqual(wrongOwn(unpublished()), []); assert.ok(wrongOwn([{ id: 'x', files: { 'x.glb': { sha256: 'no', bytes: 1 } } }]).length >= 3)
  for (const w of unpublished()) assert.ok(!list().works.some((a) => a.zip.includes(w.id)), w.id)
})
