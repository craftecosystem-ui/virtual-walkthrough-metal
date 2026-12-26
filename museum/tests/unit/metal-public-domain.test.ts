import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { heldBack, licenceFaults, licenceOf } from '../../scripts/pieces/licence.mjs'
import { checkRecord, normalizePiece } from '../../src/metal/content/check'
import { creditLine, creditParts, licenceUrl, sourceLink } from '../../src/metal/ui/content'

const MARK = 'https://creativecommons.org/publicdomain/mark/1.0/', SMK = 'Statens Museum for Kunst'
const about = (n: string, year: string) => ({ size: [['height', 83]], holder: `${SMK}, Copenhagen`, number: n, author: SMK, changes: ['lighter'], sources: [['The museum’s page', `https://open.smk.dk/artwork/image/${n}`]], licence: 'Public domain', licenceLink: MARK, link: `https://open.smk.dk/artwork/image/${n}`, credit: `${SMK}, Copenhagen, ${n}. Acquired ${year}. 3D model: Public domain, ${SMK}.`, sacred: false, weapon: false, grave: false })
const facts = { smkKMS5250: about('KMS5250', '1883'), smkDEP48: about('DEP48', '1929') }, ids = Object.keys(facts) as (keyof typeof facts)[]
const works = { smkKMS5250: { title: 'The Panther Hunter', making: 'Cast in 1873.', text: 'A hunter raises his spear.', material: 'Bronze' }, smkDEP48: { title: 'Bust of Cosimo I de’ Medici', making: 'The bust is of bronze.', text: 'Cosimo wears armour.', material: 'Bronze' } }
const set = { words: { 'change.lighter': { en: 'made lighter' } }, works, facts }, step = { triangles: 9, bytes: 9, pictures: { colour: ['512x512'] } }
const list = { works: ids.map((id, k) => ({ id, room: 'copper', spot: k + 2, title: id, holder: facts[id].holder, owner: facts[id].holder, height: 0.8, width: 0.5, depth: 0.3, licence: 'Public domain', link: facts[id].link, files: { far: step, near: step, full: step } })) }, plan = { stands: [{ id: 'copper-2' }, { id: 'copper-3' }] }

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'metal-mark-')), world = path.join(root, 'src/metal/world'); test.after(() => fs.rmSync(root, { recursive: true, force: true }))
for (const d of ['scripts/pieces', 'scripts/plan', 'scripts/words']) fs.cpSync(d, path.join(root, d), { recursive: true }); for (const d of ['world', 'content', 'i18n/labels']) fs.mkdirSync(path.join(root, 'src/metal', d), { recursive: true }); fs.writeFileSync(path.join(world, 'rests.json'), '{}')
const run = (script: string, ...given: (string | object)[]) => { const r = spawnSync(process.execPath, [path.join(root, script), ...given.map((v, k) => { if (typeof v === 'string') return v; const f = path.join(root, `in-${k}.json`); fs.writeFileSync(f, JSON.stringify(v)); return f })], { encoding: 'utf8' }); return { code: r.status, said: r.stdout + r.stderr } }
const label = (v: object) => run('scripts/words/labels.mjs', 'en', v), take = (w: object = list, v: object = set) => run('scripts/pieces/take.mjs', w, plan, v)
const but = (change: object) => ({ ...set, facts: { ...facts, smkDEP48: { ...facts.smkDEP48, ...change } } }), read = (f: string) => JSON.parse(fs.readFileSync(path.join(root, 'src/metal', f), 'utf8'))

