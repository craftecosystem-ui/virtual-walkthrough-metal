import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import * as THREE from 'three'
import { back, bytes, full, hdr, index, join, ldr, npy, put, sha } from './kit.mjs'
import { gzipSync } from 'node:zlib'
import { isApart } from './apart.mjs'
import { calmed, closed, restless, surfaceOf, without } from './calm.mjs'
import { arriving, clearIn, panesSeen } from './rays.ts'
import { backedOf } from './backs.mjs'
import { ballsOf } from './balls.mjs'
import { namesOfRoom } from './names-of.ts'
import { absent, goneOut } from './hourly.mjs'
import { lightLevels } from './light.mjs'
import { blurred, faceOf, light, pyramid, toCube } from './capture.mjs'
import { numbersUnder } from '../pieces/numbers.mjs'
import { heldFaults } from '../pieces/rests.mjs'
import { lampsOnly } from '../../src/metal/engine/beams.ts'
import { capsOf } from '../../src/metal/engine/caps.ts'
import { discsOf, isOutline } from './blocked.ts'
import { plotOf } from './planted.ts'
import { cellsFromSteps, cellsOf, widths } from './lists.mjs'
import { casesOf, faultsOf, skinOf, headOf, unskinned, worksOf, mirrored, panesIn, chosen, gleamsOf, halfPacked, renumbered } from './names.mjs'
import { colourLevels, finer, reliefLevels } from './skins.mjs'
import { finest, partOf, readPart } from './part.mjs'
import { atLeast, litUnder } from './people.mjs'
import { rimmed, shaded, unlamped } from './rim.ts'
import { seenFrom } from './seen.mjs'
import { without as leave, points, tiles } from './rings.mjs'
import { stepOf, steps } from './small.mjs'
import { mine } from './shares.mjs'
import sharp from 'sharp'
import { levelled, poised, radial, unnamed } from './stands.mjs'

