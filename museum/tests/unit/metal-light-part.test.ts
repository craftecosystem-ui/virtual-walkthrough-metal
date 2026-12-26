import assert from 'node:assert/strict'
import { test } from 'node:test'
import zlib from 'node:zlib'
import { fromLevel, levelsOf, withPart } from '../../src/metal/engine/light'

interface Tools { fullBlocks: (b: Buffer) => Buffer; partOf: (b: Buffer, need: Uint8Array, w: number, h: number) => Buffer }
const tools = async (): Promise<Tools> => { const at = (f: string) => new URL(`../../scripts/rooms/${f}.mjs`, import.meta.url).href; return { ...(await import(at('kit'))), ...(await import(at('part'))) } as Tools }
const W = 64, ROW = 24, HEAD = 80, ABOUT = 44
function packed() {
  let seed = 7
  const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16, levels = [64, 32, 16].map((w) => Buffer.from(Array.from({ length: (w / 4) ** 2 * 16 }, () => next() & 255))), zipped = levels.map((l) => zlib.zstdCompressSync(l))
  const start = HEAD + levels.length * ROW, out = Buffer.alloc(start + ABOUT + 8 + zipped.reduce((n, z) => n + z.length, 0))
  Buffer.from([0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a]).copy(out)
  for (const [at, x] of [[20, W], [24, W], [36, 1], [40, 3], [44, 2], [48, start], [52, ABOUT]]) out.writeUInt32LE(x, at)
  let at = Math.ceil((start + ABOUT) / 8) * 8
  for (let i = 2; i >= 0; i--) { zipped[i].copy(out, at); for (const [q, x] of [[0, at], [8, zipped[i].length], [16, levels[i].length]]) out.writeUInt32LE(x, HEAD + i * ROW + q); at += zipped[i].length }
  return { file: out.subarray(0, at), levels }
}

test('a part of the finest light lands in its own blocks and leaves the other levels alone', async () => {
  const { fullBlocks, partOf } = await tools(), { file, levels } = packed(), need = new Uint8Array(16 * 16); need[0] = 1; need[5 * 16 + 9] = 1; need[255] = 1
  const part = partOf(file, need, W, W), first = levelsOf(file).levels[1], made = await withPart(new Uint8Array(file.subarray(0, first.at + first.size)), new Uint8Array(part)), out = Buffer.from(made.file), got = levelsOf(new Uint8Array(made.file))
  assert.equal(got.w, W); assert.equal(out.readUInt32LE(44), 0); assert.deepEqual([...made.mask.data].map((x) => x && 1), [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1])
  for (const k of [1, 2]) assert.deepEqual(out.subarray(got.levels[k].at, got.levels[k].at + got.levels[k].size), levels[k])
  const fine = fullBlocks(out), fill = levels[0].subarray(0, 16)
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const o = (y * 16 + x) * 16, held = made.mask.data[(y >> 2) * 4 + (x >> 2)]; assert.deepEqual(fine.subarray(o, o + 16), held ? levels[0].subarray(o, o + 16) : fill) }
})

test('a part of another picture is refused', async () => {
  const { partOf } = await tools(), { file } = packed(), part = partOf(file, new Uint8Array(256).fill(1), W, W); part.writeUInt32LE(128, 8)
  await assert.rejects(withPart(new Uint8Array(file), new Uint8Array(part)), /not a part/)
  assert.equal(levelsOf(new Uint8Array(fromLevel(new Uint8Array(file), 1))).w, 32)
})
