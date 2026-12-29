import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { onGong } from '../../src/metal/ui/onGong'
import { dockFor, FLOORS, GONG, THE_GONG } from '../../src/metal/world/plan'

test('on the closed floor of the Crown nobody is on the gong below it, and its card stays away; on every storey it carries whoever stands on it', () => {
  for (let r = 0; r < GONG.edge; r += 0.5) { dockFor(r, FLOORS.crown, 0); assert.ok(THE_GONG.aloft); for (const up of [0, 0.5, 1.2]) assert.equal(onGong({ x: r, y: FLOORS.crown + up, z: 0 }), false, `${r} m from the middle, ${up} m up`) }
  for (const s of THE_GONG.stops) { THE_GONG.set(s.id); for (const up of [0, 0.5, 1.2]) assert.equal(onGong({ x: 0, y: s.y + up, z: 7.6 }), true, `${s.id}, ${up} m up`); assert.equal(onGong({ x: 0, y: s.y, z: 20 }), false, s.id) }
  THE_GONG.set('mouth')
})
test('the card and its strike ask this and nothing else', () => { for (const [file, asks] of [['GongCard', /aboard = onGong\(p\)/], ['ride', /if \(!fade \|\| !onGong\(e\.visitor\.pos\)\) return THE_GONG\.send\(id\)/]] as const) { const s = readFileSync(`src/metal/ui/${file}.ts${file === 'ride' ? '' : 'x'}`, 'utf8'); assert.ok(!s.includes('.aboard(')); assert.match(s, asks) } })
