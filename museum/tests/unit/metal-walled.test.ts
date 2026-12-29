import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { Clouds } from '../../src/metal/engine/clouds'
import { look } from '../../src/metal/engine/sight'
import { walledIn } from '../../src/metal/engine/walled'
import * as P from '../../src/metal/world/plan'

const OPEN: P.ZoneId[] = ['link', 'chain', 'cymbals', 'carillon', 'bazaar', 'dancer'], EYE = 1.62
const at = (deg: number, r: number) => [r * Math.sin((deg * Math.PI) / 180), -r * Math.cos((deg * Math.PI) / 180)] as const

test('from everywhere on the floor of the Body the sea of clouds is hidden, and from no place outside its walls or on another storey', () => {
  let ring = 0, other = 0
  for (const y of new Set(P.THE_GONG.stops.map((s) => s.y))) for (let deg = 0; deg < 360; deg += 4) for (const r of [3, 12.6, 15, 18.58, 22, 24, 27, 33, 45, 60]) {
    const [x, z] = at(deg, r), zone = P.zoneIn(x, y + 1, z), sight = look({ x, y: y + EYE, z }), hid = walledIn(zone, sight, OPEN)
    if (y === 40.4 && r > 12 && r < 25 && (zone === 'necklace' || zone === 'mirror')) { ring++; assert.ok(hid, `${zone} ${deg} ${r}`) } else { other++; if (hid) assert.ok(Math.abs(y - 40.4) < 7 && r < 25, `${zone} ${deg} ${r} ${y}`) }
  }
  assert.ok(ring > 400 && other > 3000, `${ring} ${other}`)
})
test('wherever the open air is in sight, and wherever it is not told what is, the sea is drawn', () => {
  for (const zone of ['necklace', 'mirror'] as const) { assert.equal(walledIn(zone, null, OPEN), false); for (const z of OPEN) assert.equal(walledIn(zone, { zones: [zone, z] }, OPEN), false); assert.equal(walledIn(zone, { zones: [zone] }, OPEN), true) }
  for (const zone of Object.keys(P.SEES) as P.ZoneId[]) if (zone !== 'necklace' && zone !== 'mirror') assert.equal(walledIn(zone, { zones: [zone] }, OPEN), false, zone)
})
test('a hidden sea draws none of its parts, and all of them again in the first picture from outside; the far clouds stay', () => {
  const shown = new THREE.Vector2(1, 1), c = Object.assign(Object.create(Clouds.prototype) as object, { shown, tier: 'low', uniforms: { uClouds: { value: shown } } }) as unknown as Clouds, sea = c.surface({}), cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 9000); cam.position.set(0, 42, 0); cam.updateMatrixWorld()
  const parts = () => sea.map((m) => { (m.onBeforeRender as unknown as (g: null, s: null, c: THREE.Camera) => void)(null, null, cam); return (m.geometry as THREE.InstancedBufferGeometry).instanceCount }), all = parts(); assert.ok(all.every((n) => n > 0))
  c.walled = true; assert.deepEqual(parts(), [0, 0]); assert.equal((c.uniforms.uClouds.value as THREE.Vector2).x, 1); c.walled = false; assert.deepEqual(parts(), all)
})
test('whether walls hide the sea is asked in every picture, with the sight of that picture, before anything is drawn', () => {
  const s = fs.readFileSync('src/metal/engine/engine.ts', 'utf8'), frame = s.slice(s.indexOf('  frame(step?: number) {')), told = frame.indexOf('this.sky.clouds.walled = walledIn(zone, this.sight, OPEN_SKY)'); assert.ok(told > frame.indexOf('this.sight = ') && told < frame.indexOf('this.polish.draw(') && told < frame.indexOf('else draw(c, null)'))
  assert.match(s, /const OPEN_SKY: readonly P\.ZoneId\[\] = \[\.\.\.OPEN_AIR, 'dancer'\]/); assert.match(fs.readFileSync('src/metal/engine/plain.ts', 'utf8'), /OPEN_AIR: readonly ZoneId\[\] = \['link', 'chain', 'cymbals', 'carillon', 'bazaar'\]/)
})
