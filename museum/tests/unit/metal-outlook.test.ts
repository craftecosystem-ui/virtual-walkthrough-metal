import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { nightOf } from '../../src/metal/engine/hours'
import { follow, glowAt, lookOf, OUTLOOK, outlookOf, PANE_FS, paneMaterial } from '../../src/metal/engine/outlook'
import { FS } from '../../src/metal/engine/sky'

const index = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, { skins?: Record<string, string> }>; skins: Record<string, { glowColour?: [number, number, number] }> }
const calm = { x: 0, z: 0 }, bolt = { x: 0, y: 0.5, z: -0.866, w: 8 }, lum = (c: readonly number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], own = [1, 0.47, 0.5] as const
const uniforms = () => ({ uExpo: { value: 1 }, uTime: { value: 0 }, uHours: { value: new THREE.Vector2() }, uCloudy: { value: 0 }, uRain: { value: 0 }, uStorm: { value: new THREE.Vector4() }, uBolt: { value: new THREE.Vector4(0, 0.5, -0.866, 8) }, uSun: { value: new THREE.Vector3() } })
const pane = (nx: number, nz: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([nx, 0, nz, nx, 0, nz]), 3)); return new THREE.Mesh(g) }

test('every pane called evening is thought of: it follows the sky, or it is no window', () => {
  const none = ['iron', 'sky'] /* warm punched holes, and the thin line under the vault */, all = Object.entries(index.rooms).filter(([, r]) => r.skins?.evening).map(([k]) => k).sort()
  assert.deepEqual(all, [...Object.keys(OUTLOOK).filter((k) => OUTLOOK[k].evening), ...none].sort()); for (const [room, skins] of Object.entries(OUTLOOK)) for (const skin of Object.keys(skins)) assert.ok(index.skins[index.rooms[room].skins![skin]].glowColour, `${room} ${skin} shines`)
  assert.equal(outlookOf('last-steps', 'evening'), 'open'); assert.equal(outlookOf('voice', 'v-cool'), 'open'); assert.equal(outlookOf('last-steps', 'stone'), undefined); assert.equal(outlookOf('iron', 'evening'), undefined); assert.equal(outlookOf('sky', 'evening'), undefined)
})
test('a clear evening leaves the painted glass of The Hold as it was made, to the last number', () => { assert.equal(glowAt(own, [0, -1], { x: 0, y: 0 }, 0, calm, bolt), own) })
test('its glow is dark and cool by night, a little brighter towards the moon, pale and blue by day, grey under clouds, and a flash lights it', () => {
  const night = glowAt(own, [0, 1], { x: 1, y: 0 }, 0, calm, bolt), moon = glowAt(own, [-0.47, -0.883], { x: 1, y: 0 }, 0, calm, bolt), day = glowAt(own, [0, 1], { x: 0, y: 1 }, 0, calm, bolt), grey = glowAt(own, [0, -1], { x: 1, y: 0 }, 1, { x: 1, z: 0 }, bolt), lit = glowAt(own, [0, -1], { x: 1, y: 0 }, 1, { x: 1, z: 0.5 }, bolt)
  assert.ok(lum(night) < 0.35 * lum(own) && night[2] > night[0]); assert.ok(lum(moon) > 1.2 * lum(night)); assert.ok(day[2] > day[1] && day[1] > day[0] && lum(day) > lum(own)); assert.ok(Math.max(...grey) < 2.2 * Math.min(...grey)); assert.ok(lum(lit) > 3 * lum(grey)); for (const c of [night, moon, day, grey, lit]) assert.ok(c.every((v) => Number.isFinite(v) && v >= 0))
})
test('a pane looks against its normal, also where the room stands turned, and panes to all sides look nowhere', () => {
  const m = pane(0, -1); assert.deepEqual(lookOf(m).map((v) => Math.round(v) + 0), [0, 1]); m.rotation.y = Math.PI; m.updateMatrixWorld(true); assert.deepEqual(lookOf(m).map((v) => Math.round(v) + 0), [0, -1])
  const both = pane(1, 0); both.geometry.getAttribute('normal').setX(1, -1); assert.deepEqual(lookOf(both), [0, 0])
})
test('the glow in the material follows the hour and comes back', () => {
  const u = uniforms(), x = new THREE.RawShaderMaterial({ uniforms: { uGlow: { value: new THREE.Vector3(...own) } } }), m = pane(0, 1); follow(m, x, u); const now = () => (x.uniforms.uGlow.value as THREE.Vector3).toArray()
  assert.deepEqual(now(), [...own]); u.uHours.value.set(1, 0); assert.ok(lum(now()) < 0.35 * lum(own)); u.uHours.value.set(0, 0); assert.deepEqual(now(), [...own])
})
test('the glass of the last steps shows the sky of the hour and the weather, without disc and stars, and takes no picture but the sky\'s', () => {
  for (const s of ['nightAt(d,0.)', 'dayAt(d,0.)', 'covered(c,d)', 'skyAt(d)']) assert.ok(PANE_FS.includes(s), s); assert.ok(!/moonFace|uMoon\b|h>\.972/.test(PANE_FS)); assert.deepEqual(PANE_FS.match(/uniform sampler\w+ \w+/g), ['uniform samplerCube uSky'])
  const sky = { uSky: { value: null }, uSkyOn: { value: 0 } }, x = paneMaterial(uniforms(), sky); assert.equal(x.uniforms.uSkyOn, sky.uSkyOn); for (const [, name] of PANE_FS.matchAll(/uniform (?:highp )?\w+ (\w+);/g)) assert.ok(name === 'cameraPosition' || name in x.uniforms, name)
})
test('the open sky itself keeps its moon and its stars', () => {
  assert.ok(FS.includes(nightOf(true))); assert.ok(/moonFace\(c,d,m\)/.test(FS) && /h>\.972/.test(FS))
  assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /looks === 'open' \? paneMaterial\(this\.given\(place, name\), this\.e\.sky\.seen\)/)
})
