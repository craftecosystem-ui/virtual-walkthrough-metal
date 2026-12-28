import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { House } from '../../src/metal/engine/house'
import { firstIn, grounded, inward, MOUTHS } from '../../src/metal/engine/inward'
import { look } from '../../src/metal/engine/sight'
import { set } from '../../src/metal/engine/state'
import * as P from '../../src/metal/world/plan'
import type { Seen } from '../../src/metal/world/sight'

/* The walk from the entrance over the Chain into the hall, with the rooms as they are packed: a flight of stairs together with the landing at its foot, and the shaft in storeys, each with a light form. */
interface Part { id: string; state: string; far?: Part; box: THREE.Box3; since?: number }
interface Inside { there(z: P.ZoneId, s: Seen | null, all?: boolean, tube?: boolean): boolean; awaits(z: P.ZoneId, s: Seen | null, all?: boolean, tube?: boolean): string[]; stream(z: readonly P.ZoneId[], s: Seen | null): void }
const HOME = new Map(P.LAYOUT.rooms.map((r) => [r.id as string, r.zone as string])), EIGHT = P.PLAN.bells.map((b) => b.id as string)
const PACKED: [string, string[]][] = [['outside', ['causeway', 'gate', 'chain', 'start', 'stair-west', 'stair-east']], ['crossings', [0, 1, 2, 3, 4, 5, 6, 7].map((k) => `cross-${k}`)], ...EIGHT.map((id): [string, string[]] => [id, [id]]), ['round', ['round']], ['gong', ['gong']], ...['fire', 'house', 'market'].map((f): [string, string[]] => [f, ['hall-north', 'hall-south', 'east', 'west'].map((q) => `${f}-${q}`)]), ...['mouth', 'fire', 'house', 'market'].flatMap((f): [string, string[]][] => [[`${f}-up-west`, [`${f}-up-west`, `${f}-south`]], [`${f}-up-east`, [`${f}-up-east`, `${f}-north`]]])]
const STOREYS: [string, number, number][] = [['fire', -8.99, -7.99], ['mouth', -10.63, 7.89], ['house', 7.89, 15.09], ['market', 14.78, 20.49], ['field', 20.18, 29.49]]
const museum = () => {
  const l: Part[] = [], begun: string[] = [], e = { hidden: false, unseen: false, tier: 'low', plain: { cover: () => {} }, camera: new THREE.PerspectiveCamera(60, 16 / 9), post: { fade: 1 } }
  const one = (id: string, covers: string[], box: THREE.Box3, far?: Part) => { const s = { id, far, state: 'away', seen: 0, info: { covers, glb: `/rooms/${id}.glb`, ...(EIGHT.includes(id) && { outer: { accepted: true } }) }, freed: 0, lost: -1e9, got: 0, solid: 0, pictures: [], box, places: [{ zones: new Set(covers.map((c) => (c === 'shaft' ? 'gong' : HOME.get(c)))), covers: far ? [] : covers, root: new THREE.Group(), light: { uFrame: { value: new THREE.Matrix4() } } }] } as unknown as Part; l.push(s); return s }
  for (const [id, covers] of PACKED) { const at = P.LAYOUT.rooms.filter((r) => covers.includes(r.id)); assert.equal(at.length, covers.length, id); const s = one(id, covers, new THREE.Box3()); if (EIGHT.includes(id)) one(`${id}-far`, covers, s.box, s).state = 'here' }
  for (const [id, low, high] of STOREYS) { const box = new THREE.Box3(new THREE.Vector3(-11, low, -11), new THREE.Vector3(11, high, 11)), s = one(`shaft-${id}`, ['shaft'], box); one(`shaft-${id}-far`, ['shaft'], box, s) }
  const h = Object.create(House.prototype) as Inside; Object.assign(h, { doors: { asks: '' }, raw: new Set(), suites: l, e, awaited: new Map(), calls: 0, going: new THREE.Vector3(), pictures: { stream: () => {}, trim: () => {}, weight: 0 }, next: { want: () => {} }, way: null, goal: null, bring: (s: Part) => { begun.push(s.id); s.state = 'coming'; s.since = performance.now() } })
  for (const [k, v] of [['held', 1e9], ['most', 3e9], ['small', false]] as const) Object.defineProperty(h, k, { value: v }); Object.defineProperty(h, 'count', { get: () => l.filter((s) => s.state === 'coming').length })
  const by = (id: string) => l.find((q) => q.id === id)!; by('outside').state = 'here'
  const at = (x: number, z: number) => { const zone = P.zoneIn(x, 1, z) as P.ZoneId, eye = { x, y: P.EYE, z }; set({ zone }); e.camera.position.set(x, P.EYE, z); return { zone, sight: look(eye) } }
  return { h, e, l, begun, by, at }
}

