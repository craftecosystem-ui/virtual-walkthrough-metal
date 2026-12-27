import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'metal-shared-')), out = path.join(root, 'src/metal/i18n/labels'); fs.mkdirSync(path.join(root, 'scripts/words'), { recursive: true }); fs.mkdirSync(out, { recursive: true })
fs.copyFileSync('scripts/words/labels.mjs', path.join(root, 'scripts/words/labels.mjs')); fs.mkdirSync(path.join(root, 'scripts/pieces')); fs.copyFileSync('scripts/pieces/licence.mjs', path.join(root, 'scripts/pieces/licence.mjs')); test.after(() => fs.rmSync(root, { recursive: true, force: true }))
const owed = { size: [], holder: null, number: null, author: 'A', changes: [], sources: [], credit: 'c', licence: 'CC0 1.0', licenceLink: 'https://creativecommons.org/publicdomain/zero/1.0/', link: 'n' }
const set = { words: {}, works: { a: { title: 'Owl', text: 'From Athens.' }, b: { title: 'Bull', text: 'From Thurii.' }, 'market-east-1': { title: 'Three coins', text: 'All struck.' } }, facts: { a: { ...owed, case: 'market-east-1' }, b: { ...owed, case: 'market-east-1' } } }
const take = (...lots: object[]) => { const files = lots.map((v, k) => { const f = path.join(root, `in-${k}.json`); fs.writeFileSync(f, JSON.stringify(v)); return f }); return execFileSync(process.execPath, [path.join(root, 'scripts/words/labels.mjs'), 'en', ...files], { encoding: 'utf8', stdio: 'pipe' }) }

test('a case that works share is entered with a label of its own and no facts', () => {
  assert.match(take(set), /en: 3 labels/); const f = JSON.parse(fs.readFileSync(path.join(out, 'facts.json'), 'utf8')); assert.equal(f.a.case, 'market-east-1'); assert.ok(!f['market-east-1'])
})
test('a case without a label, and a label that belongs to nothing, are refused', () => {
  const { 'market-east-1': _, ...bare } = set.works; assert.throws(() => take({ ...set, works: bare })); assert.throws(() => take({ ...set, works: { ...set.works, stray: { title: 'Stray' } } }))
})
test('the label card shows the case once, a line for each work, and marks the chosen one', () => {
  const s = fs.readFileSync('src/metal/ui/LabelText.tsx', 'utf8'); assert.match(s, /book\.inCase\(stand\)\.map/); assert.match(s, /aria-current=\{k === id \|\| undefined\}/); assert.match(s, /ours && !shared && said\.text/)
})
test('lots in files of their own are taken in one call, and none pushes the other out', () => {
  const { a, ...rest } = set.works, main = { words: { w: { en: 'word' } }, works: { a }, facts: { a: owed } }, market = { works: { ...rest, c: { title: 'Coin', text: 'Struck.' } }, facts: { b: { ...owed, case: 'market-east-1' }, c: { ...owed, case: 'market-east-1' } } }
  assert.match(take(main, market), /en: 4 labels, 1 words/); const got = JSON.parse(fs.readFileSync(path.join(out, 'en.json'), 'utf8')), f = JSON.parse(fs.readFileSync(path.join(out, 'facts.json'), 'utf8')); assert.deepEqual(Object.keys(got.works).sort(), ['a', 'b', 'c', 'market-east-1']); assert.equal(got.words.w, 'word'); assert.equal(f.c.case, 'market-east-1')
  assert.match(take(main, market, main), /en: 4 labels/); assert.throws(() => take(main, market, { works: { a: { title: 'Another owl', text: 'From Athens.' } }, facts: {} }), (e: { stdout: string }) => /a: told in two ways in the works/.test(e.stdout))
})
test('a text that was mended stays mended when its old lot is brought in again, and a new wording goes through', () => {
  const words = path.join(root, 'scripts/words/mended'); fs.mkdirSync(words, { recursive: true }); fs.writeFileSync(path.join(words, 'bn.json'), JSON.stringify({ 'a.text': { was: ['পুরোনো ৩ডি'], is: 'নতুন ৩ডি' } }))
  take({ words: {}, works: { a: { title: 'Owl', text: 'A 3D owl.' } }, facts: { a: owed } })
  const bring = (s: string) => { const f = path.join(root, 'bn.json'); fs.writeFileSync(f, JSON.stringify({ words: {}, works: { a: { title: 'পেঁচা', text: s } } })); execFileSync(process.execPath, [path.join(root, 'scripts/words/labels.mjs'), 'bn', f], { stdio: 'pipe' }); return JSON.parse(fs.readFileSync(path.join(out, 'bn.json'), 'utf8')).works.a.text }
  assert.equal(bring('পুরোনো 3D'), 'নতুন ৩ডি'); assert.equal(bring('অন্য 3D'), 'অন্য ৩ডি')
  for (const l of ['hi', 'bn']) { const own = JSON.parse(fs.readFileSync(`src/metal/i18n/labels/${l}.json`, 'utf8')).works; for (const [at, m] of Object.entries(JSON.parse(fs.readFileSync(`scripts/words/mended/${l}.json`, 'utf8'))) as [string, { was: string[]; is: string }][]) { const [id, k] = at.split('.'); if (own[id]?.[k]) assert.ok(!m.was.includes(own[id][k]), `${l} ${at}: the old wording is back`) } }
})
