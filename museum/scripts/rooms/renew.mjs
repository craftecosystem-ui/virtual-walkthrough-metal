import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { LIMITS, levelled, placed, strangers, weighed } from './stands.mjs'

const args = process.argv.slice(2), [from, list] = args.filter((a) => !a.startsWith('--')), only = args.includes('--check')
if (!from || !list) { console.log('node scripts/rooms/renew.mjs <folder of a room> <positions.json> [--check] [--quick]\nTakes in a room that was built anew, with new places for its stands. Nothing is written unless all of it is right.'); process.exit(1) }
const root = path.resolve(import.meta.dirname, '../..'), DRAWN = path.join(root, 'src/metal/world/drawn.json'), kept = [DRAWN, path.join(root, 'public/rooms/index.json'), path.join(root, 'src/metal/content/cases.json')], read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const stop = (l) => { console.log(`NOT taken in, nothing changed:\n- ${l.join('\n- ')}`); process.exit(1) }
for (const f of [path.join(from, 'room.json'), list]) if (!fs.existsSync(f)) stop([`${f} is not there`])
const triangles = (name) => { const f = name && path.join(from, name); if (!f || !fs.existsSync(f)) return 0; const b = fs.readFileSync(f), g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); return g.nodes.filter((n) => n.mesh !== undefined).reduce((s, n) => s + g.meshes[n.mesh].primitives.reduce((a, p) => a + g.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0), 0) }
const shapeOf = (f) => { if (!fs.existsSync(f)) return null; const h = fs.openSync(f, 'r'), b = Buffer.alloc(200); fs.readSync(h, b, 0, 200, 0); fs.closeSync(h); return b.toString('latin1').match(/shape['"]:\s*\((\d+),\s*(\d+)/)?.slice(1).map(Number) ?? null }

const room = ((r) => ({ ...r, stands: levelled(r.stands, Object.fromEntries(read(DRAWN).stands.map((s) => [s.id, s.floor]))) }))(read(path.join(from, 'room.json'))), what = { near: triangles('room.glb'), middle: triangles(room.middle ?? 'mid.glb') || undefined, far: triangles('far.glb'), light: shapeOf(path.join(from, 'light.npy')) }
const p = placed(read(DRAWN), room.id, read(list), room.stands ?? {}), w = weighed(what), told = strangers(room.stands, read(path.join(root, 'src/metal/world/collection.json')), (id) => JSON.stringify(read(path.join(root, 'src/metal/i18n/labels/en.json')).works?.[id] ?? '')), faults = [...p.faults, ...w.faults, ...told.filter((t) => !t.includes('the label of'))]
for (const t of told.filter((t) => t.includes('the label of'))) p.notes.push(t)
console.log(`${room.id}: ${what.near} / ${what.middle ?? '-'} / ${what.far} triangles, light ${what.light?.join(' x ')}`); for (const m of p.moved ?? []) console.log(`  ${m.id} moves by ${m.by.toFixed(2)} m`); for (const n of [...p.notes, ...w.notes]) console.log(`  note: ${n}`)
if (faults.length) stop(faults)
if (!read(path.join(import.meta.dirname, 'waiting.json')).includes(room.id)) stop([`${room.id} is not in waiting.json: a room that was built anew stays closed until it has been seen`])
if (only) { console.log('all right; nothing written (--check)'); process.exit(0) }

// the packer deletes the files it replaces, so the old ones stay linked in a folder of their own until all is done
const own = [path.join(root, 'public/rooms', room.id), path.join(root, 'public/skins')], aside = path.join(root, 'public/rooms', `.before-${room.id}`), names = (d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => fs.statSync(path.join(d, f)).isFile()) : [])
if (fs.existsSync(aside)) stop([`${aside} is left from a run that was broken off: its files belong back in ${own.join(' and ')}`])
own.forEach((d, i) => { fs.mkdirSync(path.join(aside, String(i)), { recursive: true }); for (const f of names(d)) fs.linkSync(path.join(d, f), path.join(aside, String(i), f)) })
const done = () => fs.rmSync(aside, { recursive: true, force: true })
const was = kept.map((f) => fs.readFileSync(f)), back = (why) => { kept.forEach((f, i) => fs.writeFileSync(f, was[i])); own.forEach((d, i) => { const old = new Set(names(path.join(aside, String(i)))); for (const f of names(d)) if (!old.has(f)) fs.rmSync(path.join(d, f)); for (const f of old) if (!fs.existsSync(path.join(d, f))) fs.linkSync(path.join(aside, String(i), f), path.join(d, f)) }); done(); console.log(`NOT taken in, everything as before: ${why}`); process.exit(1) }
const run = (...a) => spawnSync(process.execPath, a, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 })
try {
  const now = read(DRAWN), by = new Map(p.plan.stands.map((s) => [s.id, s])); let text = was[0].toString('utf8')
  for (const s of now.stands) { const q = by.get(s.id); if (JSON.stringify(s) === JSON.stringify(q)) continue; const a = JSON.stringify(s); if (text.split(a).length !== 2) throw new Error(`${s.id} is not found once in drawn.json`); text = text.replace(a, () => JSON.stringify(q)) }
  fs.writeFileSync(DRAWN, text)
  const t = run('--import', 'tsx', '--conditions=react-server', '--test', '--test-concurrency=1', 'tests/unit/metal-walk.test.ts', 'tests/unit/metal-tour.test.ts'); if (t.status !== 0) back(`with the new places the walks fail\n${t.stdout.split('\n').filter((l) => /^✖|Error/.test(l)).join('\n')}`)
  const k = run('scripts/rooms/pack.mjs', path.resolve(from), ...args.filter((a) => a === '--quick')); console.log(k.stdout.split('\n').filter((l) => /triangles|light:|cap-|NOT|^- |before the door/.test(l)).join('\n')); if (k.status !== 0 || /NOT packed|held back/.test(k.stdout)) back(`the packer stopped\n${k.stderr.slice(-1500)}`)
  const first = read(kept[1]).rooms[room.id].bytes.first; if (first > LIMITS.first) back(`${(first / 1048576).toFixed(0)} MB before the door opens, the limit is ${LIMITS.first / 1048576} MB`)
} catch (x) { back(x.message) }
done(); console.log(`${room.id} is taken in and waits, closed, until it has been seen`)
