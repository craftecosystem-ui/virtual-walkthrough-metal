import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { pairOf, type Cap } from '../../src/metal/engine/caps'
import { lampsOnly, type Beam } from '../../src/metal/engine/beams'
import { ALWAYS, kindOf, kindsAt, roomMaterial, type Cover, type Lighting } from '../../src/metal/engine/metal'
import * as THREE from 'three'
import { airDone, LAYOUT, ringDone } from '../../src/metal/world/plan'

type Kinds = typeof kindOf
const held = { value: null }, names = (d: Record<string, string>) => Object.keys(d).sort().join(' '), RM = { colour: held, normal: held, orm: held, rm: true }
const built = (l: typeof ALWAYS) => new Set(l.map((k) => names(kindOf({ ...RM, cut: k.cut ? 0.5 : 0 }, { uCap2: k.two, uBeam: k.beams || k.few, uFew: k.few })))), ready = built(ALWAYS)
const cover = (o: Partial<Cover>): Cover => ({ ...RM, metres: [1, 1], normalScale: 1, tint: [1, 1, 1], rough: 0.5, metal: 0, f0: 0.04, cut: 0, glow: null, glowAll: null, twoSided: false, ...o })
const every = () => [0, 0.5].flatMap((cut) => [null, [1, 1, 1] as [number, number, number]].flatMap((glow) => [null, [1, 1, 1] as [number, number, number]].flatMap((glowAll) => [false, true].flatMap((twoSided) => [undefined, 1].flatMap((uCap2) => (uCap2 ? [undefined] : [undefined, 1]).map((uBeam) => ({ c: cover({ cut, glow, glowAll, twoSided }), l: { uCap2, uBeam } })))))))
const unready = (kinds: Kinds) => [...new Set(every().map(({ c, l }) => names(kinds(c, l))))].filter((k) => !ready.has(k))

test('six programs serve every room, and all six are built behind the loading page', () => { assert.equal(ready.size, 6); assert.deepEqual(unready(kindOf), []) })
test('the packed rooms need nothing else', () => {
  const at = 'public/rooms/index.json'; if (!fs.existsSync(at)) return
  const { rooms, skins } = JSON.parse(fs.readFileSync(at, 'utf8')) as { rooms: Record<string, { covers?: string[]; skins: Record<string, string>; beams?: Beam[]; captures?: Cap[] }>; skins: Record<string, { cut?: number; files?: Record<string, unknown> }> }, used = new Set<string>(), walked = new Set(LAYOUT.rooms.map((r) => r.id)), lacks: string[] = []
  for (const [id, r] of Object.entries(rooms)) for (const k of Object.values(r.skins)) { const there = built(kindsAt(ringDone('fire') || !(r.covers ?? [id]).some((c) => walked.has(c) || c === 'shaft' || c === 'gong'), airDone() || id === 'outside')), s = skins[k], f = s.files ?? {}, need = names(kindOf({ colour: f.colour ? held : null, normal: f.normal ? held : null, orm: f.rm ? held : null, rm: !!f.rm, cut: s.cut ?? 0 }, { uCap2: pairOf(r.captures ?? []) > 0 || id === 'gong' ? 1 : undefined, uBeam: r.beams?.length ? 1 : undefined, uFew: lampsOnly(r.beams) ? 1 : undefined })); used.add(need); if (!there.has(need)) lacks.push(`${id}: ${need}`) }
  console.log(`${used.size} programs for ${Object.keys(rooms).length} packed rooms`); assert.deepEqual([...new Set(lacks)], [])
})
test('the program of the lowest floor is built up front only when that floor is open', () => {
  assert.equal(built(kindsAt(false)).size, 6); assert.equal(built(kindsAt(true)).size, 7); assert.match(fs.readFileSync('src/metal/engine/ready.ts', 'utf8'), /of kindsAt\(ringDone\('fire'\), airDone\(\)\)/); assert.equal(built(kindsAt(false, true)).size, 8)
})
test('a glowing, a pierced and a plain surface keep their own look in the values', () => {
  const l = Object.fromEntries(['uCap', 'uCapAt', 'uHull', 'uAxis', 'uTurn', 'uFrame'].map((k) => [k, held])) as unknown as Lighting, of = (o: Partial<Cover>) => { const m = roomMaterial({}, l, held, cover(o), held), g = m.uniforms.uGlow.value as THREE.Vector3, c = m.uniforms.uCut.value as THREE.Vector2; return [g.x, c.x, c.y, m.side] }
  assert.deepEqual(of({}), [0, 0, 0, THREE.FrontSide]); assert.deepEqual(of({ glow: [7, 5, 3] }), [7, 0, 1, THREE.FrontSide]); assert.deepEqual(of({ glowAll: [2, 2, 2] }), [2, 0, 0, THREE.FrontSide]); assert.deepEqual(of({ cut: 0.5, glow: [7, 5, 3], twoSided: true }), [0, 0.5, 0, THREE.DoubleSide])
})
test('broken on purpose: a new kind of surface that nobody announced is caught', () => assert.ok(unready((s, l) => ({ ...kindOf(s, l), ...((s as Cover).glow ? { GLOW: '' } : {}) })).length > 0))
test('no surface of a room reads more than 16 pictures, the third panorama counted with them', () => {
  const m = fs.readFileSync('src/metal/engine/metal.ts', 'utf8') + ['polish', 'panes'].map((f) => fs.readFileSync(`src/metal/engine/${f}.ts`, 'utf8').split('export const OPENED')[0]).join(''), names = new Set([...m.matchAll(/uniform (?:highp )?u?sampler\w+ (\w+);/g)].map((q) => q[1])); for (const n of ['uMap', 'uNrm', 'uMR']) names.delete(n)
  assert.ok(names.size <= 16, `${names.size}: ${[...names].join(', ')}`)
})
