import assert from 'node:assert/strict'
import { test } from 'node:test'
import { byName } from '../../src/metal/ui/chip'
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
