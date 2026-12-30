import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { House } from '../../src/metal/engine/house'
import { MOUTHS, byTheStairs, enclosed, firstIn, grounded, inward } from '../../src/metal/engine/inward'
import { look } from '../../src/metal/engine/sight'
import { set } from '../../src/metal/engine/state'
import * as P from '../../src/metal/world/plan'
import type { Seen } from '../../src/metal/world/sight'

/* The walk from the entrance over the Chain into the hall, with the rooms as they are packed: a flight of stairs together with the landing at its foot, and the shaft in storeys, each with a light form. */
interface Part { id: string; state: string; far?: Part; box: THREE.Box3; since?: number; seen?: number }
interface Inside { there(z: P.ZoneId, s: Seen | null, all?: boolean, tube?: boolean): boolean; awaits(z: P.ZoneId, s: Seen | null, all?: boolean, tube?: boolean): string[]; stream(z: readonly P.ZoneId[], s: Seen | null): void }
const HOME = new Map(P.LAYOUT.rooms.map((r) => [r.id as string, r.zone as string])), EIGHT = P.PLAN.bells.map((b) => b.id as string)
const PACKED: [string, string[]][] = [['outside', ['causeway', 'gate', 'chain', 'start', 'stair-west', 'stair-east']], ['crossings', [0, 1, 2, 3, 4, 5, 6, 7].map((k) => `cross-${k}`)], ...EIGHT.map((id): [string, string[]] => [id, [id]]), ['round', ['round']], ['gong', ['gong']], ...['fire', 'house', 'market', 'field', 'voice', 'body', 'sky', 'lamp'].map((f): [string, string[]] => [f, ['hall-north', 'hall-south', 'east', 'west'].map((q) => `${f}-${q}`)]), ['lip', ['lip-east', 'lip-west', 'span-north', 'span-south', 'landing-west', 'landing-east']], ['crown', ['crown']], ['last-steps', ['lamp-up-east', 'lamp-up-east-high', 'crown-south']], ...['mouth', 'fire', 'house', 'market', 'field', 'voice', 'body', 'sky'].flatMap((f): [string, string[]][] => [[`${f}-up-west`, [`${f}-up-west`, `${f}-south`]], [`${f}-up-east`, [`${f}-up-east`, `${f}-north`]]])]
const STOREYS: [string, number, number][] = [['fire', -8.99, -7.99], ['mouth', -10.63, 7.89], ['house', 7.89, 15.09], ['market', 14.78, 20.49], ['field', 20.18, 29.49]], ALL: typeof STOREYS = [...STOREYS, ['voice', 29.18, 40.29], ['body', 39.78, 45.84], ['sky', 45.69, 55.44], ['lamp', 54.69, 64.8]]
const museum = (storeys = STOREYS) => {
  const l: Part[] = [], begun: string[] = [], e = { hidden: false, unseen: false, tier: 'low', plain: { cover: () => {} }, camera: new THREE.PerspectiveCamera(60, 16 / 9), post: { fade: 1 } }
  const one = (id: string, covers: string[], box: THREE.Box3, far?: Part) => { const s = { id, far, state: 'away', seen: 0, info: { covers, glb: `/rooms/${id}.glb`, ...(EIGHT.includes(id) && { outer: { accepted: true } }) }, freed: 0, lost: -1e9, got: 0, solid: 0, pictures: [], box, places: [{ zones: new Set(covers.map((c) => (c === 'shaft' ? 'gong' : HOME.get(c)))), covers: far ? [] : covers, root: new THREE.Group(), light: { uFrame: { value: new THREE.Matrix4() } } }] } as unknown as Part; l.push(s); return s }
  for (const [id, covers] of PACKED) { const at = P.LAYOUT.rooms.filter((r) => covers.includes(r.id)); assert.equal(at.length, covers.length, id); const s = one(id, covers, new THREE.Box3()); if (EIGHT.includes(id) || id === 'crossings') one(`${id}-far`, covers, s.box, s).state = 'here' }
  for (const [id, low, high] of storeys) { const box = new THREE.Box3(new THREE.Vector3(-11, low, -11), new THREE.Vector3(11, high, 11)), s = one(`shaft-${id}`, ['shaft'], box); one(`shaft-${id}-far`, ['shaft'], box, s) }
  const h = Object.create(House.prototype) as Inside; Object.assign(h, { doors: { asks: '', before: () => null, bell: () => true, shut: () => false }, raw: new Set(), suites: l, e, awaited: new Map(), calls: 0, going: new THREE.Vector3(), pictures: { stream: () => {}, trim: () => {}, weight: 0 }, next: { want: () => {} }, way: null, goal: null, bring: (s: Part) => { begun.push(s.id); s.state = 'coming'; s.since = performance.now() } })
  for (const [k, v] of [['held', 1e9], ['most', 3e9], ['small', false]] as const) Object.defineProperty(h, k, { value: v, configurable: true }); Object.defineProperty(h, 'count', { get: () => l.filter((s) => s.state === 'coming').length })
  const by = (id: string) => l.find((q) => q.id === id)!; by('outside').state = 'here'
  const at = (x: number, z: number) => { const zone = P.zoneIn(x, 1, z) as P.ZoneId, eye = { x, y: P.EYE, z }; set({ zone }); e.camera.position.set(x, P.EYE, z); return { zone, sight: look(eye) } }
  return { h, e, l, begun, by, at }
}

