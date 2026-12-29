import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import * as THREE from 'three'
import { shellsOf } from '../../src/metal/engine/until'
import { FLOORS, PLAN, SHAFT } from '../../src/metal/world/plan'

/* The tests run without the part of React that a page has; the plain building asks for it only by way of the page's state. */
registerHooks({ resolve: (name, at, next) => (name === 'react' ? { url: 'data:text/javascript,export const useSyncExternalStore=()=>undefined', format: 'module', shortCircuit: true } : next(name, at)) })
const { NIGHT, Plain, QUIET, theRough, TUBE_R } = await import('../../src/metal/engine/plain')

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

const SMALL = PLAN.bells.map((b) => b.id), hulls = (plain: InstanceType<typeof Plain>) => SMALL.filter((_, i) => plain.small[i].visible)
test('in the open air the great Bell is here and the small ones are not: all eight shells stand, though the rooms about them are hidden', () => {
  assert.equal(SMALL.length, 8); const { plain } = made(); plain.cover(['chain', 'start', 'causeway']); plain.veil(new Set(SMALL)); assert.deepEqual(hulls(plain), [], 'so they were gone, and the railings hung round nothing')
  const great = { covers: ['chain', 'start', 'causeway'], drawn: true }; plain.shells(shellsOf(SMALL, [great, ...SMALL.map((b) => ({ covers: [b], drawn: false }))])); assert.deepEqual(hulls(plain), SMALL)
  plain.veil(new Set()); plain.veil(new Set(SMALL)); plain.cover(SMALL); assert.deepEqual(hulls(plain), SMALL, 'also where a form is loaded and not drawn'); plain.shells(null); assert.deepEqual(hulls(plain), [], 'indoors as before'); plain.dispose()
})
for (const id of SMALL) test(`the shell of ${id} goes in the picture in which a form of ${id} is drawn, and with no other`, () => {
  const { plain } = made(), forms = (on: readonly string[]) => [{ covers: ['chain'], drawn: true }, ...SMALL.flatMap((b) => [{ covers: [b], drawn: false }, { covers: [b], drawn: on.includes(b) }])]
  plain.shells(shellsOf(SMALL, forms(SMALL.filter((b) => b !== id)))); assert.deepEqual(hulls(plain), [id]); plain.shells(shellsOf(SMALL, forms([id]))); assert.deepEqual(hulls(plain), SMALL.filter((b) => b !== id)); plain.dispose()
})
test('what is drawn is asked after the rooms of this picture are known', () => { const h = readFileSync('src/metal/engine/house.ts', 'utf8'), at = h.indexOf('plain?.shells(this.e.film?.playing || this.outdoors ? shellsOf('); assert.ok(at > h.indexOf('p.root.visible = on && !p.hid')); assert.match(h.slice(at, at + 280), /!\(eye\.y > b\.lip && eye\.y < b\.high && Math\.hypot\(eye\.x - b\.centre\[0\], eye\.z - b\.centre\[1\]\) < BELL \+ 1\)/, 'not from inside'); assert.match(h.slice(at, at + 600), /drawn: s\.state === 'here' && \(p\.root\.visible \|\| !!p\.hid\)/) })
test('a storey that is here takes the whole plain shaft with it, the corners of its square doorways too: they stood in the finished arch as a thin black line', () => {
  const r = theRough(), i = r.of.indexOf('shaft'), l = r.places.subarray(r.from[i] * 9, (r.from[i + 1] ?? r.places.length / 9) * 9); let far = 0; for (let k = 0; k < l.length; k += 3) far = Math.max(far, Math.hypot(l[k], l[k + 2]))
  assert.ok(far > 11.4, `the corners reach ${far}`); assert.ok(TUBE_R > far + 0.01 && TUBE_R < far + 0.05, `${TUBE_R} ${far}`)
})
