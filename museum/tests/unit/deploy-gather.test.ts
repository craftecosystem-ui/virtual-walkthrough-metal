import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { levels, weighed } from '../../scripts/deploy/count.mjs'
import { archives, called, compared, faults, kept, list, sorted, wanted, beside, unclaimed } from '../../scripts/deploy/gather.mjs'
import { misplaced } from '../../scripts/deploy/layout.mjs'
import { broken, files, homeless, joined, lampsIn, mirroredOnly, passedOver, replaced, shared as onceOnly, toned } from '../../scripts/deploy/rooms.mjs'
import { fresh, shared } from '../../scripts/deploy/fresh.mjs'
import { WORK_FILE } from '../../scripts/deploy/pieces.mjs'
import { mine } from '../../scripts/rooms/shares.mjs'

const D = 'a'.repeat(64), l = () => ({ rooms: { brass: { bake: 'fc594d2', expose: 0, zip: D, skins: D } }, works: [{ from: 'metal-works-1', zip: 'brass.zip', sha256: D }], refused: { 'body-2.zip': 'withdrawn' } })
const there = () => ({ 'metal-baked': [{ name: 'brass-fc594d2.zip', digest: `sha256:${D}`, updated_at: '2026-01-02' }, { name: 'brass-fc594d2-skins.zip', digest: `sha256:${D}`, updated_at: '2026-01-02' }], 'metal-works-1': [{ name: 'brass.zip', digest: `sha256:${D}`, updated_at: '2026-01-01' }] })