test('two works of the museum in Copenhagen come through both imports, marked “Public domain”', () => {
  const a = label(set), b = take(); assert.equal(a.code, 0, a.said); assert.equal(b.code, 0, b.said); assert.equal(read('i18n/labels/facts.json').smkDEP48.licence, 'Public domain'); const got = read('world/collection.json'); assert.deepEqual(got.map((p: { id: string }) => p.id), ids)
  for (const p of got) {
    const q = normalizePiece(p); assert.equal(q.license, 'Public domain'); assert.deepEqual(checkRecord(q).filter((x) => x.level === 'block'), []); assert.equal(creditLine(q), facts[p.id as keyof typeof facts].credit); assert.match(creditLine(q), /Public domain, Statens Museum for Kunst/)
    assert.equal(creditParts(q)[1], 'Public domain'); assert.equal(licenceUrl(q.license), MARK); assert.equal(sourceLink(q), facts[p.id as keyof typeof facts].link)
  }
})
test('share-alike, non-commercial and unknown licences are refused', () => {
  for (const licence of ['CC BY-SA 4.0', 'CC BY-NC 4.0', 'CC BY-NC-SA 4.0', 'CC BY 3.0', 'Free', 'public domain', 'PD', 'constructor', '']) { assert.equal(licenceOf(licence), undefined); const r = label(but({ licence })); assert.equal(r.code, 1, licence); assert.match(r.said, licence ? /not one that may be shown/ : /no licence/) }
  const r = take({ works: [{ ...list.works[0], licence: 'CC BY-SA 4.0' }, list.works[1]] }); assert.match(r.said, /1 works taken , left out: smkKMS5250 copper 2: licence CC BY-SA 4\.0/); assert.throws(() => normalizePiece({ ...read('world/collection.json')[0], license: 'CC BY-SA 4.0' }))
  const s = take(list, but({ licence: 'CC BY-SA 4.0' })); assert.notEqual(s.code, 0); assert.match(s.said, /not one that may be shown/); const two = take(list, but({ licence: 'CC0 1.0', licenceLink: 'https://creativecommons.org/publicdomain/zero/1.0/' })); assert.notEqual(two.code, 0); assert.match(two.said, /the list says Public domain, its label CC0 1\.0/)
})
test('the mark counts only from the museum that holds the work, with its words and a link', () => {
  const say = (change: object) => licenceFaults('x', { ...facts.smkDEP48, ...change }).join(); assert.equal(say({}), '')
  assert.match(say({ author: 'A stranger' }), /only when the museum/); assert.match(say({ holder: null }), /no museum is named/); assert.match(say({ credit: `${SMK}, Public domain.` }), /does not say/); assert.match(say({ link: '' }), /without a link/); assert.match(say({ licenceLink: 'https://creativecommons.org/publicdomain/zero/1.0/' }), /link of its licence/)
  assert.equal(label(but({ author: 'A stranger' })).code, 1); const p = normalizePiece({ ...read('world/collection.json')[0], source: undefined }); assert.ok(checkRecord(p).some((x) => x.level === 'block' && x.field === 'source'))
})
test('a work whose label or facts hold it back stops both imports, and nothing is written', () => {
  const why = 'The owner has still to allow it.', before = fs.readFileSync(path.join(root, 'src/metal/i18n/labels/facts.json'), 'utf8'), shown = fs.readFileSync(path.join(world, 'collection.json'), 'utf8')
  for (const v of [but({ held: why }), but({ held: '' }), { ...set, works: { ...works, smkDEP48: { ...works.smkDEP48, held: why } } }]) for (const r of [label(v), take(list, v)]) { assert.notEqual(r.code, 0); assert.match(r.said, /smkDEP48 is held back and cannot be taken: (The owner has still to allow it\.|no reason told)/) }
  const r = take({ works: [list.works[0], { ...list.works[1], held: '' }] }); assert.notEqual(r.code, 0); assert.match(r.said, /smkDEP48 is held back and cannot be taken: no reason told/); assert.equal(fs.readFileSync(path.join(root, 'src/metal/i18n/labels/facts.json'), 'utf8'), before); assert.equal(fs.readFileSync(path.join(world, 'collection.json'), 'utf8'), shown)
  assert.deepEqual(heldBack('x', {}, null, undefined), [])
})
test('a work that the list itself holds back is left out and named, the others are taken', () => {
  const why = 'The owner has still to allow it.', r = take({ works: [list.works[0], { ...list.works[1], held: why }] }); assert.equal(r.code, 0, r.said)
  assert.match(r.said, /1 works taken/); assert.match(r.said, /smkDEP48 .*: held back, The owner has still to allow it\./); assert.deepEqual(read('world/collection.json').map((p: { id: string }) => p.id), [list.works[0].id])
})
test('everything that is on show passes the same rules', () => {
  const all = JSON.parse(fs.readFileSync('src/metal/i18n/labels/facts.json', 'utf8')) as Record<string, object>, shown = JSON.parse(fs.readFileSync('src/metal/world/collection.json', 'utf8')) as { id: string; license: string }[]; assert.ok(shown.length > 200)
  assert.deepEqual(shown.flatMap((p) => [...licenceFaults(p.id, all[p.id]), ...heldBack(p.id, p, all[p.id])]), [])
})
test('the credit keeps its order where a page is read from right to left', () => {
  for (const f of ['app/credits/page.tsx', 'app/guide/page.tsx', 'src/metal/ui/Inspect.tsx']) assert.match(fs.readFileSync(f, 'utf8'), /<span lang="en" dir="ltr">\{owed\[0\]\}/, f)
})
