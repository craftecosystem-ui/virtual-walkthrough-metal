import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import * as THREE from 'three'
import { FLOORS, SHAFT } from '../../src/metal/world/plan'

/* The tests run without the part of React that a page has; the plain building asks for it only by way of the page's state. */
registerHooks({ resolve: (name, at, next) => (name === 'react' ? { url: 'data:text/javascript,export const useSyncExternalStore=()=>undefined', format: 'module', shortCircuit: true } : next(name, at)) })
const { NIGHT, Plain, QUIET, theRough } = await import('../../src/metal/engine/plain')

const made = () => { const rough = theRough(), plain = new Plain(new THREE.Scene(), { uExpo: { value: 1 } }, rough), all: { name: string; far: number; night: () => number; mesh: THREE.Mesh }[] = []; plain.root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const g = m.geometry; g.computeBoundingBox(); const b = g.boundingBox!; all.push({ name: m.name, far: Math.max(b.max.x, b.max.z), mesh: m, night: () => (m.material as THREE.RawShaderMaterial).uniforms.uNight.value as number }) }); return { plain, all, rough } }
const wall = (l: ReturnType<typeof made>['all']) => l.find((m) => m.name === 'plain gong')!

test('a storey of the shaft that is not here is dark for whoever stands in a finished room, and nothing else turns dark', () => {
  const { plain, all } = made(); plain.storey('mouth', -10.6, 7.9); plain.storey('market', 14.8, 20.5); assert.ok(all.every((m) => m.night() === 0))
  plain.dim(true); const dark = all.filter((m) => m.night() === 1); assert.ok(dark.includes(wall(all))); assert.ok(all.filter((m) => m.name.startsWith('plain ') && m.name !== 'plain gong').every((m) => m.night() === 0)); assert.ok(all.filter((m) => m.name.startsWith('stands ')).every((m) => m.night() === 0))
  plain.dim(false); assert.ok(all.every((m) => m.night() === 0)); plain.dispose()
})
test('it is closed all the same: behind it there is only the sky', () => {
  const { plain, all } = made(); plain.storey('mouth', -10.6, 7.9); const count = () => wall(all).mesh.geometry.getAttribute('position').count, was = count(); plain.dim(true); plain.veil(new Set()); assert.ok(was > 0); assert.equal(count(), was)
  wall(all).mesh.geometry.computeBoundingBox(); const b = wall(all).mesh.geometry.boundingBox!; assert.ok(b.max.y > FLOORS.crown - 1 && b.max.x > SHAFT.r - 0.1); plain.dispose()
})
test('the heights that are here give way before the dark is drawn, and the dark has no lines and no gleam', () => {
  const { plain, all } = made(), s = (wall(all).mesh.material as THREE.RawShaderMaterial).fragmentShader, gone = s.indexOf('discard;'), dark = s.indexOf(`if(uNight>.5){o=give(vec3(${NIGHT.toFixed(4)}/max(uExpo,1e-4)));return;}`), lit = s.indexOf('vec3 n=normalize(cross('); assert.ok(gone > 0 && gone < dark && dark < lit); assert.ok(NIGHT < QUIET / 20); plain.dispose()
})
test('every picture is told anew whether the visitor stands in a finished room, by the rule that hides what is not built', () => {
  const h = readFileSync('src/metal/engine/house.ts', 'utf8'); assert.match(h, /return this\.finished \? \[\.\.\.this\.lacking/); assert.match(h, /plain\?\.veil\(veiled\); this\.e\.plain\?\.dim\(this\.finished\)/); assert.ok(h.indexOf('of this.unbuiltFrom(eye)') < h.indexOf('dim(this.finished)'), 'where one stands is found first')
})
test('the feet are stopped by the same walls as before', () => {
  const { plain, rough } = made(), was = rough.places.slice(); plain.dim(true); assert.deepEqual(rough.places, was); assert.ok(rough.of.includes('shaft')); assert.match(readFileSync('src/metal/engine/engine.ts', 'utf8'), /colliderOf\(/); plain.dispose()
})
