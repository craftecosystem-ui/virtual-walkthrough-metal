import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import type { Door } from '../../src/metal/world/layout'
import { doorIds, lay } from '../../src/metal/world/layout'
import * as P from '../../src/metal/world/plan'
import { colliderOf, roughOf } from '../../src/metal/world/rough'
import { pierced, sightOf, type Seen, type Tube } from '../../src/metal/world/sight'

const R = P.SHAFT.r, OUT = R + P.SHAFT.wall, STOPS = (['mouth', 'house', 'market', 'field', 'voice', 'body', 'sky', 'lamp'] as const).map((id) => ({ id, y: P.FLOORS[id] }))
const walls = colliderOf(roughOf(P.MUSEUM, { r: R, wall: P.SHAFT.wall, low: -1, high: P.FLOORS.crown, gong: P.THE_GONG, stops: STOPS }))
type Space = (typeof P.MUSEUM.spaces)[number]
const ROOM = new Map(P.LAYOUT.rooms.map((r) => [r.id, r])), EYE = 1.65
const DOORS = P.MUSEUM.spaces.filter((q) => q.kind === 'door'), inDoor = (p: THREE.Vector3, by = 0) => DOORS.some((q) => q.out.holds(p.x, p.z, -by) && q.floors(p.x, p.z).some((f) => p.y > f - 0.5 && p.y < f + 3))
/** Which spaces lead into the open air: the air itself, and a door with air on one side. */
const AIRY = new Set([...P.LAYOUT.rooms.filter(P.isAir).map((r) => r.id), ...doorIds(P.LAYOUT.doors).filter((_, i) => { const d = P.LAYOUT.doors[i]!; return [d.a, d.b].some((id) => ROOM.has(id) && P.isAir(ROOM.get(id)!)) })])
// the windows that the packed rooms name, as house.ts tells them to the table
for (const r of Object.values((JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, { covers: string[]; pit?: number; sees?: string[] }> }).rooms)) if (r.pit !== undefined) P.SIGHT.pit(r.covers, r.pit, r.sees); else if (r.sees?.length) P.SIGHT.also(r.covers, r.sees)
type Look = (e: { x: number; y: number; z: number }) => Seen | null

