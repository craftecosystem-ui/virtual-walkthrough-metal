import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { ownOf, unnamed, UNNAMED } from '../../scripts/pieces/rows.mjs'
import { faultsOf } from '../../scripts/rooms/names.mjs'
import { seat } from '../../src/metal/engine/seat'
import { BESIDE, enlargedSays } from '../../src/metal/world/beside'
import { blocksOf, faultsIn, isOwn, larger, layOut, propOf, turned, type Beside, type Box, type Enlarged, type Own, type Size3, type Step, roomOver } from '../../src/metal/world/cases'
import { PIECES } from '../../src/metal/world/collection'
import { SLOT_BY_ID, type Slot } from '../../src/metal/world/plan'
import { outermost } from '../../src/metal/world/points'

const src = (f: string) => fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8')
/** Three cases of the Market's table, all of works with a named owner. `flat` is the coin or ring as it lies: its two widths and its thickness. */
interface Row { id: string; title: string; size: Size3; turn: Size3; shift: Size3; centre: [number, number]; seat_by_points?: boolean; flat: Size3 }
const GREEK: Row[] = [
  { id: '0b9c6a3f', title: '1916.980 Tetradrachm', size: [0.02351, 0.02435, 0.00537], turn: [-90, 12.8, 0], shift: [0, 0, 0.196], centre: [-0.156, 0.196], flat: [0.02351, 0.02435, 0.00537] },
  { id: 'c6463b00', title: '1917.980 Tetradrachm', size: [0.02578, 0.02429, 0.00561], turn: [-90, 31.4, 0], shift: [0, 0, 0.1958], centre: [-0.052, 0.1958], flat: [0.02578, 0.02429, 0.00561] },
  { id: '1c69626b', title: '1916.981 Tetradrachm', size: [0.02491, 0.02424, 0.00603], turn: [-90, 35.1, 0], shift: [0, 0, 0.1961], centre: [0.052, 0.1961], flat: [0.02491, 0.02424, 0.00603] },
  { id: '27d7163c', title: '1916.978 Tetradrachm', size: [0.03183, 0.03135, 0.00613], turn: [-82.7, -22.5, 2.9], shift: [0, 0, 0.1923], centre: [0.156, 0.1923], seat_by_points: true, flat: [0.0312, 0.0312, 0.003] },
]
const MIRRORS: Row[] = [
  { id: '8c4c382f', title: 'Han-style Parthian Mirror', size: [0.07117, 0.0709, 0.00721], turn: [-91.3, 39.4, -1.2], shift: [0.033, 0.012, 0.1226], centre: [-0.097, 0.1226], seat_by_points: true, flat: [0.0709, 0.0709, 0.0045] },
  { id: 'b0c65bb7', title: '小型仿製鏡', size: [0.0739, 0.07423, 0.00666], turn: [-87.1, -77.4, -0.5], shift: [0, 0.012, 0.1211], centre: [0, 0.1211], seat_by_points: true, flat: [0.0739, 0.0739, 0.003] },
  { id: '049feed3', title: '和鏡', size: [0.06237, 0.06298, 0.00682], turn: [-89.1, -127.4, 0.5], shift: [-0.038, 0.012, 0.127], centre: [0.092, 0.127], flat: [0.0623, 0.0623, 0.005] },
]
const RING: Row[] = [{ id: 'cdb70a7b', title: 'Bracelet', size: [0.07441, 0.06032, 0.00958], turn: [90.7, 0.5, -1.2], shift: [0, 0.012, 0.1278], centre: [0, 0.1278], seat_by_points: true, flat: [0.0744, 0.0603, 0.0085] }]
const LABEL = 'Enlarged ten times, so that the relief can be read. The coin itself lies in front of it.'
const BIG: Enlarged = { stand: 'west-10', of: '1c69626b', enlarge: 10, turn: [-18.1, 10.3, 33.7], at: [0, 0.012, -0.02], label: LABEL, tilt: 15 }
const STEP: Record<string, Step> = { mirrors: { stand: 'east-10', size: [0.305, 0.012, 0.115], at: [-0.0044, 0, 0.1211], skin: 'blue' }, ring: { stand: 'west-2', size: [0.125, 0.012, 0.1], at: [0, 0, 0.1278], skin: 'blue' } }
const LOW: Size3 = [0.52, 0.064, 0.52], TALL: Size3 = [0.52, 0.43, 0.52], none: Beside = { enlarged: [], steps: [] }

