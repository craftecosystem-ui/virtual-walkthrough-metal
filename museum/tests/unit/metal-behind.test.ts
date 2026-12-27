import assert from 'node:assert/strict'
import test from 'node:test'
import { behindCore, CORE } from '../../src/metal/world/behind'
import { PLAN } from '../../src/metal/world/plan'

const at = (id: string) => PLAN.bells.find((b) => b.id === id)!, eye = (id: string, dx = 0, dz = 0) => ({ x: at(id).centre[0] + dx, y: 1.62, z: at(id).centre[1] + dz })
const WIDE = 13.4, hid = (from: string, to: string) => behindCore(eye(from), at(to).centre[0], at(to).centre[1], WIDE)
/** Whether the straight way from the eye to a place goes through the ring of the core, its two doors left out. */
const through = (e: { x: number; z: number }, x: number, z: number) => { const dx = x - e.x, dz = z - e.z, a = dx * dx + dz * dz, b = e.x * dx + e.z * dz, c = e.x * e.x + e.z * e.z - CORE.r * CORE.r, q = b * b - a * c; if (q <= 0) return false; const t = (-b - Math.sqrt(q)) / a; return t > 0 && t < 1 }

test('from the Iron Bell the bells on the other side of the core are hidden, those beside it are not', () => {
  assert.deepEqual(PLAN.bells.map((b) => b.id).filter((id) => id !== 'iron' && hid('iron', id)).sort(), ['bronze', 'copper', 'gold', 'silver'].filter((id) => hid('iron', id)).sort())
  for (const id of ['copper', 'gold']) assert.ok(hid('iron', id), id); for (const id of ['thread', 'bidri', 'iron']) assert.ok(!hid('iron', id), id)
})
test('what is said to be hidden is hidden in every part, from everywhere in and between the bells', () => {
  let said = 0; for (let k = 0; k < 720; k++) for (const r of [26, 30, 38, 48, 58]) {
    const a = (k / 720) * Math.PI * 2, e = { x: r * Math.sin(a), y: 1.62, z: -r * Math.cos(a) }
    for (const b of PLAN.bells) { if (!behindCore(e, b.centre[0], b.centre[1], WIDE)) continue; said++; for (let i = 0; i < 48; i++) for (const q of [0, 0.5, 1]) { const f = (i / 48) * Math.PI * 2; assert.ok(through(e, b.centre[0] + WIDE * q * Math.sin(f), b.centre[1] + WIDE * q * Math.cos(f)), `${b.id} from ${e.x.toFixed(1)}, ${e.z.toFixed(1)}`) } }
  }
  assert.ok(said > 3000, `${said}`)
})
test('nothing is taken away on the line of the two doors, inside the core, or from above', () => {
  const g = at('gold').centre; for (const e of [{ x: 0, y: 1.62, z: -40 }, { x: 4, y: 1.62, z: -58 }, { x: 8, y: 1.62, z: -8 }, { x: 14.6, y: 20, z: -35 }, { x: 14.6, y: -5, z: -35 }]) assert.ok(!behindCore(e, g[0], g[1], WIDE))
  assert.ok(!behindCore({ x: 14.6, y: 1.62, z: -35 }, 6, -26, 1), 'before the core'); assert.ok(!behindCore({ x: 14.6, y: 1.62, z: -35 }, 0, 0, 5), 'in the core')
})
