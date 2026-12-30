import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { spotOn } from '../../src/metal/ui/mapSpot'
import { floorAt, PLACES, RIM } from '../../src/metal/ui/plan2d'
import { MUSEUM, walkable, zoneAt } from '../../src/metal/world/plan'

test('a click on the map leads to the very spot that was clicked, on every floor', () => {
  let rooms = 0
  for (const { id: floor } of RIM) for (const p of PLACES[floor]) {
    if (!p.open || p.id === 'gong') continue
    const pts = p.rings.flat(), xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), fits = (x: number, z: number, y: number) => floorAt(x, z, y) === floor; let n = 0
    for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) {
      const x = x0 + ((x1 - x0) * i) / 24, z = z0 + ((z1 - z0) * j) / 24; if (!MUSEUM.floorsAt(x, z).some((f) => fits(x, z, f) && zoneAt(x, z, f) === p.id)) continue
      const at: ReturnType<typeof spotOn> = spotOn(MUSEUM, p.id, x, z, fits); assert.ok(at, `${floor} ${p.id}`); assert.deepEqual([at.x, at.z], [x, z]); assert.ok(walkable(x, z, at.y)); assert.equal(floorAt(x, z, at.y), floor); n++
    }
    assert.ok(n > 0, `${floor} ${p.id}: nowhere to stand`); rooms++
  }
  assert.ok(rooms > 12, `${rooms}`)
})
test('both drawings hand the spot on, and the marker turns the way the visitor does', () => {
  for (const f of ['Map', 'Paper']) assert.match(readFileSync(`src/metal/ui/${f}.tsx`, 'utf8'), /pointOn\(/)
  assert.doesNotMatch(readFileSync('src/metal/ui/Paper.tsx', 'utf8'), /rotate\(\$\{\(\(-yaw/)
})