test('the list that is committed is sound, and holds none of the two archives that were withdrawn', () => {
  const v = list(); assert.deepEqual(faults(v), []); assert.match(faults({ ...v, rooms: { brass: { ...v.rooms.brass, expose: undefined as never } } }).join(), /exposure is not told/); assert.equal(v.rooms.brass.expose, 0); assert.deepEqual(Object.keys(v.refused), ['body-2.zip', 'thread-2.zip', 'house-1817e17.zip']); assert.ok(archives(v).length > 70); assert.deepEqual(archives(v).filter((a) => /^crossings-/.test(a.zip)).map((a) => a.zip), ['', '-hours'].map((e) => `crossings-${v.rooms.crossings.bake}-${v.rooms.crossings.form}${e}.zip`)) // a bake may bring its skins with it
})
test('the light of the other hours is an archive of its own, bound to the form of the bake it was made from', () => {
  const v = l(); Object.assign(v.rooms.brass, { form: 'lit', hours: D }); assert.match(faults(v).join(), /brass: .* stands in no pair/); Object.assign(v, { pairs: { [D]: 'b'.repeat(64) } }); assert.match(faults(v).join(), /was made for the archive bbbbbbbb, and entered is aaaaaaaa/); Object.assign(v, { pairs: { [D]: D } }); assert.deepEqual(faults(v), []); assert.ok(archives(v).some((a) => a.zip === 'brass-fc594d2-lit-hours.zip' && a.from === 'metal-baked')); assert.ok(!archives(l()).some((a) => /hours/.test(a.zip)))
  assert.equal(misplaced('brass', 'brass-fc594d2-lit-hours.zip', ['rooms/brass/hours/night/light.npy']), null); assert.match(misplaced('brass', 'brass-fc594d2-lit-hours.zip', ['light.npy'])!, /outside every folder/)
})
test('an archive that was withdrawn is refused by its name', () => {
  const v = l(); v.works.push({ from: 'metal-works-2', zip: 'body-2.zip', sha256: D }); assert.match(faults(v).join(), /body-2\.zip is REFUSED: withdrawn/)
  const d = l(); d.works.push({ from: 'metal-works-2', zip: 'thread-3-draw.zip', sha256: D }); assert.match(faults(d).join(), /thread-3-draw\.zip is REFUSED: an archive for drawing/); assert.equal(compared(l(), { ...there(), 'metal-works-2': [{ name: 'silver-4a-draw.zip', digest: '', updated_at: '2026-01-09' }] }).notes.length, 0)
})
test('another file under the same name, or none, is wrong; a newer bake is only named', () => {
  assert.deepEqual(compared(l(), there()), { wrong: [], notes: [] })
  const other = there(); other['metal-baked'][1].digest = 'sha256:b'; assert.match(compared(l(), other).wrong.join(), /brass-fc594d2-skins\.zip is another file/)
  const none = there(); none['metal-works-1'] = []; assert.match(compared(l(), none).wrong.join(), /brass\.zip is not in the release/)
  const more = there(); more['metal-baked'].push({ name: 'brass-0000001.zip', digest: '', updated_at: '2026-01-03' }, { name: 'brass-0000002.zip', digest: '', updated_at: '2026-01-01' }, { name: 'iron-0000003.zip', digest: '', updated_at: '2026-01-01' }); more['metal-works-1'].push({ name: 'body-2.zip', digest: '', updated_at: '2026-01-09' })
  const r = compared(l(), more); assert.deepEqual(r.wrong, []); assert.equal(r.notes.length, 2); assert.match(r.notes[0], /brass: bake 0000001 .* newer/); assert.match(r.notes[1], /iron: bake 0000003 .* not entered/)
})
test('a bake whose check is open is taken only from the run that is named, with its reason, and while it is kept there', () => {
  const open = { bake: 'c4530c7', expose: 0, run: 51, open: 'its far model is allowed since then', zip: D, skins: D }, v = l() as ReturnType<typeof list>, r = there() as unknown as Record<string, never[]>; v.rooms.voice = open
  assert.deepEqual(archives(v).filter((a) => a.from === 'run-51').map((a) => a.zip), ['voice-c4530c7-check-open.zip', 'voice-c4530c7-check-open-skins.zip']); assert.deepEqual(faults(v), [])
  assert.match(faults({ ...v, rooms: { voice: { ...open, open: undefined } } } as never).join(), /why it is taken/); assert.match(faults({ ...v, refused: { 'voice-c4530c7.zip': 'dark' } } as never).join(), /REFUSED: dark/)
  assert.deepEqual(archives({ rooms: { voice: { ...open, run: undefined } }, works: [] } as never).map((a) => `${a.from}/${a.zip}`), ['metal-baked/voice-c4530c7-check-open.zip', 'metal-baked/voice-c4530c7-check-open-skins.zip'])
  assert.match(compared(v, r).wrong.join(), /keeps its bake no longer/); r['run-51'] = [{ name: 'baked', expired: true } as never]; assert.equal(compared(v, r).wrong.length, 2); r['run-51'] = [{ name: 'baked', expired: false, expires_at: '2027-01-09' } as never]; assert.deepEqual(compared(v, r), { wrong: [], notes: ['voice-c4530c7-check-open.zip lies in run-51 until 2027-01-09'] })
})
test('a work is missing unless every step that is asked for is there; its support and its enlargement come along', () => {
  const p = (id: string) => ({ id, title: id, slot: 'x-1', model: `/pieces/${id}` }), r = wanted([p('a'), p('b'), p('c')], { b: { alone: true } }, new Set(['a.far.glb', 'a.glb', 'a.full.glb', 'a.rest.glb', 'b.far.glb', 'b.glb', 'c.far.glb', 'z.glb', 'a-large.glb', 'a-large.far.glb', 'z-large.glb']))
  assert.deepEqual(r.files, ['a.far.glb', 'a.glb', 'a.full.glb', 'a.rest.glb', 'a-large.far.glb', 'a-large.glb', 'b.far.glb', 'b.glb', 'c.far.glb']); assert.deepEqual(r.missing.map((m) => [m.id, m.no]), [['c', ['.glb', '.full.glb']]])
  assert.deepEqual(wanted([p('a')], {}, new Map([['a.glb', '/x/a.glb'], ['a-large.glb', '/x/a-large.glb']])).files, ['a.glb', 'a-large.glb'])
})
test('a file of a room must be there and be what its name says', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'parts-')), h = createHash('sha256').update('x').digest('hex').slice(0, 8); fs.mkdirSync(path.join(dir, 'skins')); fs.writeFileSync(path.join(dir, `skins/a.${h}.skin`), 'x'); fs.writeFileSync(path.join(dir, 'skins/b.00000000.skin'), 'x')
  try { assert.deepEqual(broken([`/skins/a.${h}.skin`], dir), []); assert.match(broken(['/skins/b.00000000.skin'], dir)[0], /not what its name says/); assert.match(broken(['/skins/c.00000000.skin'], dir)[0], /is not there/); assert.match(broken(['/skins/../../x.00000000.skin'], dir)[0], /no name/) } finally { fs.rmSync(dir, { recursive: true, force: true }) }
  assert.deepEqual([...files({ a: ['/rooms/x/a.glb', 3, { b: '/skins/b' }], c: 'word' })], ['/rooms/x/a.glb', '/skins/b'])
})
test('the lamps a maker listed later: what gives no gleam is not mirrored, and a lamp that is only hidden is', () => {
  assert.deepEqual(mirroredOnly([{ at: [0, 1, 2], dark: true, name: 'dome' }, { at: [1, 1, 1], gleam: false }] as object[]), [{ at: [0, 1, 2] }])
  const v = list(); for (const f of fs.existsSync('scripts/rooms/beams') ? fs.readdirSync('scripts/rooms/beams') : []) { const m = /^([a-z]+(?:-[a-z]+)?)-([0-9a-f]{7})\.json$/.exec(f); assert.ok(m, f); const l = JSON.parse(fs.readFileSync(`scripts/rooms/beams/${f}`, 'utf8')) as { at: number[]; to: number[]; power: number[] }[]; assert.ok(l.length > 20 && l.every((b) => b.at.length === 3 && b.to.length === 3 && b.power.length === 3), f); if (v.rooms[m[1]]?.bake !== m[2]) console.log(`${f} belongs to a bake that is not entered`) }
})
test('parts become one index; a skin that differs between two rooms stops it', () => {
  const p = (id: string, skin: number) => ({ id, room: { glb: id }, skins: { stone: skin } }); assert.deepEqual(joined([p('b', 1), p('a', 1)]), { index: { rooms: { a: { glb: 'a' }, b: { glb: 'b' } }, skins: { stone: 1 } }, wrong: [] })
  assert.match(joined([p('b', 1), p('a', 2)]).wrong[0], /stone is another one in a/)
})
test('what is downloaded grows with the quality and with nearness, and never counts a picture twice', () => {
  const b = Buffer.alloc(80 + 24 * 3); b.writeUInt32LE(0x58544bab, 0); b.writeUInt32LE(4096, 20); b.writeUInt32LE(4096, 24); b.writeUInt32LE(3, 40); for (const [i, [at, n]] of [[600000, 1000000], [200000, 400000], [152, 199848]].entries()) { b.writeBigUInt64LE(BigInt(at), 80 + i * 24); b.writeBigUInt64LE(BigInt(n), 88 + i * 24) }
  const k = levels(b); assert.deepEqual(k, { w: 4096, h: 4096, ends: [1600000, 600000, 200000] })
  const f = { w: 4096, h: 4096, steps: [[2, 's2'], [1, 's1'], [0, 's0']] }, size: Record<string, number> = { g: 10, s2: 100, s1: 1000, s0: 10000, k: 1600000 }, room = { glb: 'g', skins: { wall: 'wall', floor: 'wall' }, door: { wall: 12, floor: null } }, r = weighed(room, { wall: { metres: [8, 8], files: { colour: f }, colour: 'k' } }, { sizeOf: (u: string) => size[u], levelsOf: () => k, lightMetres: 1 })
  assert.equal(r.low.near.skin, 11110); assert.equal(r.high.near.ktx2, 1600010); assert.equal(r.low.far.skin, 110); assert.equal(r.high.far.skin, 110); assert.ok(r.low.door.skin <= r.medium.door.skin && r.medium.door.skin <= r.high.door.skin)
})
test('the pictures of a new bake are shared out: each is made exactly once, and no machine has far more than another', () => {
  const open = new Map([['a', 16], ['b', 16], ['c', 9], ['d', 9], ['e', 9], ['f', 1], ['g', 0]]), parts = [1, 2, 3].map((k) => mine(open, k, 3)), all = parts.flatMap((p) => [...p]); assert.equal(all.length, open.size); assert.equal(new Set(all).size, open.size)
  const load = parts.map((p) => [...p].reduce((s, k) => s + open.get(k)!, 0)); assert.ok(Math.max(...load) <= 25, load.join()); assert.deepEqual(mine(new Map([...open].reverse()), 1, 3), parts[0]); assert.throws(() => mine(open, 4, 3)); assert.equal(mine(new Map(), 1, 6).size, 0)
})
test('only a room whose bake no earlier run has packed counts as new', () => {
  const now = { rooms: { brass: { bake: 'b' }, iron: { bake: 'c' }, copper: { bake: 'd' } } } as never, runs = [{ kept: ['room-brass'], rooms: { brass: { bake: 'b' }, copper: { bake: 'd' } } }, { kept: ['room-iron', 'skins-copper'], rooms: { iron: { bake: 'a' } } }]
  assert.deepEqual(fresh(['brass', 'iron', 'copper'], now, runs), ['iron', 'copper']); assert.deepEqual(shared(['iron'], 2), [{ room: 'iron', share: '1/2', name: 'iron-1' }, { room: 'iron', share: '2/2', name: 'iron-2' }])
})
test('corrected places stand in place of those of the bake, but never name another stand; those that are kept belong to a bake of the list', () => {
  assert.deepEqual(toned({ skins: { a: { metal: 1, glowColour: [1, 1, 1] }, b: { metal: 0 } } }, { a: { glowColour: [0.5, 0, 0] } }).skins, { a: { metal: 1, glowColour: [0.5, 0, 0] }, b: { metal: 0 } }); assert.throws(() => toned({ skins: {} }, { a: {} }), /has not: a/)
  assert.deepEqual(replaced({ id: 'voice', stands: { a: { top: 1 } } }, { a: { top: 2 } }), { id: 'voice', stands: { a: { top: 2 } } }); assert.throws(() => replaced({ stands: { a: {} } }, { b: {} }), /other stands/)
  const v = list().rooms, dir = new URL('../../scripts/rooms/stands/', import.meta.url); for (const f of fs.readdirSync(dir)) { const name = f.replace('.json', ''), cut = name.lastIndexOf('-'); assert.equal(v[name.slice(0, cut)]?.bake, name.slice(cut + 1), `${f} belongs to no bake of the list`) }
})
test('the same picture of two rooms gets one address; another one that only shares the beginning of its sum keeps its own', () => {
  const skins = { a: { colour: '/skins/a-colour.11111111.ktx2', files: { colour: { w: 4, steps: [[0, '/skins/a-colour-step0.22222222.skin']] } } }, b: { colour: '/skins/b-colour.11111111.ktx2', files: { colour: { w: 4, steps: [[0, '/skins/b-colour-step0.22222222.skin']] } } } }
  const r = onceOnly(skins, (_: string, b: string) => b.endsWith('.ktx2')); assert.deepEqual([...r.to], [['/skins/b-colour.11111111.ktx2', '/skins/a-colour.11111111.ktx2']])
  assert.deepEqual(r.skins, { a: skins.a, b: { ...skins.b, colour: '/skins/a-colour.11111111.ktx2' } })
})
test('the files of every work in the list have a name that may be sent, and no path is one', () => {
  const ids = (JSON.parse(fs.readFileSync('src/metal/world/collection.json', 'utf8')) as { id: string }[]).map((p) => p.id); assert.ok(ids.length > 200)
  assert.deepEqual(ids.flatMap((id) => ['.glb', '.full.glb', '.far.glb'].map((x) => id + x)).filter((n) => !WORK_FILE.test(n)), [])
  for (const n of ['../a.glb', 'a/b.glb', '.glb', '.a.glb', 'a b.glb', 'a.glb.exe', '-a.glb', '']) assert.ok(!WORK_FILE.test(n), n)
})
test('a faulty file of a good archive is left out by name, and a name that is not there stops the work', () => {
  const a = { zip: 'x.zip', without: { 'b.far.glb': 'too dark' } }; assert.deepEqual(kept(a, ['works/a.glb', 'works/b.far.glb', 'works/b.glb']), ['works/a.glb', 'works/b.glb']); assert.deepEqual(kept({ zip: 'y.zip' }, ['a.glb']), ['a.glb'])
  assert.throws(() => kept(a, ['works/a.glb']), /x\.zip holds no b\.far\.glb/); for (const w of list().works) for (const why of Object.values(w.without ?? {})) assert.ok(why.length > 10, w.zip)
})
test('the shadow maps of a skin follow their lamps when others leave the list', () => {
  const l = lampsIn({ skins: { dish: { shadow: { beams: [0] } }, wall: {} } }, [{ gleam: false }, {}, { gleam: false }, {}], { dish: { shadow: { beams: [3, 1, 2] } } })
  assert.equal(l.beams.length, 2); assert.equal(l.lights.length, 4); assert.deepEqual(l.skins.dish.shadow?.beams, [1, 0, -1]); assert.deepEqual(l.skins.wall, {})
})
test('a bake that was only mended has a word behind its name, its skins keep theirs', () => {
  const d = 'a'.repeat(64), l = (form?: string) => ({ rooms: { crown: { bake: '460a50e', expose: 0, zip: d, skins: 'b'.repeat(64), form } }, works: [], refused: {} }) as never
  assert.deepEqual(archives(l('sewn')).map((a) => a.zip), ['crown-460a50e-sewn.zip', 'crown-460a50e-skins.zip']); assert.deepEqual(faults(l('sewn')), []); assert.match(faults(l('../x')).join(), /no form/)
})
test('a work whose file is called otherwise in its archive is served under the name of the collection', () => {
  const { names } = list(), ids = new Set((JSON.parse(fs.readFileSync('src/metal/world/collection.json', 'utf8')) as { id: string }[]).map((p) => p.id))
  assert.equal(called('si-c7c58ff8.far.glb', names), 'si-c7c58.far.glb'); assert.equal(called('6e008199-flower.glb', names), '6e008199-flower.glb'); assert.equal(called('pit-1987.33.1.full.glb', names), 'pit-1987.33.1.full.glb')
  for (const [from, to] of Object.entries(names ?? {})) assert.ok(ids.has(to) && !ids.has(from), `${from} -> ${to}`)
})
test('two rooms may share one archive of skins, if both mean the same file', () => {
  const v = l() as unknown as Parameters<typeof faults>[0], two = (east: string) => ({ ...v, rooms: { 'mouth-up-east': { bake: 'aaaaaaa', expose: 0, zip: D, skins: east, skinsOf: 'mouth-up-ccccccc' }, 'mouth-up-west': { bake: 'bbbbbbb', expose: 0, zip: D, skins: D, skinsOf: 'mouth-up-ccccccc' } } })
  assert.deepEqual(faults(two(D)), []); assert.deepEqual(archives(two(D)).slice(0, 3).map((a) => a.zip), ['mouth-up-east-aaaaaaa.zip', 'mouth-up-ccccccc-skins.zip', 'mouth-up-west-bbbbbbb.zip']); assert.match(faults(two('b'.repeat(64))).join(), /mouth-up-ccccccc-skins.zip is in the list twice/)
  assert.match(faults({ ...v, rooms: { brass: { ...v.rooms.brass, skinsOf: '../x' } } }).join(), /no archive of skins/)
})
test('skins that lie beside a room in its archive go where the packer looks for them', () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'sorted-')), put = (f: string) => { fs.mkdirSync(path.dirname(path.join(at, f)), { recursive: true }); fs.writeFileSync(path.join(at, f), '{}') }, is = (f: string) => fs.existsSync(path.join(at, f))
  try {
    put('iron/room.json'); sorted('iron', at); assert.ok(is('iron/room.json')); put('shaft-mouth/room.json'); put('shaft-bowl/skin.json'); sorted('shaft-mouth', at); assert.ok(is('rooms/shaft-mouth/room.json') && is('skins/shaft-bowl/skin.json') && is('iron/room.json') && !is('shaft-bowl'))
    put('mouth-up-west/room.json'); put('skins/stair-iron/skin.json'); sorted('mouth-up-west', at); assert.ok(is('rooms/mouth-up-west/room.json') && is('skins/stair-iron/skin.json') && !is('mouth-up-west'), 'an archive may bring the folder skins itself')
  } finally { fs.rmSync(at, { recursive: true, force: true }) }
})
test('a file of places, lamps or tones that no entered bake asks for stops the packing, and so does a room without the places it needs', () => {
  assert.deepEqual(unclaimed(list(), beside()), []); const rooms = { 'hold-hand': { bake: '5cbf358', expose: 0, zip: D, places: true }, brass: { bake: 'aa2724c', expose: 0, zip: D } }
  assert.deepEqual(unclaimed({ rooms }, { stands: ['hold-hand-5cbf358.json'], beams: ['brass-aa2724c.json'] }), [])
  const l = unclaimed({ rooms }, { stands: ['hold-hand-5cbf358-held2.json'], beams: ['brass-0000000.json'], skins: ['moon-1234567.json'] }).join('\n')
  assert.match(l, /stands\/hold-hand-5cbf358-held2\.json .*looked for is hold-hand-5cbf358\.json/); assert.match(l, /beams\/brass-0000000\.json .*looked for is brass-aa2724c\.json/); assert.match(l, /skins\/moon-1234567\.json .*no room of that name/); assert.match(l, /hold-hand: its works need their places, and .*hold-hand-5cbf358\.json is not there/)
})
test('a stand whose height the museum would pass over is named', () => {
  assert.deepEqual(passedOver({ stands: { a: { top: 0 }, b: { top: 5.99 }, c: { top: -0.02 }, d: { top: 6 }, e: {} } }), ['c (-0.02)', 'd (6)', 'e (undefined)']); assert.deepEqual(passedOver({}), [])
  assert.match(fs.readFileSync('src/metal/world/plan.ts', 'utf8'), /!\(top >= 0 && top < 6\)\) return/) // the same bounds as there
})
test('a work that is entered for a stand which its room does not tell is named', () => {
  const stands = [{ id: 'a-1', room: 'a' }, { id: 'a-2', room: 'a' }, { id: 'b-1', room: 'b' }], works = [{ id: 'x', slot: 'a-1' }, { id: 'y', slot: 'a-2' }, { id: 'z', slot: 'b-1' }, { id: 'h', slot: 'a-2', held: true }]
  assert.deepEqual(homeless({ covers: ['a'], stands: { 'a-1': {} } }, works, stands), ['y on a-2']); assert.deepEqual(homeless({ covers: ['a'], stands: { 1: {}, 2: {} } }, works, stands), ['x on a-1', 'y on a-2'])
  // the Outside covers the ring of the Lip, whose own archive tells the places
  const ring = [{ id: 'lip-1', room: 'lip-east' }], w = [{ id: 'x', slot: 'lip-1' }], at = { covers: ['gate', 'lip-east'], stands: {} }; assert.deepEqual(homeless({ id: 'outside', ...at }, w, ring, ['outside', 'lip']), []); assert.deepEqual(homeless({ id: 'lip', ...at }, w, ring, ['outside', 'lip']), ['x on lip-1']); assert.deepEqual(homeless({ id: 'outside', ...at }, w, ring, ['outside']), ['x on lip-1'])
})
