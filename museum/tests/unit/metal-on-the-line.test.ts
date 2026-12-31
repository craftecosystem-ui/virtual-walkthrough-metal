/** The number on a cover goes on with every byte: what is here of a file on its way is known, on the page (engine/again.ts) and from the helpers that make the skins (public/helpers/skin.js, engine/helpers.ts). */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import { bytes, partOf } from '../../src/metal/engine/again'
import { Homes } from '../../src/metal/engine/direct'

const soon = () => new Promise((f) => setTimeout(f, 5)), NAME = '/rooms/copper/light.0123abcd.part'
/** A body that comes piece by piece, as told. */
const slowly = (head: Record<string, string>) => { let c!: ReadableStreamDefaultController<Uint8Array>; const r = new Response(new ReadableStream<Uint8Array>({ start: (x) => { c = x } }), { headers: head }); return { r, give: (b: Uint8Array) => c.enqueue(b), end: () => c.close(), breaks: () => c.error(new Error('gone')) } }
const none = new Homes({ files: '', works: '' } as never)

test('of a file on its way one knows how much is here, and nothing is left behind when it is here or lost', async () => {
  const s = slowly({ 'content-length': '8' }), p = bytes(NAME, { get: async () => s.r, homes: none, pauses: [] }); await soon(); assert.equal(partOf(NAME), 0); s.give(new Uint8Array(2)); await soon(); assert.equal(partOf(NAME), 0.25); s.give(new Uint8Array(4)); await soon(); assert.equal(partOf(NAME), 0.75); s.give(new Uint8Array(2)); s.end(); assert.equal((await p).byteLength, 8); assert.equal(partOf(NAME), 0)
  const l = slowly({ 'content-length': '8' }), q = bytes(NAME, { get: async () => l.r, homes: none, pauses: [] }); q.catch(() => {}); await soon(); l.give(new Uint8Array(4)); await soon(); assert.equal(partOf(NAME), 0.5); l.breaks(); await assert.rejects(q); assert.equal(partOf(NAME), 0)
})
test('a model that comes packed says in its head how long it is, and a file of which nobody knows the length says nothing', async () => {
  const b = Buffer.alloc(100, 7); b.write('glTF'); b.writeUInt32LE(2, 4); b.writeUInt32LE(100, 8); const U = '/rooms/copper/room.0123abcd.glb', s = slowly({ 'content-encoding': 'br', 'content-length': '40' }), p = bytes(U, { get: async () => s.r, homes: none, pauses: [] }); await soon(); s.give(b.subarray(0, 30)); await soon(); assert.equal(partOf(U), 0.3); s.give(b.subarray(30)); s.end(); await p; assert.equal(partOf(U), 0)
  const n = slowly({}), q = bytes(NAME, { get: async () => n.r, homes: none, pauses: [] }); await soon(); n.give(new Uint8Array(4)); await soon(); assert.equal(partOf(NAME), 0); n.end(); await q
})
test('a helper tells of each picture how much of its files is here, and no more of it once they are', async () => {
  let clock = 0; const self: { onmessage?: (e: { data: object }) => Promise<void> } = {}, said: { heard?: boolean; parts?: [number, number][] }[] = [], a = slowly({ 'content-length': '10' }), b = slowly({ 'content-length': '10' })
  vm.runInNewContext(fs.readFileSync('public/helpers/skin.js', 'utf8'), { self, importScripts: () => {}, postMessage: (m: object) => said.push(JSON.parse(JSON.stringify(m))), fetch: async (u: string) => (u.endsWith('a.skin') ? a.r : b.r), performance: { now: () => (clock += 300) }, setTimeout, clearTimeout, AbortController, Blob, TextDecoder, DataView, Uint8Array, Error, Object, Number, Math, Promise, Map, Set })
  const done = self.onmessage!({ data: { n: 7, files: ['https://x.org/a.skin', 'https://x.org/b.skin'] } }), last = () => said.filter((m) => m.heard).at(-1)!.parts!
  await soon(); a.give(new Uint8Array(5)); await soon(); assert.deepEqual(last(), [[7, 0.25]]); b.give(new Uint8Array(10)); await soon(); assert.deepEqual(last(), [[7, 0.75]]); a.give(new Uint8Array(5)); await soon(); assert.deepEqual(last(), [[7, 1]]); a.end(); b.end(); await done
  assert.match(fs.readFileSync('src/metal/engine/helpers.ts', 'utf8'), /for \(const \[n, k\] of data\.parts \?\? \[\]\) h\.jobs\.find\(\(q\) => q\.job\.n === n\)\?\.job\.tell\?\.\(k\)/)
})
