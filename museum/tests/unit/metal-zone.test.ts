import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { before, test } from 'node:test'
import drawn from '../../src/metal/world/drawn.json'

// with every room of the opening built: the upper halls lie over one another
let P: typeof import('../../src/metal/world/plan'), crown = 0
before(async () => { (drawn as { finished?: string[] }).finished = ['lamp', 'market', 'sky', 'silver', 'house', 'bidri', 'thread', 'iron', 'bronze', 'brass', 'copper', 'fire', 'voice', 'crown', 'body', 'field']; P = await import('../../src/metal/world/plan'); crown = P.FLOORS.crown })
const at = (x: number, y: number, z: number) => ({ x, y, z })

test('in the Crown one stays in the Crown: bent low, at the rim of the eye, in a jump', () => {
  let stood = 0
  for (let r = 0; r <= 9.4; r += 0.2) for (let a = 0; a < 360; a += 15) {
    const x = r * Math.sin((a * Math.PI) / 180), z = r * Math.cos((a * Math.PI) / 180); if (!P.walkable(x, z, crown)) continue
    stood++; for (const up of [0, 0.4, 1.2]) for (const eye of [0.5, 1.1, 1.6]) assert.equal(P.zoneOf(at(x, crown + up + eye, z), at(x, crown + up, z)), 'dancer', `${r} m from the middle, ${up} m up, eyes at ${eye} m`)
  }
  assert.ok(stood > 100, `${stood} places to stand`)
})
test('a camera that flies over the eye is in the Crown until it is under its floor', () => {
  for (const r of [0, 1, 3, 4.2, 7]) for (const up of [0.1, 0.6, 1.3, 4]) assert.equal(P.zoneOf(at(r, crown + up, 0), null), 'dancer', `${r} m from the middle, ${up} m up`)
  assert.notEqual(P.zoneOf(at(7, 3, 0), null), 'dancer'); assert.notEqual(P.zoneOf(at(7, 3, 0), at(7, 0, 0)), 'dancer')
})
test('who looks at a work from near is in its room, as low as the work may stand', () => {
  assert.ok(P.SLOTS.length > 250, `${P.SLOTS.length} stands`)
  for (const s of P.SLOTS) { const yaw = (s.yaw * Math.PI) / 180, x = s.x + Math.sin(yaw) * 0.8, z = s.z - Math.cos(yaw) * 0.8, floor = P.groundY(x, z, s.y); if (!P.walkable(x, z, floor)) continue; assert.equal(P.zoneOf(at(x, floor + 0.7, z), at(x, floor, z)), P.zoneIn(x, floor + 1.5, z), s.id) }
})
test('the engine asks for the feet of who walks', () => { assert.match(readFileSync('src/metal/engine/engine.ts', 'utf8'), /P\.zoneOf\(c\.position, s\.phase === 'walk' && !this\.film\.playing && \(!this\.rig \|\| this\.eyes\) \? this\.visitor\.pos : null\)/) })
