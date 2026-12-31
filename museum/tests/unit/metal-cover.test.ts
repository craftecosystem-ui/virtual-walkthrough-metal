import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { ClampToEdgeWrapping, RepeatWrapping } from 'three'
import { comingOf, MADE, onlyFarther, shareOf } from '../../src/metal/engine/until'
import { smaller, upwards, wrapOf } from '../../src/metal/engine/sharp'
import { coverOf, OFFER, percent, Shown, SLOW, staysOn } from '../../src/metal/engine/cover'
import { facesLeaf } from '../../src/metal/engine/dusk'
import { Pause } from '../../src/metal/engine/pause'
import { Patience } from '../../src/metal/engine/without'
import { ENGLISH, wordsOf } from '../../src/metal/i18n/core'

test('the cover stays until the room is whole, however long that takes, as long as something is still coming', () => {
  for (const ms of [0, 601, SLOW, 10 * SLOW, 1e9]) { assert.equal(coverOf(false, ms).stays, true); assert.deepEqual(coverOf(true, ms), { stays: false, says: false, offers: false, tells: false }) }
  assert.equal(coverOf(false, SLOW - 1).tells, false); assert.equal(coverOf(false, SLOW).tells, true)
  const s = fs.readFileSync('src/metal/ui/session.ts', 'utf8'); assert.doesNotMatch(s, /waited < \d/, 'no time limit of its own lifts the cover')
  assert.match(s, /coverOf\(e\.fitToSee, performance\.now\(\) - dark, e\.coverEnded\(\)\)/)
})
test('while something is waited for on foot the last whole picture stays on the screen, and nothing black takes its place', () => {
  const dark = { shut: 0, fade: 1 }, size = 3048 * 65536 + 1900; assert.ok(staysOn(true, dark, size, size))
  assert.ok(!staysOn(true, { shut: 1, fade: 1 }, size, size), 'whatever is whole is shown at once'); assert.ok(!staysOn(true, { shut: 0, fade: 0 }, size, size), 'under the cover of a jump the old place goes')
  assert.ok(!staysOn(true, dark, 0, size), 'where nothing whole was shown nothing stays'); assert.ok(!staysOn(true, dark, size, size + 1), 'a screen of another size is empty'); assert.ok(!staysOn(false, dark, size, size), 'a photograph is taken anew')
  const s = fs.readFileSync('src/metal/engine/engine.ts', 'utf8'); assert.ok(s.includes('if (!this.stays) this.post.run(to)'), 'the screen itself is not touched'); assert.ok(s.includes("if (next === 'clear') { this.gl.setRenderTarget(null); this.gl.setClearColor(0x000000, 1); this.gl.clear() }") && s.split('this.gl.clear()').length === 3, 'and it is made black in that one case alone'); assert.equal(s.split('this.post.shut = 1 ').length, 2, 'after it the next picture is light at once'); assert.doesNotMatch(s, /this\.post\.shut \+/, 'nothing rises out of the dark')
})
test('the picture that stays outlasts every picture of a long wait, those drawn behind it and those between', () => {
  const size = 7, screen = new Shown(), rest = new Pause(), seen: string[] = []; let on = 'nothing', drawn = 0
  /* the engine's loop, sixty pictures a second: `lack` seconds from 1 on something is waited for */
  const walk = (lack: number, seconds: number, fade = 1, wide = (_: number) => size) => { on = 'nothing'; drawn = 0; seen.length = 0; for (let i = 0; i < seconds * 60; i++) {
    const t = i / 60, waits = t >= 1 && t < 1 + lack, post = { shut: waits ? 0 : 1, fade: waits ? fade : 1 }, dark = post.shut * post.fade <= 0
    if (!dark) rest.up(); const next = screen.next(true, post, wide(t), dark, dark && rest.due(t * 1000)); if (next === 'clear') on = 'black'; if (next === 'draw') { if (!screen.stays) on = post.shut * post.fade > 0.99 ? 'whole' : post.shut * post.fade > 0 ? 'dim' : 'black'; if (dark) { drawn++; rest.drew(t * 1000) } screen.drew(post.shut * post.fade, wide(t)) } seen.push(on) } }
  walk(6, 9); assert.deepEqual([...new Set(seen)], ['whole'], 'never black and never half light'); assert.ok(drawn >= 5, `${drawn} drawn behind it`)
  walk(6, 9, 0); assert.ok(seen.includes('black'), 'under the cover of a jump the old place goes'); assert.equal(seen.at(-1), 'whole')
  walk(6, 9, 1, (t) => (t < 3 ? 7 : 8)); assert.ok(seen.slice(70, 170).every((s) => s === 'whole') && seen[200] === 'black', 'an empty screen of another size is no picture')
})
test('once nothing more comes the cover lifts: nobody waits in the dark for ever', () => {
  const p = new Patience(); let t = 0; while (coverOf(false, t, p.ended(true, 'bronze', 0.4, 0, t)).stays) { t += 1000; assert.ok(t < 60000, 'waits for ever') }
  assert.equal(t, 31000); assert.deepEqual(coverOf(false, 1e6, true), { stays: false, says: false, offers: false, tells: false })
})
test('a work that comes late grows out of what stands behind it, and is afterwards as it always was', async () => {
  const THREE = await import('three'), { appear } = await import('../../src/metal/engine/appear'), stuff = new THREE.RawShaderMaterial(), glass = new THREE.RawShaderMaterial({ transparent: true }), g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(), stuff), new THREE.Mesh(new THREE.BoxGeometry(), glass))
  const of = (m: InstanceType<typeof THREE.Material>) => [m.transparent, m.blending, m.blendSrc, m.blendDst, m.blendAlpha, m.version], was = of(stuff), clear = of(glass)
  appear(g, 0); assert.equal(stuff.blendAlpha, 0); assert.equal(stuff.transparent, true); appear(g, 0.5); assert.equal(stuff.blendAlpha, 0.5); assert.equal(stuff.version, was[5], 'no program is built anew'); assert.deepEqual(of(glass), clear); appear(g, 1); assert.deepEqual(of(stuff), was)
})
test('a work that comes late grows out of what stands behind it, and is afterwards as it always was', async () => {
  const THREE = await import('three'), { appear } = await import('../../src/metal/engine/appear'), stuff = new THREE.RawShaderMaterial(), glass = new THREE.RawShaderMaterial({ transparent: true }), g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(), stuff), new THREE.Mesh(new THREE.BoxGeometry(), glass))
  const of = (m: InstanceType<typeof THREE.Material>) => [m.transparent, m.blending, m.blendSrc, m.blendDst, m.blendAlpha, m.version], was = of(stuff), clear = of(glass)
  appear(g, 0); assert.equal(stuff.blendAlpha, 0); assert.equal(stuff.transparent, true); appear(g, 0.5); assert.equal(stuff.blendAlpha, 0.5); assert.equal(stuff.version, was[5], 'no program is built anew'); assert.deepEqual(of(glass), clear); appear(g, 1); assert.deepEqual(of(stuff), was)
})
test('a room that is not whole is never said to be all here', () => { assert.equal(percent(1), 99); assert.equal(percent(0.424), 42); assert.equal(percent(-1), 0) })
test('the share counts shapes first, then pictures', () => {
  assert.equal(shareOf({ files: 3, got: 0, pictures: 0, held: 0 }), 0); assert.ok(shareOf({ files: 3, got: 2, pictures: 0, held: 0 }) < shareOf({ files: 3, got: 3, pictures: 40, held: 0 }) + 1e-9)
  assert.ok(shareOf({ files: 3, got: 3, pictures: 40, held: 20 }) < shareOf({ files: 3, got: 3, pictures: 40, held: 40 })); assert.equal(shareOf({ files: 3, got: 3, pictures: 40, held: 40 }), 1)
})
test('the number goes on with every byte: what is here of the files on their way counts too, and never more than the file itself', () => {
  const r = { files: 2, got: 1, pictures: 10, held: 4 }, was = shareOf(r); let last = was; for (const k of [0.1, 0.5, 0.9]) { const now = shareOf({ ...r, coming: k }); assert.ok(now > last); last = now } assert.ok(last < shareOf({ ...r, got: 2 }))
  last = was; for (const k of [0.3, 2.5, 5.9]) { const now = shareOf({ ...r, drawing: k }); assert.ok(now > last); last = now } assert.ok(last < shareOf({ ...r, held: 10 })); assert.equal(shareOf({ files: 2, got: 2, coming: 0.4, pictures: 3, held: 3, drawing: 1 }), 1)
})
test('one may go in without waiting after some seconds, long before the way back is offered, and only while there is something to wait for', () => {
  assert.ok(OFFER < SLOW); assert.equal(coverOf(false, OFFER - 1).offers, false); assert.equal(coverOf(false, OFFER).offers, true); assert.equal(coverOf(true, OFFER).offers, false)
})
test('whoever is set down before a closed leaf and looks at it sees boards; beside it, behind it, far off or on another storey nobody does', () => {
  const way = { at: [-4, 24] as [number, number], out: [-1, 0] as [number, number] }, west = (270 * Math.PI) / 180, p = { x: -0.6, y: 0, z: 24.3 }; assert.ok(facesLeaf(way, 0, p, west))
  assert.ok(!facesLeaf(way, 0, p, west + Math.PI), 'he looks the other way'); assert.ok(!facesLeaf(way, 0, { ...p, x: -6 }, west), 'he is through'); assert.ok(!facesLeaf(way, 0, { ...p, x: 8 }, west)); assert.ok(!facesLeaf(way, 8, p, west))
})
test('a skin that stands only in a farther step is measured there, once, and no other is', () => {
  // the gratings of the Fire: bars of iron near by, one sheet with a picture of bars from five metres on
  const of = (x: string) => x.split(':')[0], near = ['bars:0', 'plate:0'], middle = ['grid:1', 'grid:2', 'plate:1'], far = ['grid:3', 'flames:3']
  assert.deepEqual(onlyFarther([near, middle, far], 0, of), ['grid:1', 'grid:2', 'flames:3']); assert.deepEqual(onlyFarther([near], 0, of), []); assert.deepEqual(onlyFarther([far, near], 1, of), far)
})
test('every skin repeats, whose coordinates may leave 0 to 1, and no light or panorama does', () => {
  assert.equal(wrapOf('skin'), RepeatWrapping); assert.equal(wrapOf('light'), ClampToEdgeWrapping); assert.equal(wrapOf('cap'), ClampToEdgeWrapping); assert.equal(upwards('skin', false), RepeatWrapping); assert.equal(upwards('skin', true), ClampToEdgeWrapping); assert.equal(upwards('light', false), ClampToEdgeWrapping)
  assert.match(fs.readFileSync('src/metal/engine/light.ts', 'utf8'), /t\.wrapS = wrapOf\(p\.kind\); t\.wrapT = upwards\(p\.kind, p\.once\)/, 'both ways a picture comes go through this one line')
})
test('only a machine that cannot take the small files gets the next smaller step, and only on Low and Medium', () => {
  for (const tier of ['low', 'medium']) { assert.equal(smaller(tier, false), 1); assert.equal(smaller(tier, true), 0) }
  for (const tier of ['high', 'ultra']) { assert.equal(smaller(tier, false), 0); assert.equal(smaller(tier, true), 0) }
})
test('what the cover says is there in every language of the museum', async () => {
  for (const l of ['en', 'hi', 'bn'] as const) { const w = (await wordsOf(l)) as unknown as { ui: Record<string, string> }; for (const k of ['room.share', 'room.back', 'room.entrance']) { const s = JSON.stringify(w).includes(`"${k}"`); assert.ok(s, `${l} ${k}`) } }
  assert.ok(ENGLISH)
})
test('the card goes on while a room whose files are all here is made ready, and never goes back', () => {
  const l = [comingOf(0.33, 0), comingOf(0.33, MADE.lamps), comingOf(0.33, MADE.dressed), comingOf(0.7, MADE.dressed), ...Array.from({ length: 20 }, (_, i) => comingOf(1, MADE.dressed + ((1 - MADE.dressed) * i) / 19))].map(percent)
  for (let i = 1; i < l.length; i++) assert.ok(l[i] >= l[i - 1], `${l}`); assert.ok(new Set(l.slice(4)).size > 12, `it has to be seen that it moves: ${l}`); assert.ok(l[4] <= 85)
})
test('the percentage never goes back within one wait', () => { assert.equal(percent(0.4, 66), 66); assert.equal(percent(0.7, 66), 70); assert.equal(percent(0.4, null), 40); assert.equal(percent(1, 66), 99) })
