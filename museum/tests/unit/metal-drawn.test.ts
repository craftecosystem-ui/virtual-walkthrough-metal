import assert from 'node:assert/strict'
import { test } from 'node:test'
import sharp from 'sharp'
import { apart, cameraOf, measure, pairOf } from '../../scripts/look/beside.mjs'
import views from '../../scripts/look/views.json'
import packed from '../../public/rooms/index.json'

const place = (room: string, name: string) => views.find((v) => v.room === room && v.name === name)!
test('a camera told by bearing and distance from the middle of a bell stands where the look run has it', () => {
  const v = place('iron', 'door'), c = cameraOf({ name: 'door', from: [245.9, 10.2], az: 65.9, pitch: 8, fov: 86 }, [14.618, -35.292])
  assert.ok(Math.hypot(c.eye[0] - v.x, c.eye[2] - v.z) < 0.05, `${c.eye}`); assert.equal(c.eye[1], 1.62); assert.equal(c.fov, v.fov)
  const yaw = (Math.atan2(c.at[0] - c.eye[0], c.eye[2] - c.at[2]) * 180) / Math.PI; assert.ok(Math.abs(yaw - v.yaw) < 0.6, `${yaw} and ${v.yaw}`)
})
test('a camera told by its place stays as it is', () => { assert.deepEqual(cameraOf({ name: 'door', eye: [3.96, 22.42, -14.99], at: [12, 22.55, -14.6], fov: 84 }, [9, 9]), { eye: [3.96, 22.42, -14.99], at: [12, 22.55, -14.6], fov: 84 }) })
test('door and middle are taken, or what comes next to them', () => { const l = (...n: string[]) => pairOf(n.map((name) => ({ name }))).map((s) => s.name); assert.deepEqual(l('near', 'middle', 'door'), ['door', 'middle']); assert.deepEqual(l('door', 'window', 'across'), ['door', 'across']); assert.deepEqual(l('entry', 'crown'), ['entry', 'crown']) })
test('the median and the burnt share of a picture', async () => {
  const half = await sharp({ create: { width: 200, height: 100, channels: 3, background: '#404040' } }).composite([{ input: { create: { width: 50, height: 100, channels: 3, background: '#fff' } }, left: 0, top: 0 }]).png().toBuffer(), dark = await sharp({ create: { width: 200, height: 100, channels: 3, background: '#404040' } }).png().toBuffer()
  const a = await measure(half), b = await measure(dark); assert.equal(a.median, 64); assert.ok(Math.abs(a.burnt - 25) < 1, `${a.burnt}`); assert.equal(b.burnt, 0); assert.equal(apart(b, b), 0); assert.ok(apart(a, b) > 40)
})
test('a picture named after a stand is taken from the side its work faces', () => {
  const stands: Record<string, { at?: number[]; turn?: number; second?: { at?: number[]; turn?: number } }> = Object.assign({}, ...Object.values(packed.rooms as Record<string, { stands?: object }>).map((r) => r.stands ?? {})); let seen = 0
  for (const v of views) {
    const n = /^(?:near|front)-(.+)$/.exec(v.name)?.[1]; if (!n || n.endsWith('-back')) continue
    const s = stands[`${v.room}-${n}`], at = s?.at ?? s?.second?.at, turn = s?.turn ?? s?.second?.turn; if (!at || turn === undefined) continue
    const off = Math.abs((((Math.atan2(v.x - at[0], v.z - at[at.length - 1]) * 180) / Math.PI - turn + 540) % 360) - 180); seen++
    assert.ok(off < 90, `${v.room}-${v.name}: ${off.toFixed(0)} degrees from the front of its stand`)
  }
  assert.ok(seen >= 15, `${seen} stands found`)
})