/** The points of a scan that lies flat once it has got its turn: a disc, turned back into its file. */
function scan({ flat: [a, b, t], turn, size }: Row): number[] {
  const m = turned(turn), out: number[] = [], back = (p: number[]) => [0, 1, 2].map((k) => m[0][k] * p[0] + m[1][k] * p[1] + m[2][k] * p[2])
  for (let i = 0; i < 360; i++) for (const y of [-t / 2, t / 2]) for (const r of [1, 0.5]) { const p = back([(a / 2) * r * Math.cos((i * Math.PI) / 180), y, (b / 2) * r * Math.sin((i * Math.PI) / 180)]); out.push(p[0], p[1] + size[1] / 2, p[2]) }
  return out
}
const work = (r: Row) => ({ id: r.id, title: r.title, size: r.size, own: ownOf(r) as Own, points: outermost(scan(r), [...turned(r.turn), ...turned(BIG.turn)]) })
const home: Slot = { ...SLOT_BY_ID['brass-3'], yaw: 180, case: TALL }
/** Every point of a scan where the engine puts it. */
function stands(slot: Slot, position: number[], k = 1) { const o = new THREE.Object3D(); seat(o, slot); o.scale.setScalar(k); o.updateMatrixWorld(true); const b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < position.length; i += 3) b.expandByPoint(v.set(position[i], position[i + 1], position[i + 2]).applyMatrix4(o.matrixWorld)); return { b, m: b.getCenter(new THREE.Vector3()), s: b.getSize(new THREE.Vector3()) } }
const near = (a: number, b: number, e = 1e-6, what = '') => assert.ok(Math.abs(a - b) < e, `${what} ${a} is not ${b}`)
const told = (rows: Row[], frame: Size3, beside = none) => faultsIn({ case: frame }, rows.map(work), beside).map((f) => f.text).join('; ')

