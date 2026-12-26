import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lightLevels } from '../../scripts/rooms/light.mjs'

const N = 64
const map = () => { const data = new Float32Array(N * N * 3).fill(4); for (let y = 20; y < 44; y++) for (let x = 20; x < 44; x++) data.set([0.15, 0.115, 0.117], (y * N + x) * 3); return { data, w: N, h: N } }
const wall = { uv: new Float32Array([0, 0, 1, 0, 1, 0.25, 0, 0.25]), index: new Uint32Array([0, 1, 2, 0, 2, 3]) }
const moving = { uv: new Float32Array([0.5, 0.5, 0.5, 0.5, 0.5, 0.5]), index: new Uint32Array([0, 1, 2]) }

test('what moves takes its light from one point, and that point keeps its light on every level', () => {
  const { levels, points } = lightLevels(map(), [wall, moving])
  assert.equal(points, 1)
  for (const l of levels) { const at = (Math.floor(l.h / 2) * l.w + Math.floor(l.w / 2)) * 3; assert.ok(Math.abs(l.rgb[at] - 0.15) < 0.001, `${l.w}: ${l.rgb[at]}`) }
})

test('a face without a point of light leaves the even places to their neighbours', () => {
  const { levels, points } = lightLevels(map(), [wall])
  assert.equal(points, 0); assert.ok(levels[0].rgb[(32 * N + 32) * 3] > 1)
})