const here = path.dirname(fileURLToPath(import.meta.url)), PUBLIC = path.join(here, '../../public')
const args = process.argv.slice(2), flag = (n) => args.includes(`--${n}`), from = args.find((a) => !a.startsWith('--'))
if (from && fs.existsSync(path.join(from, 'hold'))) { console.log(`${path.basename(path.resolve(from))}: held back by its maker (file "hold")`); process.exit(0) }
if (!from) { console.log('node scripts/rooms/pack.mjs <folder of a room> [--shape] [--light] [--captures] [--skins] [--flames] [--parts] [--beams] [--try=<word>] [--quick] [--again] [--as-baked] [--told] [--hours=<folder with night/ and day/, each with files named like the room\'s own; without it the folder hours/ of the room>]'); process.exit(1) }
const dir = path.resolve(from), room = ((r) => ({ ...r, stands: unnamed(levelled(r.stands, Object.fromEntries(JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../src/metal/world/drawn.json'), 'utf8')).stands.map((s) => [s.id, s.floor]))), JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../pieces/refused.json'), 'utf8'))) }))(JSON.parse(fs.readFileSync(path.join(dir, 'room.json'), 'utf8'))), id = room.id, some = ['shape', 'light', 'captures', 'skins', 'flames', 'parts', 'beams'].some(flag), want = (n) => !some || flag(n)
const ROOMS = path.join(PUBLIC, 'rooms'), OUT = path.join(ROOMS, id), SKINS = path.join(PUBLIC, 'skins'), mb = (n) => `${(n / 1048576).toFixed(1)} MB`, t0 = Date.now(), say = (...a) => console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s `, ...a)
const has = (f) => fs.existsSync(path.join(dir, f)), change = {}, sizes = {}, url = (folder, file) => `/${folder}/${file}`, weigh = (f) => fs.statSync(f).size
const META = path.join(here, '../../src/metal'), table = (f) => JSON.parse(fs.readFileSync(path.join(META, f), 'utf8')), choice = JSON.parse(fs.readFileSync(path.join(here, 'captures.json'), 'utf8'))[id], faults = faultsOf(dir, room, want('skins'), worksOf(table('world/collection.json'), table('content/dims.json')), choice, table('world/beside.json')); faults.push(...heldFaults(room.stands ?? {}, table('world/rests.json'))); if (faults.length) { console.log(`${id} is NOT packed:\n- ${faults.join('\n- ')}`); process.exit(1) }
if (room.captures) room.captures = capsOf(room, choice)
if (has('people.json')) room.skins[JSON.parse(fs.readFileSync(path.join(dir, 'people.json'), 'utf8')).skin] ??= {}
for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(path.join(here, 'added.json'), 'utf8'))[id] ?? {})) room[k] = room[k] && (k === 'polished' || (k === 'outer' && room[k].of === v.of)) ? { ...v, ...room[k] } : room[k] ?? v
if (room.radial) { room.stands = radial(room.stands, room.radial, table('world/drawn.json').stands); delete room.radial }
room.stands = poised(room.stands, room.enlarged); delete room.enlarged
room.apart = isApart(room)
for (const { stand } of flag('as-baked') ? [] : room.without ?? []) if (stand) delete room.stands[stand].large
/** Stands the bake gives a height and no block: whatever is set there would hang in the air, so they stay bare until a later bake has built them. One that the bake does not even know is bare already; only a name that the plan does not hold is a mistake. */
const plans = new Set(table('world/drawn.json').stands.map((s) => s.id))
for (const id of flag('as-baked') ? [] : room.unbuilt?.stands ?? []) { if (!room.stands[id] && !plans.has(id)) throw new Error(`unbuilt: ${id} is no stand of the plan`); delete room.stands[id] }
const lamps = room.lights ?? room.beams ?? [], through = () => Object.entries(room.skins).filter(([k, v]) => v.cut || v.glow || (room.clear ?? []).includes(k)).map(([k]) => k)
if (typeof room.expose !== 'number') { console.error(`${id} is NOT packed: its exposure is not told ("expose" in room.json, in stops; 0 for a bake that is bright by itself). Without it the museum would take 0.5.`); process.exit(1) }
if (room.beams) { const before = room.beams, all = before.length; room.beams = mirrored(room.beams, chosen(room.dark, args.filter((a) => a.startsWith('--try=')).flatMap((a) => a.slice(6).split(',')))); room.skins = renumbered(room.skins, before.map((b) => room.beams.indexOf(b))); if (room.beams.length < all) say(`${all - room.beams.length} of ${all} lamps give light but no highlight`) }
if (room.polished?.panes) room.polished = { ...room.polished, panes: panesIn(room.beams ?? [], room.polished.panes) }
{ const l = await numbersUnder(dir); if (l.length) throw new Error(`${id}: ${l.join('\n')}`) } // a corner that is nowhere
const bareOf = fs.readdirSync(dir).filter((f) => f.endsWith('.glb')).flatMap((f) => unskinned(f, headOf(fs.readFileSync(path.join(dir, f))), room.skins)); if (bareOf.length) { console.log(`${id} is NOT packed:\n- ${bareOf.join('\n- ')}`); process.exit(1) }
if (flag('told')) { say(`${id}: what its bake tells holds`); process.exit(0) } // the data alone, in a minute, before the long work begins
await MeshoptEncoder.ready; await MeshoptDecoder.ready
/** From which archive a room was packed: the first signs of its sum in the list. The tests hold only such rooms to the collection, and nothing is released while one is older than the list. */
const archiveOf = (room) => JSON.parse(fs.readFileSync(path.join(here, '../deploy/sources.json'), 'utf8')).rooms[room]?.zip?.slice(0, 12)
const waiting = JSON.parse(fs.readFileSync(path.join(here, 'waiting.json'), 'utf8')) // packed, but not shown to visitors until it has been seen
const told = (k) => (room[k] ? JSON.parse(fs.readFileSync(path.join(dir, room[k]), 'utf8')) : undefined)
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })

const facts = (doc) => {
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9], v = new THREE.Vector3(), m = new THREE.Matrix4(), e = [], lit = [], solid = []; let tris = 0
  for (const node of doc.getRoot().listNodes()) { const mesh = node.getMesh(); if (!mesh) continue; m.fromArray(node.getWorldMatrix())
    for (const p of mesh.listPrimitives()) { const a = p.getAttribute('POSITION'), u = p.getAttribute('TEXCOORD_1'), ix = p.getIndices(), n = ix ? ix.getCount() : a.getCount(); tris += n / 3
      const at = new Float32Array(a.getCount() * 3), own = u ? Float32Array.from({ length: u.getCount() * 2 }, (_, i) => u.getElement(i >> 1, e)[i & 1]) : null; solid.push({ uv: own, node: node.getName(), skin: p.getMaterial()?.getName() ?? '', at, index: ix ? ix.getArray() : Uint32Array.from({ length: n }, (_, i) => i) })
      for (let i = 0; i < a.getCount(); i++) { v.fromArray(a.getElement(i, e)).applyMatrix4(m).toArray(e); at.set(e.slice(0, 3), i * 3); for (let k = 0; k < 3; k++) { if (e[k] < min[k]) min[k] = e[k]; if (e[k] > max[k]) max[k] = e[k] } }
      if (u) { const uv = new Float32Array(u.getCount() * 2); for (let i = 0; i < u.getCount(); i++) { u.getElement(i, e); uv[i * 2] = e[0]; uv[i * 2 + 1] = e[1] } lit.push({ uv, index: ix ? Uint32Array.from(ix.getArray()) : Uint32Array.from({ length: n }, (_, i) => i) }) } } }
  return { bounds: { min: min.map((x) => +x.toFixed(3)), max: max.map((x) => +x.toFixed(3)) }, tris, lit, solid }
}

/** What turns about the great bell becomes a small piece of its own: whoever stands in the crown gets it without the rest of the open air. */
const rings = room.turns && room.lists && want('shape') && want('light') && !flag('as-baked') ? room.turns : null, light1 = rings && points(16, 8)
const shape = async (name, own = false) => {
  const doc = await io.read(path.join(dir, name)), whole = facts(doc); if (rings) leave(doc, rings, own); const f = rings ? { ...facts(doc), bounds: whole.bounds, lit: whole.lit } : whole; if (own) light1.move(doc)
  for (const [skin, most] of flag('as-baked') ? [] : Object.entries(room.seams ?? {})) { let n = 0; for (const p of new Set(doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()))) if (p.getMaterial()?.getName() === skin) { const a = p.getAttribute('NORMAL'), r = closed(p.getAttribute('POSITION').getArray(), a.getArray(), most); a.setArray(r.normal); n += r.changed } if (n) say(`${name}: ${n} normals joined at the seams of "${skin}", up to ${most}°`) }
  for (const g of flag('as-baked') ? [] : room.without ?? []) { const l = []; for (const node of doc.getRoot().listNodes()) for (const p of node.getMesh()?.listPrimitives() ?? []) { if (!g.skins.includes(p.getMaterial()?.getName())) continue; const a = p.getAttribute('POSITION'), m = new THREE.Matrix4().fromArray(node.getWorldMatrix()), v = new THREE.Vector3(), e = [], at = new Float32Array(a.getCount() * 3); for (let i = 0; i < a.getCount(); i++) v.fromArray(a.getElement(i, e)).applyMatrix4(m).toArray(at, i * 3); const ix = p.getIndices(), r = without(at, ix.getArray(), g.box); if (!r.tris) continue; ix.setArray(new (ix.getArray().constructor)(r.index)); l.push(`${r.pieces} pieces of "${node.getName()}", ${r.tris} triangles`) } say(`${name}: left out, ${g.what}: ${l.join('; ') || 'nothing found'}`) }
  for (const m of doc.getRoot().listMaterials()) m.setExtras({ skin: m.getName() })
  await doc.transform(dedup(), weld(), prune({ keepAttributes: true, keepLeaves: true, keepExtras: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeNormal: 12, quantizeTexcoord: 16, quantizationVolume: 'scene' }))
  const out = await io.writeBinary(doc), file = put(OUT, `${own ? 'rings-' : ''}${name.replace('.glb', '')}`, 'glb', out)
  say(`${name}${own ? ', the rings alone' : ''}: ${f.tris.toLocaleString('en')} triangles, ${mb(out.length)}`); sizes[`${own ? 'rings ' : ''}${name}`] = out.length
  return { file: url(`rooms/${id}`, file), tris: f.tris, bounds: f.bounds, lit: f.lit, solid: f.solid }
}

const near = async (packed, level, face, source, w, h, colours) => {
  const b = await back(packed, level, face); let e = 0, n = 0, most = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, s = colours ? source[i * 4 + 1] / 255 : light(source, i * 3), g = b.hdr ? 0.2126 * full(b.data[i * 4]) + 0.7152 * full(b.data[i * 4 + 1]) + 0.0722 * full(b.data[i * 4 + 2]) : b.data[i * 4 + 1] / 255; const d = colours ? Math.abs(g - s) : Math.abs(g - s) / (s + 0.02); e += d; n++; if (d > most) most = d }
  return { mean: e / n, most }
}

let lit = null, solid = null
/** The same room at another hour: a file of that hour is packed just as the evening's, and named by the evening's address (engine/light.ts asks for it when the hour turns). */
const HOURS = args.find((a) => a.startsWith('--hours='))?.slice(8) ?? (has('hours') ? path.join(dir, 'hours') : null), hourly = HOURS ? ['night', 'day'].filter((h) => fs.existsSync(path.join(HOURS, h))).map((h) => ({ h, at: path.resolve(HOURS, h) })) : [], turned = {}
const alike = (a, b, f) => { if (a.w !== b.w || a.h !== b.h) throw new Error(`${f}: ${b.w} × ${b.h}, but the evening has ${a.w} × ${a.h}`); return b }
const atHours = async (f, evening, pan, make) => { for (const { h, at } of hourly) { const own = path.join(at, f); if (!fs.existsSync(own)) { say(`${f}: by ${h} as by evening`); continue } (turned[h] ??= {})[evening] = await make(alike(pan, npy(own), f), h); say(`${f}: ${h}`) } }
if (want('shape')) { const a = await shape('room.glb'); lit = a.lit; solid = a.solid; Object.assign(change, { glb: a.file, tris: a.tris, bounds: a.bounds })
  if (room.door) { const open = seenFrom(a.solid.filter((p) => !p.node.startsWith('door')), room.door), shut = seenFrom(a.solid, room.door); change.door = Object.fromEntries(Object.keys(shut).map((n) => [n, open[n] && shut[n] ? Math.min(open[n].near, shut[n].near) : ((open[n] ?? shut[n])?.near ?? null)])) }
  const fileOf = (name) => (name === 'mid' && room.middle ? room.middle : `${name}.glb`)
  for (const name of ['mid', 'distant', 'far']) { if (has(fileOf(name))) { const b = await shape(fileOf(name)); Object.assign(change, { [name]: b.file, [`${name}Tris`]: b.tris }) } else Object.assign(change, { [name]: undefined, [`${name}Tris`]: undefined }) }
  if (room.lists) { const names = room.lists.files, files = [], cells = new Set(); for (const f of names) { files.push(f === 'room.glb' ? change.glb : f === 'far.glb' ? change.far : (await shape(f)).file); for (const n of (await io.read(path.join(dir, f))).getRoot().listNodes()) if (n.getMesh() && n.getName().includes('@')) cells.add(n.getName().split('@').at(-1)) } change.lists = { files, cells: cellsOf(room.lists, [...cells]) }
    if (rings) { const own = [], all = change.lists.cells, most = Object.values(all).reduce((a, b) => a.map((x, i) => Math.max(x, b[i]))); for (const f of names) own.push((await shape(f, true)).file); change.rings = { glb: own[names.indexOf('room.glb')], lists: { files: own, cells: Object.fromEntries(Object.keys(rings).map((c) => [c, all[c] ?? most])) }, turns: rings }; change.lists.cells = Object.fromEntries(Object.entries(all).filter(([c]) => !rings[c])) } }
  else if (room.steps && change.mid && change.far) change.lists = { files: [change.glb, change.mid, change.far], cells: cellsFromSteps(told('steps'), widths((await io.read(path.join(dir, 'room.glb'))).getRoot().listNodes())) }
  else change.lists = undefined }

if (want('shape') && has('people.json') && has('light.npy')) {
  const q = JSON.parse(fs.readFileSync(path.join(dir, 'people.json'), 'utf8')), lit_ = litUnder(q.people, solid, npy(path.join(dir, 'light.npy'))), none = q.people.filter((_, i) => !lit_[i]); if (none.length) throw new Error(`no lit floor under ${none.map((p) => `${p.who} at ${p.at}`).join('; ')}`)
  const b = await shape(q.glb); change.crowd = { file: b.file, lists: q.lists, metres: q.metres, fade: q.fade, ...(q.shade && { shade: q.shade }), people: q.people.map((p, i) => ({ ...p, lit: atLeast(lit_[i], q.least) })) }; say(`${q.people.length} people`)
}

if (want('light') && has('light.npy')) {
  if (!lit || !solid) { const f = facts(await io.read(path.join(dir, 'room.glb'))); lit = f.lit; solid = f.solid }
  // the other shapes of a flight and of the outside have places of their own in the light: they are used as well, or the light of their neighbours is written over them
  if (room.alone || id === 'outside') for (const f of new Set([room.middle ?? 'mid.glb', 'distant.glb', 'far.glb', ...(room.lists?.files ?? [])])) if (f !== 'room.glb' && has(f)) lit = [...lit, ...facts(await io.read(path.join(dir, f))).lit]
  const raw = npy(path.join(dir, 'light.npy')); let map = raw; const calms = flag('as-baked') ? [] : room.calm ?? [], face = calms.length ? surfaceOf(solid, map.w, map.h) : null, clear = calms.length ? clearIn(solid, through()) : null; for (const calm of calms) { const come = arriving(face, calm.skins, lamps, clear), was = restless(map, solid, face), c = calmed(map, solid, { ...calm, share: come.share }, face), is = restless(c, solid, face); map = c
    if (calm.told) for (const k of calm.skins) { let held = 0, told = 0; const i = face.names.indexOf(k); for (let j = 0; j < face.own.length; j++) if (face.own[j] === 2 && face.skin[j] === i) { held += light(c.data, j * 3); told += come.light[j] } const f = Math.min(calm.told, Math.max(1, told / held)); for (let j = 0; j < face.own.length; j++) if (face.own[j] && face.skin[j] === i) for (let q = 0; q < 3; q++) c.data[j * 3 + q] *= f; say(`${k}: the lamps bring ${(told / held).toFixed(2)} times the light stored; raised ${f.toFixed(2)} times`) }
    say(`light calmed on ${calm.skins.length} skins: ${((100 * c.changed) / c.points).toFixed(0)} % of ${c.points.toLocaleString('en')} points changed, by ${(100 * c.moved).toFixed(0)} % in the mean, over ${(100 * c.reach).toFixed(0)} cm in the mean; neighbours differ by ${calm.skins.map((k) => `${k} ${(100 * was[k].half).toFixed(0)} > ${(100 * is[k].half).toFixed(0)} %`).join(', ')}`) }
  const { levels, used, black } = lightLevels(map, lit), packed = join(await Promise.all(levels.map(async (l) => [await hdr(l.rgb, l.w, l.h, 2)])), map.w, map.h), e = await near(packed, 0, 0, levels[0].rgb, map.w, map.h)
  change.light = url(`rooms/${id}`, put(OUT, 'light', 'ktx2', packed)); sizes.light = packed.length
  if (rings) { const small = tiles(light1, levels[0]), l = lightLevels(small, [{ uv: light1.uv(), index: Uint32Array.from({ length: light1.count * 3 }, (_, i) => Math.floor(i / 3)) }]).levels, file = join(await Promise.all(l.map(async (q) => [await hdr(q.rgb, q.w, q.h, 2)])), small.w, small.h); change.rings.light = url(`rooms/${id}`, put(OUT, 'rings-light', 'ktx2', file)); say(`the rings: ${light1.count} points of the light, ${mb(file.length)}`) }
  if (calms.length && hourly.length) throw new Error('a room whose light is calmed has no other hours yet')
  await atHours('light.npy', change.light, raw, async (m, h) => { const q = lightLevels(m, lit).levels, file = join(await Promise.all(q.map(async (l) => [await hdr(l.rgb, l.w, l.h, 2)])), m.w, m.h)
    if (rings) { const small = tiles(light1, q[0]), l = lightLevels(small, [{ uv: light1.uv(), index: Uint32Array.from({ length: light1.count * 3 }, (_, i) => Math.floor(i / 3)) }]).levels; (turned[h] ??= {})[change.rings.light] = url(`rooms/${id}`, put(OUT, `rings-light-${h}`, 'ktx2', join(await Promise.all(l.map(async (x) => [await hdr(x.rgb, x.w, x.h, 2)])), small.w, small.h))) }
    return url(`rooms/${id}`, put(OUT, `light-${h}`, 'ktx2', file)) })
  say(`light: ${map.w} × ${map.h}, ${(used * 100).toFixed(0)} % used, ${(black * 100).toFixed(2)} % of it black, ${mb(packed.length)}, off by ${(e.mean * 100).toFixed(2)} % in the mean`)
}

if (room.polished?.panes && !flag('as-baked') && (want('light') || want('beams'))) {
  solid ??= facts(await io.read(path.join(dir, 'room.glb'))).solid; const f = room.polished, l = room.beams.slice(f.panes[0], f.panes[1] + 1), seen = panesSeen(l, f.open, f.y, clearIn(solid, [...through(), ...f.skins])), packed = gzipSync(Buffer.from(seen.buffer), { level: 9 })
  room.polished = { ...f, seen: url(`rooms/${id}`, put(OUT, 'panes', 'bin', packed)) }; say(`${l.length} wide lamps mirrored by the floor, ${((100 * seen.reduce((a, b) => a + b, 0)) / seen.length / 255).toFixed(0)} % of them seen from it in the mean, ${mb(packed.length)}`)
}

if (room.apart && room.beams?.length && !lampsOnly(room.beams) && (want('shape') || want('beams'))) {
  const r = await namesOfRoom(dir, room.beams, change.bounds ?? facts(await io.read(path.join(dir, 'room.glb'))).bounds, room.skins, room.moves); change.apart = true; change.named = url(`rooms/${id}`, put(OUT, 'named', 'bin', r.file)); say(`${room.beams.length} lamps with a highlight of their own, named for ${r.named.cells.join(' × ')} cells, ${mb(r.file.length)}`)
} else if (want('shape') || want('beams')) { change.apart = undefined; change.named = undefined }

if (room.ways && (want('light') || want('parts'))) {
  const packed = change.light ?? JSON.parse(fs.readFileSync(path.join(ROOMS, 'index.json'), 'utf8')).rooms[id]?.light
  if (packed) {
    solid ??= facts(await io.read(path.join(dir, 'room.glb'))).solid
    const file = fs.readFileSync(path.join(PUBLIC, packed)), wide = file.readUInt32LE(20), tall = file.readUInt32LE(24), open = solid.filter((p) => p.uv && !p.node.startsWith('door')); change.lightParts = []
    for (const [name, eyes] of Object.entries(room.ways)) {
      const need = finest(open, eyes, wide, tall), part = partOf(file, need, wide, tall), again = readPart(part), at = put(OUT, `light-${name}`, 'part', part)
      change.lightParts.push({ from: room.approach?.[name] ?? eyes, file: url(`rooms/${id}`, at) }); say(`finest light from ${name}: ${((100 * again.count) / again.mask.length).toFixed(1)} % of the picture, ${mb(part.length)}`)
    }
  }
}

if (want('captures') && room.captures?.length) {
  change.captures = []; change.more = undefined; const folder = args.find((a) => a.startsWith('--around='))?.slice(9)
  if (room.rim && !folder) throw new Error('this room has an open rim: --around=<folder of the outside> is needed')
  const far = room.rim && (await (await import('./around.mjs')).around(path.resolve(folder)))
  for (const [k, c] of room.captures.entries()) {
    if (!has(c.file)) { say(`${c.file} is missing`); continue }
    let pan = npy(path.join(dir, c.file)); if (room.disc) { const r = unlamped(pan, c.at, room.disc); pan = r.pan; if (r.tone && !change.disc) change.disc = { ...room.disc, tone: r.tone.map((x) => +x.toFixed(3)) }; say(`${c.file}: its round lamp taken out, ${(100 * r.share).toFixed(1)} % of the light`) }
    const globe = c.globe ?? room.globe; if (globe) { const r = shaded(pan, c.at, globe); pan = r.pan; say(`${c.file}: the globe under its shade taken out, ${(100 * r.share).toFixed(1)} % of the light`) }
    if (far && !c.parts) { const r = rimmed(pan, c.at, room.hull, room.rim, far(room.rim.eye)); pan = r.pan; say(`${c.file}: ${(100 * r.share).toFixed(2)} % of it is the open rim, seen level from the works`) }
    const size = c.size ?? (pan.w >= 4096 ? 1024 : 512), base = toCube(pan, size), all = blurred(base, size), packed = join(await Promise.all(all.map((l) => Promise.all(l.faces.map((f) => hdr(f, l.size, l.size, 2))))), size, size, 6), e = await near(packed, 0, 0, base[0], size, size)
    const seen = (d) => { const [f, s, t] = faceOf(...d), n = size, x = Math.min(n - 1, Math.floor(((s + 1) / 2) * n)), y = Math.min(n - 1, Math.floor(((t + 1) / 2) * n)); let m = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) m = Math.max(m, light(base[f], (Math.min(n - 1, Math.max(0, y + j)) * n + Math.min(n - 1, Math.max(0, x + i))) * 3)); return m }
    const lamps = (room.lamps ?? []).map((l) => l.at.map((x, i) => x - c.at[i])).filter((d) => Math.hypot(...d) > 0.3), ways = { right: [1, 1, 1], 'mirrored west to east': [-1, 1, 1], 'mirrored north to south': [1, 1, -1], 'turned round': [-1, 1, -1], 'upside down': [1, -1, 1] }
    const score = Object.fromEntries(Object.entries(ways).map(([n, s]) => [n, lamps.reduce((a, d) => a + Math.log(1e-4 + seen(d.map((x, i) => x * s[i]))), 0) / Math.max(1, lamps.length)])), best = Object.entries(score).sort((a, b) => b[1] - a[1])[0]?.[0]
    const name = /^cap-\d+(?=\.npy$)/.exec(c.file)?.[0] ?? `cap-${k + 1}`, file = put(OUT, name, 'ktx2', packed); (c.spare ? (change.more ??= []) : change.captures).push({ file: url(`rooms/${id}`, file), at: c.at, size, ...(c.turns && { turns: c.turns }), ...(c.parts && { parts: c.parts }), ...(c.far && { far: true }) }); sizes[name] = packed.length
    if (hourly.length && (room.disc || globe || far)) throw new Error(`${c.file}: a picture that is mended has no other hours yet`)
    await atHours(c.file, url(`rooms/${id}`, file), pan, async (q, h) => { const none = absent(pan, q, c.at, room.lamps ?? [], room.soft, h), out = goneOut(pan, q); if (none.length || out > 0.1) throw new Error(`${c.file} by ${h}: ${(100 * out).toFixed(1)} % of what shines by evening has gone out; missing: ${none.join('; ') || 'nothing of the list'}`); return url(`rooms/${id}`, put(OUT, `${name}-${h}`, 'ktx2', join(await Promise.all(blurred(toCube(q, size), size).map((l) => Promise.all(l.faces.map((f) => hdr(f, l.size, l.size, 2))))), size, size, 6))) })
    say(`${c.file}: ${size} a face, ${mb(packed.length)}, off by ${(e.mean * 100).toFixed(2)} %, ${lamps.length ? `lamps are found ${best === 'right' ? 'where they are' : `only when the picture is ${best}`} (${Object.entries(score).map(([n, v]) => `${n} ${v.toFixed(1)}`).join(', ')})` : 'no lamps to compare'}`)
  }
}

if (want('captures') && has('sky-1.npy')) {
  const pan = npy(path.join(dir, 'sky-1.npy')), size = Math.min(2048, 2 ** Math.floor(Math.log2(pan.w / 4))), all = pyramid(toCube(pan, size), size).filter((l) => l.size >= 4), packed = join(await Promise.all(all.map((l) => Promise.all(l.faces.map((f) => hdr(f, l.size, l.size, 2))))), size, size, 6)
  change.sky = { file: url(`rooms/${id}`, put(OUT, 'sky', 'ktx2', packed)), size }; say(`sky: ${size} a face, ${mb(packed.length)}`)
}

if (want('flames') && typeof room.flames === 'string' && has(room.flames)) {
  const { data, w, h } = npy(path.join(dir, room.flames), 4), file = put(OUT, 'flames', 'bin', Buffer.from(data.buffer, data.byteOffset, data.byteLength)); if (w !== 4) throw new Error('flames: x, y, z and height are expected')
  change.flames = { file: url(`rooms/${id}`, file), count: h }; say(`flames: ${h}`)
}

const KEPT = path.join(here, '../../node_modules/.cache/skins'), level = flag('quick') ? 1 : 2, made = new Map()
const madeOf = new Map(), finger = (kind, own, pics) => { const print = sha(JSON.stringify([4, kind, level, own, pics.map((p) => (typeof p === 'string' ? sha(fs.readFileSync(p)) : p ?? null))])).slice(0, 24); madeOf.set(print, pics.filter((p) => typeof p === 'string')); return print }
// One share of the pictures that are not kept yet (--share=2/6): it only fills the store of pictures, so that several machines can make what one would make in a row. The first round lists them, the second makes its own.

/** How much of a lamp arrives at each point of a skin, one layer a lamp, four to a picture. Only a room whose lamps are drawn one by one can use it. */
if (room.apart && (want('light') || want('beams'))) for (const [name, { shadow: q }] of Object.entries(room.skins ?? {})) { if (!q) continue
  const m = bytes(path.join(dir, q.file)), layers = Math.ceil(m.c / 4), out = Buffer.alloc(m.w * m.h * 4 * layers); if (m.c !== q.beams.length || m.c > 8) throw new Error(`${q.file}: ${m.w} x ${m.h} with ${m.c} lamps, named are ${q.beams.length}; at most 8`)
  for (let i = 0; i < m.w * m.h; i++) for (let k = 0; k < m.c; k++) out[((k >> 2) * m.w * m.h + i) * 4 + (k & 3)] = m.data[i * m.c + k]
  const packed = gzipSync(out, { level: 9 }); (change.shades ??= {})[name] = { file: url(`rooms/${id}`, put(OUT, `shade-${name}`, 'bin', packed)), size: m.w, tall: m.h, layers, box: q.box, beams: q.beams }; say(`shadows of ${q.beams.filter((n) => n >= 0).length} lamps on ${name}, ${mb(packed.length)}`)
}

let round = null; const balls = async () => (round ??= has('room.glb') ? ballsOf((solid ??= facts(await io.read(path.join(dir, 'room.glb'))).solid).filter((s) => { const g = room.skins[s.skin]?.glow; return typeof g === 'string' || Array.isArray(g) })) : [])
let sheets = null; const backed = async () => (sheets ??= has('room.glb') ? backedOf((solid ??= facts(await io.read(path.join(dir, 'room.glb'))).solid).filter((s) => room.skins[s.skin]?.cut)) : [])
const share = args.find((a) => a.startsWith('--share='))?.slice(8).split('/').map(Number), open = new Map(); let listing = false, ours = null
const complete = (print) => { const f = (x) => path.join(KEPT, `${print}.${x}`); return ['ktx2', 'size', 'steps'].every((x) => fs.existsSync(f(x))) && JSON.parse(fs.readFileSync(f('steps'), 'utf8')).every((k) => fs.existsSync(f(`step${k}`))) }
const skinsOnce = async () => { for (const [name, s] of Object.entries(room.skins ?? {})) {
  const { skin: own, at, key } = skinOf(dir, id, name, s), safe = key.replace(/[^a-z0-9-]+/gi, '-').toLowerCase()
  if (own.blend === 'add' && own.glow) delete own.cut // what is added is only its glow, and that lies where the cut would lie
  const out = { metres: Array.isArray(own.metres) ? own.metres : [own.metres ?? 1, own.metres ?? 1], normalScale: own.normalScale ?? 1 }, done = [], lit = typeof own.glow === 'string' ? at(own.glow) : null
  const one = async (kind, print, levels, colour, name = kind) => {
    if (listing) { if (!complete(print)) open.set(print, Math.max(0, ...(await Promise.all(madeOf.get(print).map((f) => sharp(f).metadata()))).map((m) => m.width * m.height))); return }
    if (ours && !ours.has(print)) return
    const began = Date.now()
    if (made.has(print)) { const m = made.get(print); out[kind] = m.ktx2; out.files = { ...(out.files ?? {}), [name]: m.files }; done.push(`${kind} as before`); return }
    const kept = (x) => path.join(KEPT, `${print}.${x}`), there = (x) => fs.existsSync(kept(x)) && !flag('again'), keep = (x, b) => { fs.mkdirSync(KEPT, { recursive: true }); fs.writeFileSync(kept(x), b); return b }, notes = []; let l = null; const all = async () => (l ??= await levels())
    let packed = null
    { if (there('ktx2')) packed = fs.readFileSync(kept('ktx2')); else { const v = await all(); packed = keep('ktx2', join(await Promise.all(v.map(async (x) => [await ldr(x.data, x.w, x.h, colour, level)])), v[0].w, v[0].h)); notes.push(`${((Date.now() - began) / 1000).toFixed(0)} s, off ${((await near(packed, 0, 0, v[0].data, v[0].w, v[0].h, true)).mean * 255).toFixed(1)}/255`) } }
    if (!there('steps')) { const v = await all(); keep('size', JSON.stringify([v[0].w, v[0].h])); keep('steps', JSON.stringify(steps(v))) }
    const order = JSON.parse(fs.readFileSync(kept('steps'), 'utf8')).reverse(), files = []
    for (const [i, k] of order.entries()) { const x = `step${k}`; if (!there(x)) keep(x, k === 0 && i > 0 && there('fine') ? fs.readFileSync(kept('fine')) : await stepOf(name, await all(), k, i === 0, Boolean(colour && (own.cut || lit)), flag('quick') ? 2 : 5)); files.push([k, fs.readFileSync(kept(x))]) }
    const [w, h] = JSON.parse(fs.readFileSync(kept('size'), 'utf8')), m = { ktx2: packed && url('skins', put(SKINS, `${safe}-${kind}`, 'ktx2', packed)), files: { w, h, steps: files.map(([k, b]) => [k, url('skins', put(SKINS, `${safe}-${name}-step${k}`, 'skin', b))]) } }
    made.set(print, m); if (m.ktx2) out[kind] = m.ktx2; out.files = { ...(out.files ?? {}), [name]: m.files }; done.push(`${kind} ${w} × ${h} ${files.map(([, b]) => mb(b.length)).join(' + ')}${packed ? `, KTX2 ${mb(packed.length)}` : ''} ${notes.join(' ')}${Date.now() - began > 5000 ? ` in all ${((Date.now() - began) / 1000).toFixed(0)} s` : ''}`)
  }
  const hollow = typeof own.hollow === 'string' ? at(own.hollow) : null, deep = typeof own.deep === 'string' ? at(own.deep) : null, flat = typeof own.colour !== 'string', relief = ['normal', 'rough', 'metal'].some((k) => typeof own[k] === 'string'), four = { normal: at(own.normal), rough: at(own.rough), metal: at(own.metal), hollow: hollow && flat ? hollow : 1, normalScale: out.normalScale }
  let painted = null, both = null; const paint = () => (painted ??= colourLevels(at(own.colour), { cut: own.cut, glow: lit, hollow, deep })), press = () => (both ??= reliefLevels(four))
  if (!flat) await one('colour', finger('colour', { cut: own.cut, ...(lit && !own.cut && !deep && { wide: await finer(at(own.colour), lit) }) }, [at(own.colour), lit, hollow, deep]), paint, true); else out.colourFactor = own.colour ?? [0.5, 0.5, 0.5]
  if (lit) out.glowColour = own.glowColour ?? [1, 1, 1]; else if (Array.isArray(own.glow)) out.glowFactor = own.glow
  if ((out.glowColour || out.glowFactor) && (own.ball ?? (await balls()).includes(name))) out.ball = true
  for (const k of ['cut', 'once', 'thick', 'reach', 'f0', 'tint', 'blend']) if (own[k] !== undefined) out[k] = own[k]
  { const both = own.twoSided ?? (own.cut && (await backed()).includes(name) ? false : undefined); if (both !== undefined) out.twoSided = both }
  if (relief) {
    if (typeof own.normal === 'string') await one('normal', finger('normal', {}, [four.normal]), async () => (await press()).normals, false)
    await one('orm', finger('orm', { normalScale: out.normalScale }, [four.normal, four.rough, four.metal, four.hollow]), async () => (await press()).orm, false, 'rm')
  } else { out.roughFactor = own.rough ?? 0.5; out.metalFactor = own.metal ?? 0 }
  if (listing) continue; if (ours) { if (done.length) say(`skin ${key}: ${done.join(', ')}`); continue }
  change.names = { ...(change.names ?? {}), [name]: key }; index(ROOMS, (v) => { v.skins[key] = out }); say(`skin ${key}: ${done.join(', ')}`)
}
}
if (want('skins')) {
  if (share) { listing = true; await skinsOnce(); listing = false; ours = mine(open, ...share); say(`${open.size} pictures are not kept yet, ${ours.size} of them are made here`) }
  await skinsOnce(); if (share) process.exit(0)
}

index(ROOMS, (v) => {
  const was = v.rooms[id] ?? {}, names = { ...(was.skins ?? {}), ...(change.names ?? {}) }; delete change.names
  v.rooms[id] = { ...was, archive: archiveOf(id), covers: room.covers, hull: room.hull, lamps: room.lamps ?? [], moves: room.moves ?? {}, waits: waiting.includes(id) || undefined, stands: room.stands ?? {}, ...(room.outer && { outer: room.outer }), ...(room.bend && { bend: room.bend }), ...(room.shut && { shut: room.shut }), ...(room.expose !== undefined && { expose: room.expose }), gleams: gleamsOf(room.skins), ...(room.aims !== undefined && { aims: room.aims }), ...(room.polished && { polished: room.polished }), ...(room.wakes && { wakes: room.wakes }), ...(room.above !== undefined && { above: room.above }), ...(room.pit !== undefined && { pit: room.pit }), ...(room.beams && { beams: room.beams }), forWorks: room.forWorks, ...(room.less && { less: room.less }), ...(room.turned && { turned: room.turned }), motion: told('motion'), blocked: room.blocked?.length ? room.blocked.flatMap((b) => { if (!isOutline(b)) throw new Error(`blocked: "${b.what}" is no outline`); return discsOf(b) }) : undefined, planted: room.planted?.length ? room.planted.map(plotOf) : undefined, turns: rings ? undefined : room.turns, ...(room.sees && { sees: room.sees }), ...(room.from && { from: room.from }), alone: room.alone || undefined, dusk: room.dusk?.length === 3 ? room.dusk : undefined, ...change, skins: Object.fromEntries(Object.entries(names).filter(([n]) => room.skins?.[n] !== undefined)) }
  { // the other hours: what was packed just now, and of before only what stands for a file that is still the evening's
    const r = v.rooms[id], now = new Set([r.light, r.rings?.light, ...(r.captures ?? []).map((c) => c.file), ...(r.more ?? []).map((c) => c.file)]), all = {}; for (const h of ['night', 'day']) { const m = Object.fromEntries(Object.entries({ ...(was.hours?.[h] ?? {}), ...(turned[h] ?? {}) }).filter(([k]) => now.has(k))); if (Object.keys(m).length) all[h] = m }
    if (Object.keys(all).length) r.hours = all; else delete r.hours
  }
  const bare = halfPacked(v.rooms[id].skins, v.skins); if (bare.length) { console.error(`\nNOT PACKED: ${id} has skins without the pictures for a machine without the helpers:\n- ${bare.join('\n- ')}\nPack its skins again (--skins).\n`); process.exit(1) }
  const r = v.rooms[id], shapes = [...new Set([r.glb, r.mid, r.distant, r.far, ...(r.lists?.files ?? []), r.crowd?.file])].filter(Boolean), all = [...shapes, r.light, r.flames?.file, r.sky?.file, ...(r.captures ?? []).map((c) => c.file), ...new Set(Object.values(r.skins).flatMap((k) => ['colour', 'normal', 'orm'].map((x) => v.skins[k]?.[x])))].filter(Boolean)
  const sum = (l) => [...new Set(l)].reduce((s, f) => { const p = path.join(PUBLIC, f); return s + (fs.existsSync(p) ? weigh(p) : 0) }, 0), rest = [...shapes, r.light, r.flames?.file, ...(r.captures ?? []).map((c) => c.file)].filter(Boolean)
  const px = (2 * Math.tan(Math.PI / 6)) / 1080, first = [], later = []
  for (const [n, k] of Object.entries(r.skins)) { const s = v.skins[k], near = r.door?.[n]; for (const f of Object.values(s?.files ?? {})) { const list = f.steps ?? [[1, f.small], ...(f.fine ? [[0, f.fine]] : [])], most = list[0][0], need = r.door ? Math.min(most, near ? Math.max(0, Math.floor(Math.log2((near * px) / Math.min(s.metres[0] / f.w, s.metres[1] / f.h)) + 0.2)) : most) : most, least = Math.max(...list.map(([l]) => l).filter((l) => l <= need)); for (const [l, u] of list) (l >= least ? first : later).push(u) } }
  const top = r.door && r.light && fs.existsSync(path.join(PUBLIC, r.light)) ? Number(fs.readFileSync(path.join(PUBLIC, r.light)).readBigUInt64LE(88)) : 0
  const part = Math.max(0, ...(r.lightParts ?? []).map((p) => sum([p.file])))
  r.bytes = { ktx2: sum(all), first: sum([...rest, ...first]) - top + part, fine: sum(later.filter((u) => !first.includes(u))) + top }; say(`${id}: ${mb(r.bytes.first)} before the door opens, ${mb(r.bytes.fine)} for the finer steps; as KTX2 ${mb(r.bytes.ktx2)}`)
})
{
  const all = table('content/cases.json'), own = casesOf(room), next = Object.fromEntries(Object.entries({ ...all, [id]: own }).filter(([, v]) => Object.keys(v).length).sort(([x], [y]) => (x < y ? -1 : 1)))
  if (JSON.stringify(all) !== JSON.stringify(next)) { fs.writeFileSync(path.join(META, 'content/cases.json'), `${JSON.stringify(next, null, 1)}\n`); say(`cases: ${Object.keys(own).length}, told to the staff pages`) }
}