function spaceAt(x: number, y: number, z: number) {
  let best: { id: string; kind: string; top: number; f: number; out: Space['out'] } | null = null
  for (const s of P.MUSEUM.spaces) { if (s.id === 'gong' || !s.out.holds(x, z)) continue; for (const f of s.floors(x, z)) { const q = ROOM.get(s.id), top = s.kind === 'door' ? f + 2.2 : f + Math.min(q?.h ?? (s.id.startsWith('cross') ? 7.6 : 40), q?.clear?.(x, z) ?? 40); if (y >= f + 0.1 && y < top && (!best || (best.kind === 'door' && s.kind === 'room') || f > best.f)) best = { id: s.id, kind: s.kind, top, f, out: s.out } } }
  return best
}
/** A ray that this test lets go only because the rough model lacks a wall: the walls of the packed rooms must stop it at `at`. */
interface Spared { from: string; to: string; known: boolean; eye: number[]; dir: number[]; at: number[] }
function missed(look: Look, eyes: THREE.Vector3[], turns: number, tilts: number[], spared: Spared[] = []): { lost: Set<string>; rays: number; found: number } {
  const lost = new Set<string>(), d = new THREE.Vector3(), p = new THREE.Vector3(); let rays = 0, found = 0, told = ''
  for (const [n, e] of eyes.entries()) {
    const seen = look(e); if (!seen) { lost.add(`nothing known at ${e.toArray().map((v) => v.toFixed(1)).join()}`); continue }
    for (let i = 0; i < turns; i++) for (const tilt of tilts) {
      const a = ((i + (n % 7) / 7) / turns) * Math.PI * 2; d.set(Math.sin(a) * Math.cos(tilt), Math.sin(tilt), -Math.cos(a) * Math.cos(tilt)); const end = Math.min(110, walls.cast(e, d, 110)); rays++; let gap = 0, was = e.y, roof = spaceAt(e.x, e.y, e.z)
      for (let t = 0.2; t < end - 0.05; t += 0.35) {
        p.copy(e).addScaledVector(d, t); const r = Math.hypot(p.x, p.z), stop = STOPS.find((s) => p.y > s.y - 0.1 && p.y < s.y + 1); if (stop && r > R - 0.2 && r < OUT && Math.abs(p.x) < 1.2 && Math.abs(P.THE_GONG.y - stop.y) > 0.5) break
        if (r < R) { if (p.y > P.FLOORS.crown || p.y < 0 || (r < P.GONG.edge && (was - P.THE_GONG.y) * (p.y - P.THE_GONG.y) <= 0)) break; was = p.y; gap = 0; found++; if (!seen.rooms.has('shaft') || p.y < seen.low || p.y > seen.high) { lost.add(`shaft at ${p.y.toFixed(0)} m from ${e.toArray().map((v) => v.toFixed(1)).join()}`); break } continue }
        was = p.y; if (r < OUT + 0.6 && Math.abs(p.x) < 1.2 && STOPS.some((s) => p.y > s.y && p.y < s.y + 2.6)) { gap = 0; continue }
        if (roof && p.y >= roof.top - 0.15) break
        const next = spaceAt(p.x, p.y, p.z), from = roof
        // two walls the rough model does not have: those of the storeys, beside which the air over a bridge reaches up, and the wall of the great bell between its lip and the hall
        const wall = next?.kind === 'room' && from && ((ROOM.has(next.id) && P.isAir(ROOM.get(next.id)!) && !AIRY.has(from.id)) || (P.LIP_WALL.of(from.id) && P.LIP_WALL.hides(next.id)))
        if (wall && told !== (told = `${n}/${i}/${tilt}`)) spared.push({ from: from.id, to: next.id, known: seen.rooms.has(next.id) || inDoor(p, 0.35), eye: e.toArray(), dir: d.toArray(), at: p.toArray() })
        const s = wall ? null : next
        // out of a doorway into nothing: that is the rock beside it, over the low walls the rough model gives a door
        if (!s) { gap += 0.35; p.addScaledVector(d, -0.35); if (gap > 1.3 || inDoor(p)) break; continue }
        gap = 0; roof = s; if (s.kind !== 'room') continue
        found++; if (!seen.rooms.has(s.id)) { if (inDoor(p, 0.35)) continue; // still at the doorway, whose jambs two rooms share; the table knows it to the same 0.35 m
          lost.add(`${s.id} from ${e.toArray().map((v) => v.toFixed(1)).join()}`); break }
      }
    }
  }
  return { lost, rays, found }
}
const places = (step: number) => { const out: THREE.Vector3[] = []; for (const s of P.MUSEUM.spaces) { if (s.id === 'gong') continue; const b = s.out.box, k = s.kind === 'door' ? step / 5 : step; for (let x = b.x0 + 0.3; x < b.x1; x += k) for (let z = b.z0 + 0.3; z < b.z1; z += k) if (s.out.holds(x, z, 0.25)) { const f = s.floors(x, z)[0]; if (Math.hypot(x, z) > OUT + 0.3) out.push(new THREE.Vector3(x, f + EYE, z)) } } return out }
const riding = (y: number) => { P.THE_GONG.y = y; const out: THREE.Vector3[] = []; for (const r of [4.7, 7, 9.5]) for (let k = 0; k < 12; k++) out.push(new THREE.Vector3(r * Math.sin(k * 0.5236), y + EYE, r * Math.cos(k * 0.5236))); return out }
const TILTS = [-0.5, -0.2, -0.06, 0, 0.06, 0.2, 0.5, 0.9]

