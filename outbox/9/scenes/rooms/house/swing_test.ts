import assert from 'node:assert/strict'
import { SWING, Swing } from './swing.ts'

const s = new Swing(), dt = 1 / 60, tops: number[] = []
let last = 0, before = 0, loud = 0, most = 0, fastest = 0
for (let t = 0; t < 1800; t += dt) {
  const a = s.step(t, dt).angle
  if (last > before && last > a) tops.push(last)
  fastest = Math.max(fastest, Math.abs(a - last) / dt); most = Math.max(most, Math.abs(a)); if (s.creak.gain > 0) loud += dt
  before = last; last = a
}
const deg = 180 / Math.PI
assert(most * deg <= SWING.most + 1e-6 && most * deg > SWING.most * 0.75, `widest ${most * deg}`)
assert(tops.length > 500, `${tops.length} swings`)
// no ten swings in a row come back within half an hour
let same = Infinity
for (let i = 0; i + 10 < tops.length; i++) for (let j = i + 10; j + 10 < tops.length; j++) { let d = 0; for (let k = 0; k < 10; k++) d = Math.max(d, Math.abs(tops[i + k] - tops[j + k]) * deg); same = Math.min(same, d) }
assert(same > 0.005, `ten swings come again within ${same} degrees`)
// a visitor passing close stirs it, and it forgets
const u = new Swing(), v = new Swing(); let more = 0, after = 0
for (let t = 0; t < 120; t += dt) { const d = Math.abs(u.step(t, dt, t > 10 && t < 14 ? 1 : 9, 1.2).angle - v.step(t, dt).angle) * deg; if (t < 20) more = Math.max(more, d); if (t > 100) after = Math.max(after, d) }
assert(more > 0.4 && after < 0.02, `stirred by ${more}, later ${after}`)
assert.equal(new Swing().step(5, dt, 1, 1, true).angle, 0)
console.log(`swing: ${tops.length} swings in 30 minutes, widest ${(most * deg).toFixed(2)} degrees, fastest ${(fastest * deg).toFixed(1)} degrees a second, ten in a row never closer than ${same.toFixed(3)} degrees, creak heard ${((loud / 1800) * 100).toFixed(0)} % of the time`)
