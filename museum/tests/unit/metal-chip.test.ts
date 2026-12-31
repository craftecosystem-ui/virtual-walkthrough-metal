import fs from 'node:fs'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { byName, bySoftware } from '../../src/metal/ui/chip'
import { lower, recalled } from '../../src/metal/ui/prefs'

const D3D = (n: string) => `ANGLE (AMD, ${n} (0x000013C0) Direct3D11 vs_5_0 ps_5_0, D3D11)`
test('a chip inside the processor begins on Low', () => {
  for (const n of ['AMD Radeon(TM) Graphics', 'AMD Radeon Graphics', 'AMD Radeon(TM) Vega 8 Graphics', 'AMD Radeon 780M Graphics', 'AMD Radeon(TM) R5 Graphics', 'Intel(R) UHD Graphics 620', 'Intel(R) Iris(R) Xe Graphics', 'Intel(R) HD Graphics 4000', 'Intel(R) Arc(TM) Graphics', 'Intel(R) Arc(TM) 140V GPU (16GB)', 'Qualcomm(R) Adreno(TM) X1-85 GPU', 'Mali-G610']) assert.equal(byName(D3D(n)), 'low', n)
})
test('a card keeps what it had', () => {
  for (const n of ['NVIDIA GeForce RTX 5070', 'NVIDIA GeForce GTX 1660', 'AMD Radeon RX 6600', 'AMD Radeon(TM) RX 7600', 'AMD Radeon Pro 5500M', 'Intel(R) Arc(TM) A770 Graphics', 'Intel(R) Arc(TM) B580 Graphics', 'Apple M2']) assert.equal(byName(D3D(n)), 'high', n)
  for (const n of ['NVIDIA GeForce GTX 750', 'NVIDIA GeForce MX450', 'NVIDIA GeForce GT 1030']) assert.equal(byName(D3D(n)), 'medium', n)
})
test('a name that says nothing is not taken for Medium', () => {
  for (const n of ['', 'WebKit WebGL', 'Radeon R9 200 Series, or similar', 'Some New Chip 9000']) assert.equal(byName(n), null, n)
  assert.equal(byName('Intel(R) HD Graphics, or similar'), 'low'); assert.equal(byName('Google SwiftShader'), 'low'); assert.equal(byName('NVIDIA GeForce RTX 5070', { big: 4096 }), 'low')
})
test('phones go by their chip and memory', () => {
  const p = (n: string, mem = 8) => byName(n, { phone: true, mem })
  assert.equal(p('Apple GPU'), 'medium'); assert.equal(p('Adreno (TM) 740'), 'medium'); assert.equal(p('Mali-G715'), 'medium'); assert.equal(p('Adreno (TM) 740', 4), 'low'); assert.equal(p('Adreno (TM) 618'), 'low'); assert.equal(p('Mali-G57'), 'low'); assert.equal(p('Something'), null)
})
test('what a chip could not carry is kept for the next visit, for this chip and for a month', () => {
  const at = 1.8e12, raw = JSON.stringify({ chip: 'A', tier: 'low', at }), day = 864e5
  assert.equal(recalled(raw, 'A', at + day), 'low'); assert.equal(recalled(raw, 'B', at + day), null); assert.equal(recalled(raw, 'A', at + 31 * day), null); assert.equal(recalled(raw, 'A', at - day), null)
  for (const bad of [null, '', '{', '7', '{"chip":"A","tier":"ultra","at":1}', '{"chip":"A"}']) assert.equal(recalled(bad, 'A', at), null)
  assert.equal(lower('high'), 'medium'); assert.equal(lower('medium'), 'low'); assert.equal(lower('low'), 'low')
})
test('a machine without a graphics chip begins on Low, and whoever chose more there is offered Low while waiting', () => {
  for (const n of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'llvmpipe (LLVM 19.1.1, 256 bits)', 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)']) { assert.equal(bySoftware(n), true, n); assert.equal(byName(n), 'low', n) }
  for (const n of ['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x000046A6) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Apple M1', 'Adreno (TM) 830']) assert.equal(bySoftware(n), false, n)
  const own = fs.readFileSync('src/metal/ui/Lighter.tsx', 'utf8'); assert.ok(own.includes("quality !== 'auto' && gradeOf(quality) !== 'low'")); assert.match(fs.readFileSync('src/metal/ui/StoneApp.tsx', 'utf8'), /slow && <Lighter /); assert.match(fs.readFileSync('src/metal/ui/Threshold.tsx', 'utf8'), /<Lighter [^>]*held=\{!slow\} \/>/, 'its room from the first moment, the button after a while'); assert.match(own, /on && held \? <span className=\{`\$\{className\} ui-entry__held`\} aria-hidden="true">/, 'what only keeps the room is no button')
})