test('in the small room before the hall nobody is put into the dark for the landings of the storeys over it, only for that room itself', () => {
  P.dockFor(0, 0, 19.6)
  for (const [s, mouth, own] of [[1, 'mouth-south', 'mouth-up-west'], [-1, 'mouth-north', 'mouth-up-east']] as const) for (const z of [25.9, 25.5, 24, 23.5, 22.5]) {
    const m = museum(), { zone, sight } = m.at(0, s * z); assert.equal(zone, 'treasury', `${z}`); assert.deepEqual(m.h.awaits(zone, sight), [own], `${mouth} ${z}`); m.by(own).state = 'here'; assert.ok(m.h.there(zone, sight))
  }
})
test('a cover over an arrival there still waits as before, and on a landing further up one waits for all of it that is in sight', () => {
  const m = museum(), { zone, sight } = m.at(0, 25.5); m.e.hidden = m.e.unseen = true; assert.ok(m.h.awaits(zone, sight, false, true).length > 1)
  const up = () => ['house-south']; assert.equal(grounded('treasury', up), null); assert.equal(grounded('round', () => ['mouth-south', 'round']), null); assert.deepEqual(grounded('treasury', () => ['cross-4', 'mouth-south']), ['mouth-south'])
})
test('on the way over the Chain the small room, the hall, the gong and the light forms of the storeys over them come first, two at a time, beside one other room', () => {
  P.dockFor(0, 0, 19.6); const m = museum(), { zone, sight } = m.at(0, 100); assert.equal(zone, 'chain')
  const coming = () => m.l.filter((s) => s.state === 'coming').map((s) => s.id), inner = (id: string) => /^(mouth-up-west|round|gong|shaft-mouth|shaft-.*-far)$/.test(id)
  for (let i = 0; i < 4000 && m.begun.filter(inner).length < 9; i++) { m.h.stream(P.SEES[zone], sight); assert.ok(coming().filter(inner).length <= 2 && coming().filter((id) => !inner(id)).length <= 1, coming().join(' ')); if (i % 90 === 89) { const s = m.l.find((q) => q.state === 'coming' && inner(q.id)); if (s) s.state = 'here' } }
  assert.deepEqual(m.begun.filter(inner), ['mouth-up-west', 'round', 'gong', 'shaft-mouth-far', 'shaft-house-far', 'shaft-market-far', 'shaft-field-far', 'shaft-fire-far', 'shaft-mouth'].sort((a, b) => m.begun.indexOf(a) - m.begun.indexOf(b))); assert.deepEqual(m.begun.filter(inner).slice(0, 3), ['mouth-up-west', 'round', 'gong']); assert.ok(m.begun.indexOf('shaft-house-far') < m.begun.indexOf('shaft-market-far')); assert.equal(m.begun.filter(inner).at(-1), 'shaft-mouth'); assert.ok(!m.begun.some((id) => /^shaft-(house|market|field)$/.test(id)), 'the others not before the door')
})
test('nothing of this holds on the bridges far from the doors of the hall, in a bell or on another storey', () => {
  assert.deepEqual(MOUTHS.map((q) => q.id).sort(), ['mouth-north', 'mouth-south']); const eye = (x: number, z: number, y: number = P.EYE) => ({ x, y, z })
  assert.equal(inward('chain', eye(0, 100)), 'mouth-south'); assert.equal(inward('round', eye(0, 30)), 'mouth-south'); assert.equal(inward('round', eye(0, -19)), 'mouth-north'); assert.equal(inward('treasury', eye(0, 24)), 'mouth-south')
  assert.equal(inward('round', eye(20.78, 18.63)), null, 'before Gold'); assert.equal(inward('copper', eye(-30, 30)), null); assert.equal(inward('treasury', eye(0, 24, 17)), null); assert.equal(inward('gong', eye(0, 3)), 'mouth-south'); assert.equal(inward('gong', eye(0, 3, 17)), null); assert.equal(inward('link', eye(0, 150)), null)
  assert.equal(firstIn(null, ['round'], null), null); assert.equal(firstIn('mouth-south', ['copper'], null), null); assert.equal(firstIn('mouth-south', ['mouth-up-east', 'mouth-north'], null), null)
})
test('whoever steps onto the gong in the hall stands in no dark: the light form of a storey is enough while the storey itself comes, but not of the one round the visitor, and not under a cover', () => {
  P.dockFor(0, 0, 19.6); const m = museum(), { zone, sight } = m.at(0, 9.5); assert.equal(zone, 'gong'); for (const s of m.l) if (!/^shaft-/.test(s.id) || s.far) s.state = 'here'
  assert.deepEqual(m.h.awaits(zone, sight), ['shaft-mouth']); m.by('shaft-mouth').state = 'here'; assert.ok(m.h.there(zone, sight)); m.by('shaft-house-far').state = 'away'; assert.deepEqual(m.h.awaits(zone, sight), ['shaft-house'], 'neither form of it')
  m.by('shaft-house-far').state = 'here'; m.e.hidden = m.e.unseen = true; assert.ok(m.h.awaits(zone, sight, true, true).includes('shaft-house'))
})
test('from the door of the hall on the storeys over it come themselves, two at a time, from below', () => {
  P.dockFor(0, 0, 19.6); const m = museum(), { zone, sight } = m.at(0, 19.6); for (const s of m.l) if (!/^shaft-(house|market|field)$/.test(s.id)) s.state = 'here'
  for (let i = 0; i < 400; i++) m.h.stream(P.SEES[zone], sight); assert.deepEqual(m.begun, ['shaft-house', 'shaft-market']); m.by('shaft-house').state = 'here'; for (let i = 0; i < 400; i++) m.h.stream(P.SEES[zone], sight); assert.deepEqual(m.begun, ['shaft-house', 'shaft-market', 'shaft-field'])
})