test('in the small room before the hall nobody is put into the dark for the landings of the storeys over it, only for that room itself', () => {
  P.dockFor(0, 0, 19.6)
  for (const [s, mouth, own] of [[1, 'mouth-south', 'mouth-up-west'], [-1, 'mouth-north', 'mouth-up-east']] as const) for (const z of [25.9, 25.5, 24, 23.5, 22.5]) {
    const m = museum(), { zone, sight } = m.at(0, s * z); m.by('crossings').state = 'here'; assert.equal(zone, 'treasury', `${z}`); assert.deepEqual(m.h.awaits(zone, sight), [own], `${mouth} ${z}`); m.by(own).state = 'here'; assert.ok(m.h.there(zone, sight))
  }
})
test('a cover over an arrival there waits for that room alone until its leaves are here, and for all in sight where none is closed; where nothing closes one room against the other one waits for all in sight', () => {
  const m = museum(), { zone, sight } = m.at(0, 25.5); m.e.hidden = m.e.unseen = true; assert.deepEqual(m.h.awaits(zone, sight, false, true), ['mouth-up-west']); m.by('mouth-up-west').state = 'here'; assert.ok(m.h.awaits(zone, sight, false, true).length > 1)
  assert.deepEqual(grounded('treasury', () => ['mouth-south', 'round']), ['mouth-south', 'round']); for (const l of [['cross-4'], ['cross-4', 'mouth-south']]) assert.equal(grounded('round', () => l), null, 'from a bridge the hall is seen under the great bell'); assert.equal(grounded('treasury', () => ['cross-4']), null, 'where the plan cannot tell the room, all in sight counts'); for (const z of ['chain', 'bazaar', 'hold', 'gong']) assert.equal(grounded(z, () => ['chain']), null, z)
})
test('on the way over the Chain the small room, the hall, the gong and the light forms of the storeys over them come first, two at a time, beside one other room', () => {
  P.dockFor(0, 0, 19.6); const m = museum(), { zone, sight } = m.at(0, 100); assert.equal(zone, 'chain')
  const coming = () => m.l.filter((s) => s.state === 'coming').map((s) => s.id), inner = (id: string) => /^(mouth-up-west|round|gong|shaft-mouth|shaft-.*-far)$/.test(id)
  for (let i = 0; i < 4000 && m.begun.filter(inner).length < 9; i++) { m.h.stream(P.SEES[zone], sight); assert.ok(coming().filter(inner).length <= 2 && coming().filter((id) => !inner(id)).length <= 1, coming().join(' ')); if (i % 90 === 89) { const s = m.l.find((q) => q.state === 'coming' && (inner(q.id) || q.id === 'crossings')); if (s) s.state = 'here' } }
  assert.deepEqual(m.begun.filter(inner), ['mouth-up-west', 'round', 'gong', 'shaft-mouth-far', 'shaft-house-far', 'shaft-market-far', 'shaft-field-far', 'shaft-fire-far', 'shaft-mouth'].sort((a, b) => m.begun.indexOf(a) - m.begun.indexOf(b))); assert.deepEqual(m.begun.filter(inner).slice(0, 3), ['mouth-up-west', 'round', 'gong']); assert.ok(m.begun.indexOf('shaft-house-far') < m.begun.indexOf('shaft-market-far')); assert.equal(m.begun.filter(inner).at(-1), 'shaft-mouth'); assert.ok(!m.begun.some((id) => /^shaft-(house|market|field)$/.test(id)), 'the others not before the door')
})
test('nothing of this holds on the bridges far from the doors of the hall, in a bell or on another storey', () => {
  assert.deepEqual(MOUTHS.map((q) => q.id).sort(), ['mouth-north', 'mouth-south']); const eye = (x: number, z: number, y: number = P.EYE) => ({ x, y, z })
  assert.equal(inward('chain', eye(0, 100)), 'mouth-south'); assert.equal(inward('round', eye(0, 30)), 'mouth-south'); assert.equal(inward('round', eye(0, -19)), 'mouth-north'); assert.equal(inward('treasury', eye(0, 24)), 'mouth-south')
  assert.equal(inward('round', eye(20.78, 18.63)), null, 'before Gold'); assert.equal(inward('copper', eye(-30, 30)), null); assert.equal(inward('treasury', eye(0, 24, 17)), null); assert.equal(inward('gong', eye(0, 3)), 'mouth-south'); assert.equal(inward('gong', eye(0, 3, 17)), null); assert.equal(inward('link', eye(0, 150)), null)
  assert.equal(firstIn(null, ['round'], null), null); assert.equal(firstIn('mouth-south', ['copper'], null), null); assert.equal(firstIn('mouth-south', ['mouth-up-east', 'mouth-north'], null), null)
})
test('whoever steps onto the gong in the hall stands in no dark: the light form of a storey is enough while the storey itself comes, that round the visitor too, but not under a cover', () => {
  P.dockFor(0, 0, 19.6); const m = museum(), { zone, sight } = m.at(0, 9.5); assert.equal(zone, 'gong'); for (const s of m.l) if (!/^shaft-/.test(s.id) || s.far) s.state = 'here'
  assert.ok(m.h.there(zone, sight)); m.by('shaft-mouth').state = 'here'; m.by('shaft-house-far').state = 'away'; assert.deepEqual(m.h.awaits(zone, sight), ['shaft-house'], 'neither form of it')
  m.by('shaft-house-far').state = 'here'; m.e.hidden = m.e.unseen = true; assert.ok(m.h.awaits(zone, sight, true, true).includes('shaft-house'))
})
test('from the door of the hall on the storeys over it come themselves, two at a time, from below', () => {
  P.dockFor(0, 0, 19.6); const m = museum(), { zone, sight } = m.at(0, 19.6); for (const s of m.l) if (!/^shaft-(house|market|field)$/.test(s.id)) s.state = 'here'
  for (let i = 0; i < 400; i++) m.h.stream(P.SEES[zone], sight); assert.deepEqual(m.begun, ['shaft-house', 'shaft-market']); m.by('shaft-house').state = 'here'; for (let i = 0; i < 400; i++) m.h.stream(P.SEES[zone], sight); assert.deepEqual(m.begun, ['shaft-house', 'shaft-market', 'shaft-field'])
})
/** Here a bridge begins without a door between: it belongs to the room. */
const BRIDGED = P.PLAN.links.flatMap(([a, b]) => (/^span-/.test(a) ? [b] : []))
test('at every door of the museum, on both sides of it, the view waits on foot for the rooms one stands in and for no other; on the gong for the storey round it and what has no form at all', () => {
  const home = (id: string) => P.LAYOUT.rooms.find((r) => r.id === id)?.zone as string, open = new Set(['link', 'chain', 'cymbals', 'carillon', 'bazaar', 'hold']); let places = 0, spared = 0
  for (const d of P.LAYOUT.doors) for (const floor of new Set(d.y ? [Math.min(...d.y), Math.max(...d.y)] : [P.PLAN.rooms.find((r) => r.id === d.a)?.y ?? 0])) for (const side of [-1.5, -0.4, 0.4, 1.5]) {
    const l = Math.hypot(d.q[0] - d.p[0], d.q[1] - d.p[1]) || 1, x = (d.p[0] + d.q[0]) / 2 + ((d.q[0] - d.p[0]) / l) * side, z = (d.p[1] + d.q[1]) / 2 + ((d.q[1] - d.p[1]) / l) * side, y = Math.abs(P.groundY(x, z, floor) - floor) > 2 ? floor : P.groundY(x, z, floor); P.dockFor(x, y, z)
    const zone = P.zoneIn(x, y + 1, z) as P.ZoneId, eye = { x, y: y + P.EYE, z }, sight = look(eye); if (!sight || open.has(zone)) continue; const m = museum(); set({ zone }); m.e.camera.position.set(eye.x, eye.y, eye.z); const on = P.SIGHT.standing(eye), covers = (id: string) => PACKED.find(([q]) => q === id)?.[1] ?? [], name = `${d.a} > ${d.b} ${side}`
    if (zone === 'gong') { for (const s of m.l) if (s.far) s.state = 'here'; m.by('gong').state = m.by('round').state = 'here'; const left = m.h.awaits(zone, sight); assert.ok(left.length <= 2 && left.every((id) => { const q = STOREYS.find(([n]) => id === `shaft-${n}`); return q && q[1] <= y + 0.5 && q[2] > y + 0.5 }), `${name}: ${left}`); places++; continue }
    if (!on.some((id) => home(id) === zone) || (zone === 'round' && on.some((id) => id.startsWith('cross-')))) continue; const waited = m.h.awaits(zone, sight).filter((id) => !id.endsWith('-far')); assert.deepEqual(waited.filter((id) => !covers(id).some((c) => on.includes(c)) && !(BRIDGED.some((q) => on.includes(q)) && ['lip', 'outside'].includes(id))), [], `${name}, in ${on}`); places++
    m.e.hidden = m.e.unseen = true; if (m.h.awaits(zone, sight, false, true).length > waited.length) spared++
  }
  assert.ok(places > 300, `${places}`); assert.ok(spared > 60, `${spared}`)
})
test('from every flight and landing where a bridge or the lip is seen through a door, the wall of the great bell is seen too: it is drawn with the open air, and without it the sky stood there', () => {
  let places = 0; for (let y = 1; y < 60; y += 0.8) for (let a = 0; a < 360; a += 4) { const x = 24 * Math.sin((a * Math.PI) / 180), z = -24 * Math.cos((a * Math.PI) / 180), f = P.groundY(x, z, y); if (Math.abs(f - y) > 0.8) continue
    const s = look({ x, y: f + P.EYE, z }); if (!s || ![...s.rooms].some((id) => /^(span|lip|cross)-/.test(id))) continue; assert.ok(s.rooms.has('chain'), `${x.toFixed(1)} ${f.toFixed(1)} ${z.toFixed(1)}: ${[...s.rooms]}`); places++ }
  assert.ok(places > 100, `${places}`)
})
test('on a flight the light forms of the storeys next to it are asked for beside the room that is coming, before the landing where one looks into the shaft', () => {
  let places = 0; for (const [f, floor] of [['mouth', 8.6], ['house', 15.4], ['market', 20.8], ['field', 29.8], ['voice', 40.4], ['body', 46.4], ['sky', 56]] as const) for (const id of [`${f}-up-east`, `${f}-up-west`]) {
    const line = P.LAYOUT.rooms.find((r) => r.id === id)!.line!, p = line.filter((q) => q.y < floor - 2.5).sort((a, b) => b.y - a.y)[0], eye = { x: p.x, y: p.y + P.EYE, z: p.z }, zone = P.zoneIn(p.x, p.y + 1, p.z) as P.ZoneId, sight = look(eye)!; assert.ok(!sight.rooms.has('shaft'), id)
    const m = museum(ALL); set({ zone }); m.e.camera.position.set(eye.x, eye.y, eye.z); m.by('bidri').state = 'coming'; for (let k = 0; k < 90; k++) { m.h.stream(sight.zones, sight); if (k % 30 === 29) for (const s of m.l) if (s.far && s.state === 'coming') s.state = 'here' }
    const next = ALL.find(([, low, high]) => low <= floor + 0.5 && high > floor + 0.5)![0]; assert.ok(m.begun.includes(`shaft-${next}-far`), `${id} at ${p.y.toFixed(1)}: ${m.begun}`); assert.ok(!m.begun.includes(`shaft-${next}`), 'the storey itself waits until it is seen'); places++
  }
  assert.ok(places === 14, `${places}`); const s = { low: 29, top: 40, light: true }; assert.equal(byTheStairs('treasury', 25, s), 14); assert.equal(byTheStairs('treasury', 35, s), 10); for (const q of [byTheStairs('treasury', 12, s), byTheStairs('round', 35, s), byTheStairs('treasury', 1.6, s), byTheStairs('treasury', 35, { ...s, light: false })]) assert.equal(q, null)
})
test('in the doorway from the small room before the hall to a bridge that is not here nobody stands over the open sky', () => {
  const m = museum(), eye = { x: 0, y: P.EYE, z: -25.5 }, zone = P.zoneIn(0, 1, -25.5) as P.ZoneId, sight = look(eye); set({ zone }); m.e.camera.position.set(eye.x, eye.y, eye.z); m.by('mouth-up-east').state = 'here'
  const waits = () => m.h.awaits(zone, sight), light = m.by('crossings-far')
  assert.ok(P.SIGHT.standing(eye).includes('cross-0')); for (const s of ['away', 'coming']) { light.state = s; assert.deepEqual(waits(), ['crossings'], `its light form ${s}`); assert.equal(m.h.there(zone, sight), false) }
  light.state = 'here'; assert.deepEqual(waits(), [], 'its light form has the floor too'); assert.equal(m.h.there(zone, sight), true); light.state = 'away'; m.by('crossings').state = 'here'; assert.deepEqual(waits(), [])
})
test('whoever stands on the gong before anything of the shaft is here gets the light forms first, and then waits for no storey any more', () => {
  P.dockFor(0, 0, 7.6); const m = museum(ALL), eye = { x: 0, y: P.EYE + 0.2, z: 7.6 }, zone = P.zoneIn(0, 1, 7.6) as P.ZoneId, sight = look(eye); assert.equal(zone, 'gong'); set({ zone }); m.e.camera.position.set(eye.x, eye.y, eye.z)
  const cold = m.h.awaits(zone, sight); assert.ok(cold.every((id) => id === 'gong' || id === 'round' || (id.startsWith('shaft-') && !id.endsWith('-far'))), `${cold}`); for (const s of m.l) if (s.far) s.state = 'here'; assert.deepEqual(m.h.awaits(zone, sight).filter((id) => id !== 'gong' && id !== 'round'), []); for (const s of m.l) if (s.far) s.state = 'away'
  for (let k = 0; k < 3000 && !m.h.there(zone, sight); k++) { m.h.stream(P.SEES[zone], sight); if (k % 30 === 29) { const id = m.begun.find((q) => m.by(q).state === 'coming'); if (id) m.by(id).state = 'here' } }
  const near = m.begun.filter((id) => id.startsWith('shaft-') && !id.endsWith('-far')), light = m.begun.filter((id) => id.startsWith('shaft-') && id.endsWith('-far')); assert.ok(m.h.there(zone, sight)); assert.ok(light.length >= 7, `${light}`); assert.ok(near.every((id) => m.begun.indexOf(id) > m.begun.lastIndexOf(light.at(-1)!) || id === 'shaft-mouth'), m.begun.join(' '))
})
test('on a flight no storey of the shaft begins while the light form of a bell is on its way: the bell is seen first', () => {
  const line = P.LAYOUT.rooms.find((r) => r.id === 'house-up-west')!.line!, p = line.filter((q) => q.y < 13).sort((a, b) => b.y - a.y)[0], eye = { x: p.x, y: p.y + P.EYE, z: p.z }, zone = P.zoneIn(p.x, p.y + 1, p.z) as P.ZoneId, sight = look(eye)!
  const m = museum(ALL); set({ zone }); m.e.camera.position.set(eye.x, eye.y, eye.z); m.by('iron-far').state = 'coming'; const storeys = () => m.begun.filter((id) => /^shaft-.*-far$/.test(id)); for (let k = 0; k < 120; k++) m.h.stream(sight.zones, sight); assert.deepEqual(storeys(), [])
  for (let k = 0; k < 300; k++) { m.h.stream(sight.zones, sight); if (k % 30 === 29) for (const s of m.l) if (s.far && s.state === 'coming') s.state = 'here' } assert.ok(storeys().length > 0, `${m.begun}`)
})
test('the bridge in whose doorway the visitor stands begins at once, beside two rooms that are still coming', () => {
  const m = museum(), eye = { x: 0, y: P.EYE, z: -25.5 }, zone = P.zoneIn(0, 1, -25.5) as P.ZoneId, sight = look(eye); set({ zone }); m.e.camera.position.set(eye.x, eye.y, eye.z); for (const id of ['mouth-up-east', 'fire-up-east']) m.by(id).state = 'here'; for (const id of ['copper', 'thread']) m.by(id).state = 'coming'
  for (let k = 0; k < 60 && !m.begun.includes('crossings'); k++) m.h.stream(P.SEES[zone], sight); assert.ok(m.begun.includes('crossings'), `${m.begun}`); assert.ok(m.begun.filter((id) => !id.endsWith('-far') && !['round', 'gong', 'mouth-up-east'].includes(id)).indexOf('crossings') === 0, `${m.begun}`)
})
test('between the walls of a flight nobody is put into the dark for a bell outside; near a door to the bridges one still waits for it', () => {
  const at = (id: string, x: number, z: number, y: number) => { const m = museum(ALL), foot = P.groundY(x, z, y), eye = { x, y: foot + P.EYE, z }, zone = P.zoneIn(x, foot + 1, z) as P.ZoneId, sight = look(eye); assert.deepEqual(P.SIGHT.standing(eye), [id]); set({ zone }); m.e.camera.position.set(eye.x, eye.y, eye.z); const b = P.PLAN.bells.find((q) => q.id === 'iron')!; m.e.camera.lookAt(b.centre[0], eye.y, b.centre[1]); m.e.camera.updateMatrixWorld(); for (const s of m.l) s.state = s.far ? 'away' : 'here'; m.by('iron').state = 'coming'; return m.h.awaits(zone, sight) }
  assert.deepEqual(at('house-up-west', -23.35, 5, 13), []); assert.deepEqual(at('house-up-west', -20.3, -12.7, 17), []); assert.ok(at('mouth-north', 0, -24.2, 0).includes('iron-far'))
  let hidden = 0, open = 0; for (const r of P.LAYOUT.rooms.filter((q) => /-up-(east|west)$/.test(q.id))) for (const q of r.line!) { const eye = { x: q.x, y: q.y + P.EYE, z: q.z }; if (enclosed([r.id], eye)) hidden++; else open++
    /* the line to each door is really cut by the inner wall where the rule says so */ if (enclosed([r.id], eye)) for (const [dx, z] of [[0, -25.4], [0, 25.4], [-1.2, -25.4], [1.2, -25.4], [-1.2, 25.4], [1.2, 25.4]]) { if (Math.abs(q.y - 15.4) > 6.5 && Math.abs(q.y) > 6.5) continue; const n = 200; let least = 99; for (let k = 0; k <= n; k++) least = Math.min(least, Math.hypot(q.x + (dx - q.x) * (k / n), q.z + (z - q.z) * (k / n))); const inner = Math.min(...(r.shape as unknown as { p: [number, number][] }).p.map(([x, z2]) => Math.hypot(x, z2) + (Math.hypot(x - q.x, z2 - q.z) > 3 ? 9 : 0))); assert.ok(least < inner, `${r.id} ${q.x} ${q.z}: ${least} ${inner}`) } }
  assert.ok(hidden > 20 && open > 20, `${hidden} ${open}`)
})
test('while the hall ahead is lacking no room out of the way begins, and in the dark nothing but what the view waits for; when the hall is there the others come', () => {
  P.dockFor(0, 0, 19.6); const m = museum(ALL), { zone, sight } = m.at(0, 100), hall = /^(crossings|mouth-up-west|round|gong|shaft-.*)$/; for (let k = 0; k < 1200; k++) m.h.stream(P.SEES[zone], sight); assert.deepEqual(m.begun.filter((id) => !hall.test(id)), []); assert.equal(m.begun[0], 'crossings')
  for (const s of m.l) if (hall.test(s.id)) s.state = 'here'; for (let k = 0; k < 1200; k++) m.h.stream(P.SEES[zone], sight); assert.ok(m.begun.some((id) => !hall.test(id)), `${m.begun}`)
  const d = museum(ALL), q = d.at(0, 30); assert.equal(q.zone, 'round'); Object.assign(d.e, { hidden: true, unseen: true }); Object.assign(d.e.post, { shut: 0 }); for (let k = 0; k < 1200; k++) d.h.stream(P.SEES[q.zone], q.sight); const waited = d.h.awaits(q.zone, q.sight); assert.ok(waited.includes('round')); assert.deepEqual(d.begun.filter((id) => !hall.test(id) && !waited.includes(id) && !id.endsWith('-far')), [], `${d.begun}`)
})
test('from an empty museum the way in never stands still: the light forms of the open air come, then the bridge, the small room, the gong and the hall', () => {
  P.dockFor(0, 0, 19.6); const m = museum(ALL), { zone, sight } = m.at(0, 100), hall = ['crossings', 'mouth-up-west', 'round', 'gong']; for (const s of m.l) if (s.id !== 'outside') s.state = 'away'
  for (let n = 0; n < 60 && hall.some((id) => m.by(id).state !== 'here'); n++) { for (let k = 0; k < 60; k++) m.h.stream(P.SEES[zone], sight); assert.ok(m.l.some((s) => s.state === 'coming'), `nothing is on its way after ${m.begun}`); m.l.find((s) => s.state === 'coming')!.state = 'here' }
  const near = m.begun.filter((id) => !id.endsWith('-far')); assert.deepEqual(near.slice(0, 4).sort(), [...hall].sort(), `${m.begun}`); assert.equal(near[0], 'crossings')
})
test('in the dark on the gong the light forms of the storeys come and end it, and no storey itself is waited for or begun before them', () => {
  P.dockFor(0, 0, 19.6); const m = museum(ALL), { zone, sight } = m.at(0, 5); assert.equal(zone, 'gong'); for (const id of ['round', 'gong', 'crossings', 'mouth-up-west', 'mouth-up-east']) m.by(id).state = 'here'; assert.ok(!m.h.there(zone, sight)); Object.assign(m.e, { hidden: true, unseen: true }); Object.assign(m.e.post, { shut: 0 })
  for (let n = 0; n < 30 && !m.h.there(zone, sight); n++) { for (let k = 0; k < 60; k++) m.h.stream(P.SEES[zone], sight); const s = m.l.find((q) => q.state === 'coming'); assert.ok(s, `${m.begun}`); s.state = 'here' }
  assert.ok(m.h.there(zone, sight)); assert.deepEqual(m.begun.filter((id) => !/^shaft-.*-far$/.test(id)), [], `${m.begun}`)
})
test('on the way over the Chain no near room beside it begins before the hall is there, and the storey round the gong comes only after all the light forms', () => {
  P.dockFor(0, 0, 19.6); const m = museum(ALL), { zone, sight } = m.at(0, 100), hall = /^(crossings|mouth-up-west|round|gong|shaft-.*-far)$/; for (const s of m.l) if (s.id !== 'outside') s.state = 'away'
  for (let n = 0; n < 80 && m.l.some((s) => hall.test(s.id) && s.state !== 'here'); n++) { for (let k = 0; k < 60; k++) m.h.stream(P.SEES[zone], sight); const s = m.l.find((q) => q.state === 'coming'); if (s) s.state = 'here' }
  assert.ok(m.l.filter((s) => hall.test(s.id)).every((s) => s.state === 'here'), `${m.begun}`); const last = Math.max(...m.begun.map((id, i) => (hall.test(id) ? i : -1))); assert.deepEqual(m.begun.slice(0, last).filter((id) => !hall.test(id) && !id.endsWith('-far')), [], `${m.begun}`)
})
test('a full memory: what was passed goes, for a work in the hand too, but never what is needed where one stands, even if it was not in sight for long', () => {
  P.dockFor(0, 0, 19.6); const m = museum(ALL), { zone, sight } = m.at(0, 28); assert.equal(zone, 'round'); for (const s of m.l) { s.state = 'here'; s.box.set(new THREE.Vector3(60, 0, 60), new THREE.Vector3(70, 5, 70)); s.seen = -1e6 }
  const h = m.h as unknown as { makeRoom(held: number, now: number, s: Seen | null): void; over: boolean; cost(s: Part): number }, clear = () => { for (let i = 0; i < 80; i++) h.makeRoom(3e9, performance.now(), sight) }
  const plain = { clear: (s: Part) => { s.state = 'away' }, stands: () => {} }; Object.assign(h, plain); const named = m.l.filter((q) => (h as unknown as { needed(q: Part, z: string, s: Seen): boolean }).needed(q, zone, sight!)); assert.ok(named.length > 1); h.over = true; clear(); for (const q of named) assert.equal(q.state, 'here', q.id); const went = m.l.filter((s) => s.state === 'away').map((s) => s.id); assert.ok(went.length, 'others went')
  const n = museum(ALL); n.at(0, 28); for (const s of n.l) { s.state = 'here'; s.box.set(new THREE.Vector3(60, 0, 60), new THREE.Vector3(70, 5, 70)); s.seen = -1e6 }
  const k = n.h as unknown as { roomFor(b: number): void; held: number; over: boolean }, MB = 1048576; (n.h as unknown as { e: { sight: Seen | null } }).e.sight = sight; Object.assign(k, plain, { over: false }); Object.defineProperty(k, 'held', { get: () => n.l.filter((s) => s.state === 'here').length * 60 * MB }); Object.defineProperty(k, 'most', { value: n.l.length * 60 * MB })
  k.roomFor(150 * MB); assert.equal(n.l.filter((s) => s.state === 'away').length, 3, 'three rooms make room for what is taken into the hand, no more'); k.roomFor(1e12); for (const q of named) assert.equal(n.by(q.id).state, 'here', `${q.id}, for the hand`)
})
test('what was thrown out for want of memory while one stood there is not asked for again from the same place, unless it is seen or needed; five metres on it is', () => {
  P.dockFor(0, 0, 19.6); for (const moved of [false, true]) {
    const m = museum(ALL), { zone, sight } = m.at(0, 28); for (const s of m.l) s.state = 'here'; const g = m.h as unknown as { seen(s: Part, p: object, z: readonly P.ZoneId[], s2: Seen | null): boolean; early(s: Part): number | null; needed(s: Part, z: string, s2: Seen, all: boolean, tube: boolean): boolean }
    const unseen = m.l.filter((s) => !(s as unknown as { places: object[] }).places.some((p) => g.seen(s, p, P.SEES[zone], sight)) && !g.needed(s, zone, sight!, false, true) && g.early(s) === null); const own = unseen.find((s) => !s.id.endsWith('-far'))!; assert.ok(own); (own as unknown as { places: { zones: Set<string> }[] }).places[0].zones.add(zone); const seen = m.l.find((s) => g.needed(s, zone, sight!, false, true) && !s.id.endsWith('-far'))!; assert.ok(seen)
    for (const s of [own, seen]) { s.state = 'away'; (s as unknown as { out: THREE.Vector3 }).out = m.e.camera.position.clone().add(new THREE.Vector3(moved ? 6 : 0, 0, 0)) }
    for (let i = 0; i < 400; i++) { m.h.stream(P.SEES[zone], sight); if (i % 3 === 2) for (const s of m.l) if (s.state === 'coming') s.state = 'here' }
    assert.ok(m.begun.includes(seen.id), 'what is needed comes back at once'); assert.equal(m.begun.includes(own.id), moved, `${own.id}, ${moved ? 'after six metres' : 'from the same place'}`)
  }
})
