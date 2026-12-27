import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { BY_PERMISSION as allowed, licenceFaults, licenceOf, PERMITTED } from '../../scripts/pieces/licence.mjs'
import { checkRecord, normalizePiece } from '../../src/metal/content/check'
import { creditLine, creditParts, licenceUrl, sourceLink } from '../../src/metal/ui/content'
import { BY_PERMISSION, PIECES } from '../../src/metal/world/collection'

const id = '02ec408b', link = 'https://sketchfab.com/3d-models/cryostat-02ec408b09f146cf9643a03014522c04', holder = 'Jagiellonian University Museum, Collegium Maius'
const facts = { holder, author: 'Virtual Museums of Małopolska', licence: PERMITTED, link, credit: `${holder}. 3D model: Virtual Museums of Małopolska. ${PERMITTED}.` }
const piece = (change: object = {}) => normalizePiece({ id, kind: 'stone-piece', title: 'Cryostat', text: 'An instrument.', material: 'Metal', height: 0.33, model: `/pieces/${id}`, credit: facts.credit, source: link, license: PERMITTED, confirmed: true, ...change })
const blocks = (change: object = {}) => checkRecord(piece(change)).filter((x) => x.level === 'block').map((x) => x.field)

test('the list of permissions is one and the same for the imports and the museum', () => { assert.deepEqual([...allowed], [...BY_PERMISSION]) })
test('a work shown by permission passes with its holder, its page and the words, and has no licence page', () => {
  assert.equal(licenceOf(PERMITTED), PERMITTED); assert.deepEqual(licenceFaults(id, facts), []); assert.deepEqual(blocks(), [])
  const p = piece(); assert.equal(licenceUrl(p.license), null); assert.equal(creditLine(p), facts.credit); assert.equal(creditParts(p)[1], PERMITTED); assert.equal(sourceLink(p), link)
})
test('the permission holds for its own work alone, and never without holder, words or page', () => {
  const say = (change: object, of = id) => licenceFaults(of, { ...facts, ...change }).join()
  assert.match(say({}, '0c4ec0d5'), /no permission/); assert.match(say({ licenceLink: 'https://creativecommons.org/licenses/by/4.0/' }), /page of a licence/); assert.match(say({ holder: '' }), /who allowed it/); assert.match(say({ credit: `${holder}.` }), /does not say/); assert.match(say({ link: '' }), /without a link/)
  assert.match(say({ licence: 'CC BY 4.0', licenceLink: 'https://creativecommons.org/licenses/by/4.0/' }), /this museum alone/)
  assert.deepEqual(blocks({ id: '0c4ec0d5' }), ['license']); assert.deepEqual(blocks({ source: undefined }), ['source']); assert.deepEqual(blocks({ license: 'CC BY 4.0' }), ['license'])
})
test('nothing of such a work is offered to take away', () => {
  assert.match(fs.readFileSync('src/metal/ui/InRoom.tsx', 'utf8'), /BY_PERMISSION\.includes\(piece\.id\)\) return null/)
  for (const p of PIECES) assert.equal(p.license === PERMITTED, BY_PERMISSION.includes(p.id), p.id)
})
test('the panel says the permission in the language of the visitor', () => {
  assert.match(fs.readFileSync(new URL('../../src/metal/ui/Inspect.tsx', import.meta.url), 'utf8'), /'Shown by permission of the owner' \? <bdi lang=\{w\.lang\}>\{t\('work\.permission'\)\}/)
})
