import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import type { Facts, Labels } from '../../src/metal/i18n/labels'
import { BY_PERMISSION, type Piece } from '../../src/metal/world/collection'
import { creditLine, creditParts, licenceUrl, sourceLink } from '../../src/metal/ui/content'

const json = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8')), src = (f: string) => fs.readFileSync(f, 'utf8')
const pieces: Piece[] = json('src/metal/world/collection.json'), facts: Record<string, Facts> = json('src/metal/i18n/labels/facts.json'), said: Labels = json('src/metal/i18n/labels/en.json')

/** What a work still owes to those who made its model and to the museum that keeps it. */
function owed(p: Piece, k: Facts | undefined) {
  const out: string[] = []
  if (!p.credit) out.push('no credit'); if (!p.license) out.push('no licence'); else if (!licenceUrl(p.license) && !(p.license === 'Shown by permission of the owner' && BY_PERMISSION.includes(p.id))) out.push('no link to its licence'); if (!sourceLink(p)) out.push('no link to its source')
  if (!k) out.push('no facts'); else { const untold = /owner not named/i.test(k.holder ?? ''); if (!k.holder?.trim()) out.push('its museum is left empty'); if (untold !== (k.untold === true)) out.push(untold ? 'its owner is not named, and no mark says that this was decided' : 'marked as a work without a named owner, but a museum is told'); if (untold && !/Owner not named/.test(p.credit ?? '')) out.push('its credit does not say that the owner is not named'); if (!k.author || !p.credit?.includes(k.author)) out.push('its author is not in the credit'); if (k.holder && !p.credit?.includes(k.holder)) out.push('its museum is not in the credit'); if (!k.credit) out.push('no credit on its label'); else if (p.credit !== k.credit) out.push('its credit is not the one on its label, word for word'); if (p.license === 'CC BY 4.0' && k.licence !== 'CC BY 4.0') out.push('two different licences'); if ((k.licenceLink?.replace(/^http:/, 'https:') ?? null) !== licenceUrl(p.license)) out.push('two different links to its licence'); if (k.link !== p.source) out.push('two different sources'); if (!k.changes.length) out.push('no note of changes'); if (!Array.isArray(k.size) || !k.sources?.length) out.push('no list of its sizes or its sources'); for (const c of k.changes) if (!said.words[`change.${c}`]) out.push(`no words for the change "${c}"`) }
  return out.map((s) => `${p.id}: ${s}`)
}
test('every work names its author, its museum, its licence, its source and what was changed', () => { assert.ok(pieces.length >= 114); assert.deepEqual(pieces.flatMap((p) => owed(p, facts[p.id])), []) })
test('a CC BY work without credit, licence, source, author or changes is found', () => {
  const p = pieces.find((q) => q.license === 'CC BY 4.0')!, k = facts[p.id], say = (q: object, f: Facts = k) => owed({ ...p, ...q } as Piece, f).join('; ')
  assert.equal(say({}), ''); assert.match(say({ credit: '' }), /no credit/); assert.match(say({ license: undefined }), /no licence/); assert.match(say({ source: undefined }), /source/); assert.match(say({ credit: 'Somebody' }), /author/); assert.match(say({}, { ...k, changes: [] }), /changes/); assert.match(say({}, { ...k, sources: undefined } as unknown as Facts), /sources/)
})
test('a work whose owner the source does not name says so in words and bears a mark; an empty museum is never let through', () => {
  const p = pieces.find((q) => q.license === 'CC BY 4.0')!, k = facts[p.id], credit = `Owner not named. 3D model: ${k.author}, CC BY 4.0, changed.`, say = (f: object, c = credit) => owed({ ...p, credit: c }, { ...k, credit: c, ...f } as Facts).join('; ')
  assert.equal(say({ holder: 'Owner not named', untold: true }), ''); assert.match(say({ holder: 'Owner not named' }), /no mark says/); assert.match(say({ holder: '', untold: true }), /left empty/); assert.match(say({ holder: 'Owner not named', untold: true }, `3D model: ${k.author}, CC BY 4.0, changed.`), /does not say that the owner/); assert.match(say({ untold: true }, k.credit), /but a museum is told/)
})
test('the panel of a work, the guide and the credits show them', () => {
  const whole = /\{owed\[0\]\}.*href=\{(?:lic|l)\}[^>]*>\{owed\[1\]\}<\/a>.*\{owed\[2\]\}/
  for (const f of ['src/metal/ui/Inspect.tsx', 'app/guide/page.tsx', 'app/credits/page.tsx']) { assert.match(src(f), /owed = creditParts\(p\)/, f); assert.match(src(f), whole, f) }
  assert.match(src('app/credits/page.tsx'), /k\.changes\.map.*more &&/); assert.match(src('src/metal/ui/Card.tsx'), /creditLine\(p\).*wrap\(line.*99\)/); assert.match(src('src/metal/xr/card.ts'), /owed\.forEach/)
  assert.match(src('src/metal/ui/LabelText.tsx'), /known\.changes\.map/)
})
test('nothing of the credit is lost on the way to the visitor, and its licence is named once', () => {
  for (const p of pieces) { assert.equal(creditLine(p), facts[p.id].credit, p.id); assert.ok(creditParts(p)[1], p.id) }
  assert.equal(creditLine({ credit: 'Somebody', license: 'CC BY 4.0' }), 'Somebody, CC BY 4.0.'); assert.equal(creditLine({ credit: 'Our workshop', license: 'Workshop' }), 'Our workshop')
})
test('broken on purpose: a CC BY credit that is shortened or built anew is found', () => {
  const by = pieces.filter((p) => p.license === 'CC BY 4.0'); assert.ok(by.length >= 21)
  for (const p of by) { const k = facts[p.id]; assert.match(owed({ ...p, credit: p.credit.slice(0, -12) }, k).join(), /word for word/); assert.match(owed({ ...p, credit: [k.author, k.holder, k.number].filter(Boolean).join(', ') }, k).join(), /word for word/); assert.match(owed(p, { ...k, licenceLink: '' }).join(), /links to its licence/) }
})
test('the import carries the credit over and stops where one is missing', () => {
  const take = src('scripts/pieces/take.mjs'), labels = src('scripts/words/labels.mjs'); assert.match(take, /its label has no credit/); assert.ok(!/w\.author, w\.holder/.test(take)); assert.match(labels, /OWED = \['credit', 'licence', 'licenceLink', 'link'\]/)
})
