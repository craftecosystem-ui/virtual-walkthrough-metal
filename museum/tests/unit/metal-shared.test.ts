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
const take = (v: object) => { const f = path.join(root, 'in.json'); fs.writeFileSync(f, JSON.stringify(v)); return execFileSync(process.execPath, [path.join(root, 'scripts/words/labels.mjs'), 'en', f], { encoding: 'utf8', stdio: 'pipe' }) }

test('a case that works share is entered with a label of its own and no facts', () => {
  assert.match(take(set), /en: 3 labels/); const f = JSON.parse(fs.readFileSync(path.join(out, 'facts.json'), 'utf8')); assert.equal(f.a.case, 'market-east-1'); assert.ok(!f['market-east-1'])
})
test('a case without a label, and a label that belongs to nothing, are refused', () => {
  const { 'market-east-1': _, ...bare } = set.works; assert.throws(() => take({ ...set, works: bare })); assert.throws(() => take({ ...set, works: { ...set.works, stray: { title: 'Stray' } } }))
})
test('the label card shows the case once, a line for each work, and marks the chosen one', () => {
  const s = fs.readFileSync('src/metal/ui/LabelText.tsx', 'utf8'); assert.match(s, /book\.inCase\(stand\)\.map/); assert.match(s, /aria-current=\{k === id \|\| undefined\}/); assert.match(s, /ours && !shared && said\.text/)
})
