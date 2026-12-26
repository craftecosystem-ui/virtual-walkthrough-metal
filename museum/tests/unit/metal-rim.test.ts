import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { rimmed, shaded, unlamped, wallAt, type Hull } from '../../scripts/rooms/rim'
import { roomMaterial } from '../../src/metal/engine/metal'

const METAL = readFileSync('src/metal/engine/metal.ts', 'utf8')
const hull: Hull = { axis: [10, -4], profile: [[12, 0], [11, 2.2], [2, 16]] }, at: [number, number, number] = [8, 2.4, -3], rim = { low: 1.05, high: 2.15, eye: [10, 1.35, -4] as [number, number, number] }
test('a look from inside a round room ends on its wall', () => {
  for (const e of [-0.15, -0.05, 0, 0.4]) for (let a = 0; a < 6.2; a += 0.7) { const p = wallAt(at, [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)], hull), r = p[1] < 2.2 ? 12 - p[1] / 2.2 : 11 - ((p[1] - 2.2) * 9) / 13.8; assert.ok(Math.abs(Math.hypot(p[0] - 10, p[2] + 4) - r) < 0.02, `${e} ${a}`) }
})
test('only the open rim takes the level view, and it is looked at from where the works stand', () => {
  const pan = { w: 256, h: 128, data: new Float32Array(256 * 128 * 3).fill(0.05) }, pitch: number[] = [], out = rimmed(pan, at, hull, rim, (d, beyond) => { pitch.push(Math.asin(d[1])); assert.ok(beyond > 10); return [1, 1, 1] })
  assert.ok(out.share > 0.005 && out.share < 0.08); assert.ok(pitch.every((p) => Math.abs(p) < 0.08), 'level, not down at the ground'); assert.equal(pan.data[0], Math.fround(0.05))
  const row = (deg: number) => Math.floor((deg / 180 + 0.5) * 128) * 256 * 3; for (const far of [-60, -20, 10, 60]) assert.equal(out.pan.data[row(far)], Math.fround(0.05), String(far))
})
test('Gold asks for it, and cannot be packed without the outside', () => {
  const g = JSON.parse(readFileSync('scripts/rooms/added.json', 'utf8')).gold, axis = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')).rooms.gold?.hull.axis; assert.ok(g.rim.low < g.rim.eye[1] && g.rim.eye[1] < g.rim.high); if (axis) assert.deepEqual([g.rim.eye[0], g.rim.eye[2]], axis)
  assert.match(readFileSync('scripts/rooms/pack.mjs', 'utf8'), /room\.rim && !folder\) throw/)
})
test('the round lamp leaves the panoramas, and its light is told so that it can be mirrored from its true place', () => {
  const w = 256, h = 128, data = new Float32Array(w * h * 3).fill(0.1), lamp = { at: [10, 5.2, -4] as [number, number, number], r: 0.75 }; let lit = 0
  for (let j = 64; j < h; j++) for (let i = 0; i < w; i++) { const e = ((j + 0.5) / h - 0.5) * Math.PI, a = ((i + 0.5) / w - 0.5) * 2 * Math.PI, t = 2.8 / Math.sin(e); if (Math.hypot(8 + Math.sin(a) * Math.cos(e) * t - 10, -3 - Math.cos(a) * Math.cos(e) * t + 4) < 0.75) { lit++; for (let k = 0; k < 3; k++) data[(j * w + i) * 3 + k] = 80 } }
  assert.ok(lit > 20); const out = unlamped({ w, h, data }, at, lamp); assert.ok(out.tone!.every((v) => Math.abs(v - 80) < 1e-3)); assert.ok(Math.max(...out.pan.data) < 0.11); assert.ok(out.share > 0.5)
  assert.equal(unlamped({ w, h, data }, [8, 7, -3], lamp).tone, null, 'from above nobody sees its lit side')
})
test('works, their own glass, walls and panes all mirror the lamp from the same place, and only what lies below it', () => {
  assert.equal(METAL.split('disc(p,R,').length + METAL.split('disc(vP,R,').length + METAL.split('disc(vP,r,').length - 3, 4); assert.match(METAL, /if\(c\.y<\.02\|\|r\.y<=0\.\)return vec3\(0\.\)/)
  const m = roomMaterial({}, { uDisc: { value: 0 } } as never, { value: null }, { colour: null, normal: null, orm: null, metres: [1, 1], normalScale: 1, tint: [1, 1, 1], rough: 0.5, metal: 1, f0: 0.04, cut: 0, glow: null, glowAll: null, twoSided: false, adds: false } as never, { value: null }); assert.ok('DISC' in m.defines!)
})
test('a globe under a shade leaves the panoramas, and the dark round it takes its place', () => {
  const w = 256, h = 128, data = new Float32Array(w * h * 3).fill(0.1), globe = { at: [10, 6.2, -4] as [number, number, number], r: 0.5 }, c = [2, 3.8, -1], far = Math.hypot(...c); let lit = 0
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const e = ((j + 0.5) / h - 0.5) * Math.PI, a = ((i + 0.5) / w - 0.5) * 2 * Math.PI, k = (Math.sin(a) * Math.cos(e) * c[0] + Math.sin(e) * c[1] - Math.cos(a) * Math.cos(e) * c[2]) / far; if (k > Math.cos(Math.asin(0.5 / far))) { lit++; data.fill(30, (j * w + i) * 3, (j * w + i) * 3 + 3) } }
  assert.ok(lit > 10); const out = shaded({ w, h, data }, at, globe); assert.ok(Math.max(...out.pan.data) < 0.11); assert.ok(out.share > 0.3); assert.ok(Math.max(...data) === 30, 'the panorama itself stays'); assert.equal(shaded({ w, h, data }, [10, 6, -4], globe).share, 0)
})
