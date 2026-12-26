import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calmed, closed, restless, surfaceOf, without, type Sheet } from '../../scripts/rooms/calm.mjs'
import { arriving, clearIn, panesSeen } from '../../scripts/rooms/rays'

const W = 64, H = 64, sheet = (skin: string, x0: number, x1: number, wide: number, tall: number, z = 0): Sheet => ({ skin, uv: new Float32Array([x0, 0, x1, 0, x1, 1, x0, 1]), at: new Float32Array([0, 0, z, wide, 0, z, wide, tall, z, 0, tall, z]), index: [0, 1, 2, 0, 2, 3] })
const picture = (f: (x: number, y: number) => number) => { const data = new Float32Array(W * H * 3); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) data.fill(f(x, y), (y * W + x) * 3, (y * W + x) * 3 + 3); return { data, w: W, h: H } }
const noise = (x: number, y: number) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s) }, at = (p: { data: Float32Array }, x: number, y: number) => p.data[(y * W + x) * 3]
const metal = sheet('metal', 0, 0.5, 1, 2), stone = sheet('stone', 0.5, 1, 1, 2, 3)

test('a blotchy light grows calm on the skins that are named, and the others stay to the last bit', () => {
  const map = picture((x, y) => 0.5 + noise(x, y)), c = calmed(map, [metal, stone], { reach: 0.15, skins: ['metal'] }), was = restless(map, [metal, stone]), is = restless(c, [metal, stone])
  assert.ok(is.metal.half < was.metal.half / 3); assert.equal(is.stone.half, was.stone.half); for (let y = 0; y < H; y++) for (let x = W / 2 + 1; x < W; x++) assert.equal(at(c, x, y), at(map, x, y))
  assert.ok(c.changed > 0 && c.changed <= c.points && c.moved > 0)
})
test('a wild point goes, and the edge of a shadow stays where it is', () => {
  const c = calmed(picture((x, y) => (x === 8 && y === 20 ? 12 : y < 32 ? 1.6 : 0.1)), [metal], { reach: 0.15, skins: ['metal'] })
  assert.ok(Math.abs(at(c, 8, 20) - 1.6) < 0.08); assert.ok(at(c, 16, 30) > 1.4 && at(c, 16, 33) < 0.2)
})
test('on a narrow part the light is evened over no more than a third of its width', () => {
  const thin = sheet('metal', 0, 0.5, 0.12, 2), c = calmed(picture((x, y) => 1 + noise(x, y)), [thin], { reach: 0.15, skins: ['metal'] }); assert.ok(c.reach < 0.055, String(c.reach))
})
test('an unknown skin stops the packing', () => { assert.throws(() => calmed(picture(() => 1), [metal], { reach: 0.1, skins: ['brass'] })) })
test('normals are joined at a seam and kept at an edge', () => {
  const tip = (g: number) => [Math.sin((g * Math.PI) / 180), Math.cos((g * Math.PI) / 180), 0], r = closed([0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0], [...tip(0), ...tip(9), ...tip(0), ...tip(40)])
  assert.equal(r.changed, 2); assert.ok(Math.abs(r.normal[0] - r.normal[3]) < 1e-6); assert.ok(r.normal[6] === 0 && Math.abs(r.normal[9] - tip(40)[0]) < 1e-6)
})
test('points on two sides of a lamp\'s shadow never mix', () => {
  const share = new Float32Array(W * H); for (let y = 0; y < 32; y++) share.fill(1, y * W, y * W + W); const c = calmed(picture((x, y) => (y < 32 ? 0.6 : 0.3) * (0.8 + 0.4 * noise(x, y))), [metal], { reach: 0.25, skins: ['metal'], wild: 1000, share })
  assert.ok(at(c, 16, 31) > 0.52 && at(c, 16, 32) < 0.35)
})
test('a piece that lies in the box is left out whole, one that reaches out of it stays', () => {
  const tri = (x: number, far = 0.1) => [x, 0, 0, x + far, 0, 0, x, 0.1, 0], r = without([...tri(0), ...tri(1), ...tri(0.3, 3)], [0, 1, 2, 3, 4, 5, 6, 7, 8], [[-0.5, -0.5, -0.5], [0.5, 0.5, 0.5]])
  assert.deepEqual(r, { index: [3, 4, 5, 6, 7, 8], pieces: 1, tris: 1 })
})
test('what stands before a lamp takes its light and nothing else', () => {
  const floor = { skin: 'floor', uv: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), at: new Float32Array([-2, 0, -2, -2, 0, 2, 2, 0, 2, 2, 0, -2]), index: [0, 1, 2, 0, 2, 3] }, board = { skin: 'board', uv: null, at: new Float32Array([-3, 1, -3, -3, 1, 3, 0, 1, 3, 0, 1, -3]), index: [0, 1, 2, 0, 2, 3] }
  const lamp = { at: [0, 4, 0] as [number, number, number], to: [0, 0, 0] as [number, number, number], power: [100, 100, 100] as [number, number, number], cone: 170, blend: 0 }, s = surfaceOf([floor], 16, 16), r = arriving(s, ['floor'], [lamp], clearIn([floor, board], [])), one = (x: number) => { let b = 0, d = 9; for (let j = 0; j < 256; j++) { const q = Math.hypot(s.at[j * 3] - x, s.at[j * 3 + 2]); if (q < d) { d = q; b = j } } return r.share[b] }
  assert.equal(one(-1.5), 0); assert.equal(one(1.5), 1)
  const pane = { ...lamp, cone: undefined, blend: undefined, size: [3.4, 0.7] as [number, number], spread: 120 }, seen = panesSeen([pane], [0, 0, 2], 0, clearIn([board], []), 16); assert.equal(seen.length, 256); assert.ok(seen[8 * 16 + 1] < 60 && seen[8 * 16 + 14] > 200)
})
