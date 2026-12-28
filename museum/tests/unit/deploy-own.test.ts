import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { after } from 'node:test'
import { list, unpublished, wrongOwn } from '../../scripts/deploy/gather.mjs'
import { faults, ownFaults, release, unseen } from '../../scripts/deploy/pieces.mjs'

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
test('a release is closed only when the store holds what came from the laptop, with exactly its sum', async () => {
  const real = globalThis.fetch, asked: string[] = []; let there: Record<string, Buffer> = { 'a.glb': glb('all'), 'b.glb': glb('mine') }
  globalThis.fetch = (async (u: string, how?: RequestInit) => { const n = String(u).split('/').pop()!, b = there[n]; asked.push(`${how?.method ?? 'GET'} ${n}`); return b ? new Response(how?.method === 'HEAD' ? null : new Uint8Array(b), { headers: { 'content-length': String(b.length) } }) : new Response(null, { status: 404 }) }) as typeof fetch
  try {
    assert.deepEqual(await unseen(public_, 'https://store', r, works), []); assert.deepEqual(asked.sort(), ['GET b.glb', 'HEAD a.glb'])
    there = { ...there, 'b.glb': glb('else') }; assert.match((await unseen(public_, 'https://store', r, works)).join(), /b\.glb: another file/) // of the same size
    delete there['b.glb']; assert.match((await unseen(public_, 'https://store', r, works)).join(), /b\.glb: 404; it comes from the laptop/)
  } finally { globalThis.fetch = real }
})
