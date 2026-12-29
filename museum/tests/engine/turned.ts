import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Pictures } from '../../src/metal/engine/light'

const HEAD = 80, ROW = 24, SIZES = [200000, 50000, 12500]
/** A packed picture whose every byte behind its head is the mark of its hour. */
function file(mark: number) {
  const start = HEAD + SIZES.length * ROW, b = new Uint8Array(start + SIZES.reduce((n, s) => n + s, 0)).fill(mark), v = new DataView(b.buffer); b.fill(0, 0, start); b.set([0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a])
  v.setUint32(20, 1024, true); v.setUint32(24, 1024, true); v.setUint32(36, 1, true); v.setUint32(40, 3, true); let at = start; for (let i = 2; i >= 0; i--) { for (const [q, x] of [[0, at], [8, SIZES[i]], [16, SIZES[i]]]) v.setUint32(HEAD + i * ROW + q, x, true); at += SIZES[i] } return b
}
const HOURS: Record<string, Uint8Array> = { gold: file(1), night: file(2), day: file(3) }
/** The store answers after the hour was turned `turns` further, once for each request. */
function museum(spoilt = 0) {
  const shown: string[] = [], m = Object.create(Pictures.prototype) as Pictures, plan: string[] = []; let hour = 'gold', bad = spoilt
  const texture = () => new THREE.CompressedTexture([], 4, 4)
  Object.assign(m, { all: new Map(), empty: { light: new THREE.Texture() }, busy: 0, less: 0, dead: false, line: Promise.resolve(), quick_: true, helpers: null, walks: false, hourly: () => hour, gl: { initTexture: () => {} }, soften: () => {},
    async part({ url }: { url: string }, from: number, to: number) { const b = HOURS[url].slice(from, to); if (from > 0 && bad-- > 0) b.fill(99); await null; const next = plan.shift(); for (const h of next ? next.split(' ') : []) { hour = h; m.turn() } return { from, b } },
    ktx: { parse: (b: ArrayBuffer, ok: (t: THREE.Texture) => void, no: (x: Error) => void) => { const l = new Uint8Array(b, new DataView(b).getUint32(HEAD, true), new DataView(b).getUint32(HEAD + 8, true)), one = l.every((x) => x === l[0]) && l[0] < 9; if (!one) return no(new Error('.transcodeImage failed.')); shown.push(Object.keys(HOURS)[l[0] - 1]); ok(texture()) } } })
  const p = m.take('gold', 'light'); Object.assign(p, { want: 0, gate: 0, near: 1 })
  return { m, p, shown, plan, turn: (to: string) => { hour = to; m.turn() }, rest: async () => { for (let i = 0; i < 40; i++) { p.want = p.gate = 0; m.stream(4); await new Promise((r) => setTimeout(r, 2)); if (m.turnable) m.turned() } } }
}

test('the hour turns while a picture is on its way, at its first part or at its second, once or twice: never do two hours come together in one file', async (t) => {
  const warned: unknown[] = []; t.mock.method(console, 'warn', (...l: unknown[]) => { warned.push(l) })
  for (const plan of [['night'], ['', 'night'], ['night', 'gold'], ['', 'night', 'gold'], ['night', '', 'gold'], ['night', 'day'], ['', 'night', '', 'day'], ['', 'night gold'], ['night gold']]) {
    const s = museum(); s.plan.push(...plan); await s.rest(); assert.deepEqual(warned, [], plan.join('>')); assert.equal(s.p.top, 0, plan.join('>')); const last = plan.at(-1)!.split(' ').at(-1); assert.equal(s.p.url, last); assert.equal(s.shown.at(-1), last)
  }
})
test('a file that came spoilt is fetched again from its beginning', async (t) => {
  t.mock.method(console, 'warn', () => {}); const now = 9000, s = museum(1); await s.rest(); assert.ok(s.p.failed); assert.ok(s.p.top > 0); const real = performance.now.bind(performance); t.mock.method(performance, 'now', () => real() + now); await s.rest(); assert.equal(s.p.top, 0); assert.equal(s.shown.at(-1), 'gold')
})
