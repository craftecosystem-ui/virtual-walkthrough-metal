import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { misplaced, namesIn } from '../../scripts/deploy/layout.mjs'

/** A zip of empty files, as short as the format allows. */
function zip(names: string[]) {
  const local: Buffer[] = [], list: Buffer[] = []; let at = 0
  for (const n of names) { const name = Buffer.from(n), a = Buffer.alloc(30), c = Buffer.alloc(46); a.writeUInt32LE(0x04034b50, 0); a.writeUInt16LE(name.length, 26); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(at, 42); local.push(a, name); list.push(c, name); at += 30 + name.length }
  const e = Buffer.alloc(22), l = Buffer.concat(list); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(names.length, 8); e.writeUInt16LE(names.length, 10); e.writeUInt32LE(l.length, 12); e.writeUInt32LE(at, 16); return new Uint8Array(Buffer.concat([...local, l, e]))
}
test('the names of a zip are read from its end alone', () => {
  const names = ['house/', 'house/room.json', 'house/room.glb'], z = zip(names); assert.deepEqual(namesIn(z, 0), names)
  const from = z.length - 22 - names.reduce((n, q) => n + 46 + q.length, 0); assert.deepEqual(namesIn(z.slice(from), from), names); assert.equal(namesIn(z.slice(from + 1), from + 1), undefined); assert.throws(() => namesIn(z.slice(0, 40), 0), /no whole zip/)
})
test('files that lie outside the folder of the room stop the packing, and the line says where they lie', () => {
  assert.equal(misplaced('house', 'house-1.zip', ['house/', 'house/room.json', 'house/light.npy']), null); assert.equal(misplaced('house', 'house-1.zip', ['rooms/house/room.json', 'skins/a/skin.json']), null)
  assert.match(misplaced('house', 'house-1-north.zip', ['room.json', 'room.glb'])!, /^house-1-north\.zip: room\.json has to lie at house\/room\.json, it lies at room\.json$/)
  assert.match(misplaced('house', 'house-1.zip', ['baked/house/room.json'])!, /it lies at baked\/house\/room\.json/); assert.match(misplaced('house', 'house-1.zip', ['house/room.glb'])!, /there is none/)
  assert.match(misplaced('house', 'house-1.zip', ['house/room.json', 'light.npy'])!, /outside every folder.*light\.npy/); assert.equal(misplaced('house', 'house-1-skins.zip', ['skins/a/skin.json']), null); assert.match(misplaced('house', 'house-1-skins.zip', ['skin.json'])!, /skin\.json/)
})
test('the check that runs before every packing asks this', () => { assert.match(readFileSync('scripts/deploy/gather.mjs', 'utf8'), /wrong\.push\(\.\.\.\(await laid\(l, there\)\)\)/); assert.match(readFileSync('../.github/workflows/rooms.yml', 'utf8'), /gather\.mjs check/) })