test('the outermost points hold every true end: exactly where a turn is known, within a tenth of a millimetre elsewhere', () => {
  const all = scan(GREEK[3]), few = outermost(all, turned(GREEK[3].turn)); assert.ok(few.length < 260 && few.length > 40, `${few.length}`)
  const end = (l: number[][], d: number[]) => Math.max(...l.map((p) => p[0] * d[0] + p[1] * d[1] + p[2] * d[2])), every = Array.from({ length: all.length / 3 }, (_, i) => all.slice(i * 3, i * 3 + 3))
  for (const d of turned(GREEK[3].turn)) near(end(few, d), end(every, d), 1e-12); for (const t of [[10, 20, 30], [77, -140, 5], [-45, 0, 45]] as Size3[]) for (const d of turned(t)) near(end(few, d), end(every, d), 1e-4)
})
test('a work seated by its points touches what it lies on; by its box it would float', () => {
  for (const [rows, high] of [[GREEK, 0], [MIRRORS, 0.012], [RING, 0.012]] as const) {
    const slots = layOut(home, rows.map(work)); rows.forEach((r, i) => { if (!r.seat_by_points) return; const at = stands(slots[i], scan(r)); near(at.b.min.y, home.y + high, 1e-6, r.title); near(at.s.y, r.flat[2], 1e-6, `${r.title} lies flat`) })
  }
  const by = (r: Row, points?: boolean) => { const w = work(r); return stands(layOut(home, [{ ...w, own: { ...w.own, points } }])[0], scan(r)).b.min.y - home.y }; assert.ok(by(GREEK[3]) > 0.001, 'the trial sees the old way float'); near(by(GREEK[3], true), 0)
})
test('the middle of each work comes to lie where the table says, whatever else lies in the case', () => {
  for (const rows of [GREEK, MIRRORS, RING]) { const slots = layOut(home, rows.map(work)); rows.forEach((r, i) => { const { m } = stands(slots[i], scan(r)); near(m.x, home.x + r.centre[0], 1e-4, r.title); near(m.z, home.z + r.centre[1], 1e-4, r.title) }) }
  const alone = layOut(home, [work(GREEK[1])])[0], four = layOut(home, GREEK.map(work))[1]; near(alone.x, four.x); near(alone.z, four.z)
})
test('the three cases fit as the table gives them', () => {
  assert.equal(told(GREEK, TALL, { enlarged: [BIG], steps: [] }), ''); assert.equal(told(MIRRORS, LOW, { enlarged: [], steps: [STEP.mirrors] }), ''); assert.equal(told(RING, LOW, { enlarged: [], steps: [STEP.ring] }), '')
})
test('what is wrong with an enlargement is told, today\'s low frame before all', () => {
  const say = (e: Partial<Enlarged>, frame = TALL) => told(GREEK, frame, { enlarged: [{ ...BIG, ...e }], steps: [] })
  assert.match(say({}, LOW), /the enlargement of "1916\.981 Tetradrachm" stands \d+ mm through the lid/); assert.match(say({ at: [0, 0.012, 0.18] }), /the small stand of the enlargement of "1916\.981 Tetradrachm" runs into "1917/); assert.match(say({ at: [0.2, 0.012, -0.02] }), /through the right pane/); assert.match(say({ of: 'nobody' }), /does not lie in this case/); assert.match(say({ label: ' ' }), /a label/); assert.match(say({ enlarge: 1 }), /how many times/)
  assert.match(faultsIn({ case: TALL }, GREEK.map((r) => ({ ...work(r), points: undefined })), { enlarged: [BIG], steps: [] }).map((f) => f.text).join(), /points of the work have not been measured/)
})
test('an enlargement is no work: six may still lie before it, and the seventh is the one too many', () => {
  const five = [...GREEK, { ...GREEK[0], id: 'fifth', title: 'Fifth', centre: [0.104, 0.12] as [number, number] }], six = [...five, { ...GREEK[0], id: 'sixth', title: 'Sixth', centre: [-0.104, 0.12] as [number, number] }], all = { enlarged: [BIG], steps: [] }; assert.doesNotMatch(told(six, TALL, all), /in one case/); assert.match(told([...six, { ...GREEK[0], id: 'seventh', title: 'Seventh', centre: [0, 0.12] }], TALL, all), /7 works in one case/)
  const s = src('src/metal/engine/works.ts'); assert.match(s, /private large = new Map/); assert.ok(!/placed\.set\(id, q\)/.test(s)); for (const f of ['src/metal/ui/session.ts', 'src/metal/ui/Map.tsx', 'src/metal/world/collection.ts']) assert.ok(!src(f).includes('world/beside'), `${f} knows nothing of enlargements`)
})
test('its height is ten times that of its work, and the record of the work is left alone', () => {
  const w = work(GREEK[2]), big = larger(BIG, w), [slot] = layOut({ ...home }, [big]), at = stands(slot, scan(GREEK[2]), 10); near(at.b.min.y, home.y + 0.012, 1e-6); near(at.m.x, home.x, 1e-3); near(at.m.z, home.z - 0.02, 1e-3); assert.ok(at.s.y > 0.235 && at.s.y < 0.27, `${at.s.y}`); near(big.size[1], w.size[1] * 10); assert.deepEqual(w, work(GREEK[2]))
})
test('the small stand carries it: a foot of 12 mm and 0.6 of its width, a strut that touches its back and leans with it', () => {
  const big = larger(BIG, work(GREEK[2])), [foot, strut] = propOf(BIG, big), [slot] = layOut(home, [big]), at = stands(slot, scan(GREEK[2]), 10); near(foot.c[1] + foot.half[1], 0.012); near(foot.half[0] * 2, 0.6 * at.s.x, 1e-3); near(Math.acos(strut.axes[1][1]) * (180 / Math.PI), 15, 1e-6); assert.ok(strut.axes[1][2] < 0, 'it leans back')
  const o = new THREE.Object3D(); seat(o, slot); o.scale.setScalar(10); o.updateMatrixWorld(true); const all = scan(GREEK[2]), v = new THREE.Vector3(); let gap = Infinity; for (let i = 0; i < all.length; i += 3) { v.set(all[i], all[i + 1], all[i + 2]).applyMatrix4(o.matrixWorld); gap = Math.min(gap, (v.y - home.y - strut.c[1]) * strut.axes[2][1] + (v.z - home.z - strut.c[2]) * strut.axes[2][2] - strut.half[2]) } near(gap, 0, 2e-4, 'the strut touches')
  const under = strut.c.map((v, k) => v - strut.axes[1][k] * strut.half[1]); assert.ok(under[1] > 0 && under[1] < 0.012 && Math.abs(under[2] - foot.c[2]) < foot.half[2], 'the strut stands in the foot'); assert.ok(Math.abs(at.m.z - home.z - foot.c[2]) < foot.half[2], 'its middle lies over the foot, so it does not tip')
})
test('a step carries its works; one beside it or sunk into it is told', () => {
  assert.match(told(MIRRORS, LOW), /floats 12 mm over what it lies on/); assert.match(told(MIRRORS.map((r) => ({ ...r, shift: [0, 0.004, 0] as Size3 })), LOW, { enlarged: [], steps: [STEP.mirrors] }), /runs into step 1/); assert.match(told(MIRRORS, LOW, { enlarged: [], steps: [{ ...STEP.mirrors, at: [0.2, 0, 0.1211] }] }), /step 1 stands \d+ mm through the right pane/)
})
test('the packer asks for all of it and wants a case and the skin of a step', () => {
  const room = (stand: object, skins = {}) => ({ id: 'x', skins, stands: { 'east-10': { top: 0.988, ...stand } } }), of = (r: ReturnType<typeof room>, b: Beside) => faultsOf('.', r, false, [], {}, b).join('; '), b = { enlarged: [], steps: [STEP.mirrors] }
  assert.match(of(room({ case: LOW }), b), /no skin "blue"/); assert.equal(of(room({ case: LOW }, { blue: {} }), b), ''); assert.match(of(room({}, { blue: {} }), b), /needs a case/); assert.equal(of(room({ case: LOW }), none), ''); assert.match(src('scripts/rooms/pack.mjs'), /choice, table\('world\/beside\.json'\)\)/)
})
test('an open stand carries an enlargement when it names the free room over its felt, and is held to it', () => {
  const free: Enlarged = { ...BIG, room: TALL }, on = (e: Enlarged, stand: object = {}) => faultsOf('.', { id: 'x', skins: {}, stands: { [BIG.stand]: { top: 1.1, ...stand } } }, false, GREEK.map((r) => ({ ...work(r), slot: BIG.stand })), {}, { enlarged: [e], steps: [] }).join('; ')
  assert.deepEqual(roomOver({}, [free]), TALL); assert.equal(roomOver({}, [BIG]), null); assert.deepEqual(roomOver({ case: LOW }, [free]), LOW)
  assert.match(on(BIG), /needs a case/); assert.equal(on(free), ''); assert.match(on({ ...free, room: LOW }), /through the lid/)
  assert.match(src('src/metal/engine/works.ts'), /free = s && roomOver\(s, \[e\]\)/)
})
test('boxes become closed blocks whose faces look outwards', () => {
  const b: Box = { c: [0.1, 0.006, 0.12], axes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], half: [0.15, 0.006, 0.05] }, { position: p, normal: n, index } = blocksOf({ ...home, yaw: 37 }, [b]), at = (l: number[], i: number) => new THREE.Vector3(l[i * 3], l[i * 3 + 1], l[i * 3 + 2]); let volume = 0
  for (let i = 0; i < index.length; i += 3) { const [x, y, z] = [0, 1, 2].map((k) => at(p, index[i + k])), up = y.clone().sub(x).cross(z.clone().sub(x)); assert.ok(up.dot(at(n, index[i])) > 0); volume += x.clone().sub(at(p, 0)).dot(y.clone().sub(at(p, 0)).cross(z.clone().sub(at(p, 0)))) / 6 } near(volume, 0.3 * 0.012 * 0.1, 1e-9)
})
test('the words of an enlargement are shown as they were written', () => { assert.equal(enlargedSays(BIG.of, { enlarged: [BIG], steps: [] }), LABEL); assert.equal(enlargedSays('other', { enlarged: [BIG], steps: [] }), null); assert.match(src('src/metal/ui/LabelText.tsx'), /lang="en">\{s\}/); assert.equal(src('src/metal/ui/LabelText.tsx').match(/<Larger id=\{p\.id\} \/>/g)?.length, 2) })
test('no work whose source names no owner is taken or on show', () => {
  assert.ok(unnamed({ owner: UNNAMED }) && unnamed({ holder: 'owner not named by the source' }) && !unnamed({ owner: 'Cleveland Museum of Art' })); assert.match(src('scripts/pieces/take.mjs'), /if \(nobody\.has\(w\.id\)\) \{ left\.push/); assert.deepEqual(PIECES.filter((p) => unnamed(p)).map((p) => p.id), []); for (const e of BESIDE.enlarged) assert.ok(PIECES.some((p) => p.id === e.of), `${e.of} is enlarged and not in the collection`)
})
test('a turn of its own may name its middle and its points, and nothing else is taken for one', () => { assert.ok(isOwn({ turn: [1, 2, 3], centre: [0.1, 0.2], points: true })); for (const bad of [{ centre: [1] }, { centre: [0, 9] }, { points: 1 }, { middle: [0, 0] }]) assert.ok(!isOwn(bad)) })