test('a line through openings: straight ones let it pass, a bend does not', () => {
  assert.ok(pierced([[[-1, 0], [1, 0]], [[-1, 5], [1, 5]], [[-1, 30], [1, 30]]])); assert.ok(!pierced([[[-1, 0], [1, 0]], [[-1, 5], [1, 5]], [[20, 10], [22, 10]]])); assert.ok(!pierced([[[-1, 0], [1, 0]], [[-1, 5], [1, 5]], [[-1, 3], [1, 3]]]))
})
const spared: Spared[] = []
test('whatever a ray through the open doors reaches is in the table', () => {
  P.THE_GONG.set('mouth'); const eyes = places(5), m = missed(P.SIGHT.look, eyes, 36, TILTS, spared); console.log(`${eyes.length} places, ${m.rays} rays, ${m.found} looks into rooms`)
  assert.deepEqual([...m.lost], []); assert.ok(m.found > 100000)
})
test('the same with the gong at the top, and from the gong at seven heights', () => {
  P.THE_GONG.set('lamp'); assert.deepEqual([...missed(P.SIGHT.look, places(9), 30, TILTS, spared).lost], [])
  for (const y of [0, 1, 4, 12, 30, 50, 56]) assert.deepEqual([...missed(P.SIGHT.look, riding(y), 40, [-0.4, -0.1, 0, 0.1, 0.4, 0.9, 1.3], spared).lost], [])
  P.THE_GONG.set('mouth')
})
/** The rays that may be let go, room by room: the numbers of 28 December 2026. Each stands for a wall that the packed rooms have and the rough model has not. A number only grows after those rays were held against the packed files. */
const LET_GO: Record<string, number> = {
  'field-north > span-north (not in the table)': 79, 'body-south > span-south': 66, 'body-south > span-south (not in the table)': 63,
  'field-north > span-north': 49, 'field-south > span-south (not in the table)': 57, 'voice-north > span-north (not in the table)': 71,
  'voice-hall-north > span-north': 19, 'voice-south > span-south (not in the table)': 45, 'body-north > span-north (not in the table)': 82,
  'body-north > span-north': 67, 'sky-hall-north-sky-north > span-north': 4, 'lip-east > hold-east (not in the table)': 843,
  'lip-west > hold-west (not in the table)': 688, 'field-hall-south-field-south > span-south': 5, 'field-south > span-south': 50,
  'field-hall-north-field-north > span-north': 6, 'voice-hall-south-voice-south > span-south': 10, 'voice-south > span-south': 42,
  'voice-hall-north-voice-north > span-north': 11, 'voice-north > span-north': 40, 'body-hall-south-body-south > span-south': 13,
  'body-hall-north-body-north > span-north': 13, 'sky-south > span-south': 30, 'sky-south > span-south (not in the table)': 60,
  'sky-north > span-north': 32, 'sky-north > span-north (not in the table)': 66, 'voice-hall-south > span-south': 22,
  'sky-hall-south-sky-south > span-south': 1, 'hold-engine > hold-bridge': 2,
}
test('no more rays than today are let go for want of a wall in the rough model', () => {
  const by = new Map<string, number>(); for (const q of spared) by.set(`${q.from} > ${q.to}${q.known ? '' : ' (not in the table)'}`, (by.get(`${q.from} > ${q.to}${q.known ? '' : ' (not in the table)'}`) ?? 0) + 1)
  console.log(`${spared.length} rays let go, ${spared.filter((q) => !q.known).length} of them into a room that is not in the table`); for (const [k, n] of by) console.log(`  let go: ${k}: ${n}`)
  if (process.env.SPARED) writeFileSync(process.env.SPARED, JSON.stringify(spared))
  assert.deepEqual([...by].filter(([k, n]) => n > (LET_GO[k] ?? 0)).map(([k, n]) => `${k}: ${n}, not ${LET_GO[k] ?? 0}`), [], 'more rays than on 28 December 2026: is there really a wall?')
})
test('sight goes both ways between rooms', () => { for (const a of P.LAYOUT.rooms) for (const b of P.SIGHT.from(a.id)) if (ROOM.has(b) && b !== 'gong' && a.id !== 'gong') assert.ok(P.SIGHT.from(b).has(a.id), `${a.id} sees ${b}, not the other way`) })
test('walls do hide: the Round does not see the four bells east and west, nor anyone the crown from below', () => {
  const round = P.SIGHT.from('round'); for (const id of ['bronze', 'brass', 'bidri', 'silver', 'lamp-east', 'crown', 'house-north']) assert.ok(!round.has(id), id); for (const id of ['thread', 'iron', 'copper', 'gold', 'chain', 'shaft']) assert.ok(round.has(id), id)
  const far = P.SIGHT.look({ x: 0, y: EYE, z: 19.6 })!; assert.ok(far.high < P.FLOORS.house, `from the door of the Round one sees up to ${far.high.toFixed(1)} m`)
  const up = P.SIGHT.look({ x: 0, y: EYE, z: 7.4 })!; assert.ok(up.high > P.FLOORS.crown && up.rooms.has('crown')); P.THE_GONG.set('lamp'); const top = P.SIGHT.look({ x: 0, y: 56 + EYE, z: 7.4 })!; assert.ok(top.low > P.FLOORS.sky && !top.rooms.has('round')); P.THE_GONG.set('mouth')
})
test('on the ride the Round stays until the table has passed its petals', () => {
  for (const [y, there] of [[5.9, true], [9.5, true], [12, false]] as const) { const seen = P.SIGHT.look({ x: 0, y, z: 7.6 })!; assert.equal(seen.rooms.has('round'), there, `at ${y} m`) }
})
test('a window its maker names is seen through, both ways, and only then', () => {
  const s = sightOf(lay(P.LAYOUT), P.isAir); assert.ok(!s.from('field-up-west').has('chain')); s.also(['field-up-west'], ['chain', 'lip-west']); assert.ok(s.from('field-up-west').has('chain') && s.from('field-up-west').has('lip-west') && s.from('chain').has('field-up-west'))
})
test('through the door and the open window behind it the halls of the Field and the Voice see the great hall, and only from in front of them', () => {
  P.THE_GONG.set('mouth'); const sees = (id: 'field' | 'voice', x: number, z: number) => P.SIGHT.look({ x, y: P.FLOORS[id] + EYE, z })!.rooms.has('causeway')
  for (const id of ['field', 'voice'] as const) { for (const z of [-21.4, 21.4]) assert.ok(sees(id, 0.4, z), `${id} at ${z}`); assert.ok(!sees(id, 18, 0) && !sees(id, -18, 0), id) }
})
test('outside every room nothing is claimed', () => { assert.equal(P.SIGHT.look({ x: 160, y: 40, z: -150 }), null) })
test('broken on purpose: a door left out of the reckoning is caught by the rays', () => {
  const doors = P.LAYOUT.doors.filter((d: Door) => !(d.a === 'round' && d.b === 'mouth-north')), tube: Tube = { r: R, out: OUT, top: P.FLOORS.crown, leaf: 1, opening: 2.6, gong: P.THE_GONG }, less = sightOf(lay({ ...P.LAYOUT, doors }), P.isAir, tube)
  assert.ok(missed(less.look, places(9), 24, [0, 0.06]).lost.size > 0)
})
test('broken on purpose: a shaft seen one storey too low is caught', () => { assert.ok(missed((e) => { const s = P.SIGHT.look(e); return s && { ...s, high: Math.min(s.high, 8) } }, riding(0), 30, [0.4, 0.9]).lost.size > 0); P.THE_GONG.set('mouth') })
test('from the walk of the Lip the bells inside the great bell are seen only close to a door of its bridges', () => {
  const whole = P.layoutOf(P.WHOLE, P.THE_GONG), look = (wall?: typeof P.LIP_WALL) => sightOf(lay(whole), P.isAir, undefined, wall).look, on = (r: number, az: number) => ({ x: r * Math.sin((az * Math.PI) / 180), y: P.FLOORS.market + EYE, z: -r * Math.cos((az * Math.PI) / 180) }), walled = look(P.LIP_WALL), free = look(), bells = P.PLAN.bells.map((b) => b.id), inner = (l: ReturnType<typeof walled>) => bells.filter((b) => l!.rooms.has(b)).length
  for (const az of [30, 100, 160, 200, 290]) { const e = on(61, az); assert.ok(inner(free(e)) > 0, `${az}: nothing to hide`); const l = walled(e)!; assert.equal(inner(l), 0, `${az}`); assert.ok(l.rooms.has('lip-east') || l.rooms.has('lip-west')); assert.ok(!l.zones.some((z) => bells.includes(z)), `${az}: works of the bells`); assert.ok(l.rooms.has('chain'), `${az}: the open air stays`) }
  for (const az of [2, 178, 138, 222]) assert.ok(inner(walled(on(61, az))) > 0, `${az}: nothing through the door`)
  for (const p of [{ x: 0, y: P.FLOORS.market + EYE, z: -45 }, { x: 0, y: EYE, z: 45 }]) assert.deepEqual([...walled(p)!.rooms].sort(), [...free(p)!.rooms].sort())
})
