/** The pages that are read and not walked speak every language: no line is missing, and no English sentence stands in them beside the word lists. */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { LANGS } from '../../src/metal/i18n/core'
import { linkIn } from '../../src/metal/i18n/link'
import { alternates, forBazaar, spoken, titled } from '../../src/metal/i18n/page'
import { PAGES, pagesIn, type PageKey } from '../../src/metal/i18n/pages'
import { pages } from '../../src/metal/i18n/pages/en'
import { LENT } from '../../src/metal/market/words'

const read = (p: string) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')
const holes = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join()
const BAZAAR = ['Shell', 'page', '[id]/page', 'basket/page', 'commission/page', 'pay/[token]/page', 'pay/[token]/PayView'].map((p) => `app/bazaar/${p}.tsx`), PARTS = ['parts', 'Turn', 'Commission'].map((p) => `src/metal/market/${p}.tsx`)
const READ = [...BAZAAR, ...PARTS, ...['Frame', 'Missing', 'not-found', 'about/page', 'credits/page', 'guide/page', 'privacy/page', 'gallery/error', 'gallery/[slug]/page', 'makers/[id]/page', 'qr/[kind]/[id]/page'].map((p) => `app/${p}.tsx`)]

test('no line of these pages is missing in any language, and none has lost what is filled in', async () => {
  const keys = Object.keys(pages) as PageKey[]
  for (const { id } of LANGS) { if (id === 'en') continue; const own = await PAGES[id]?.(); assert.ok(own, id); assert.deepEqual(Object.keys(own).sort(), [...keys].sort(), id); for (const k of keys) { assert.ok(own[k].trim(), `${id} ${k}`); assert.notEqual(own[k], pages[k], `${id} ${k}`); assert.equal(holes(own[k]), holes(pages[k]), `${id} ${k}`) } }
})
// names, a field that nobody sees, and what only curators see
const MAY = ['DC Handicrafts', 'Leave this empty', 'Hidden from visitors', 'CGI Moon Kit', 'NASA’s Scientific Visualization Studio', 'Natural History Museum Vienna, data repository', 'Cormorant Garamond', 'Christian Thalmann', 'Rasmus Andersson', 'Brian J. Bonislawsky', 'SIL OFL', 'three.js authors', 'Arseny Kapoulkine', 'Olaf Frohn', 'Material Icons', 'CC0 1.0', 'CC BY 4.0', 'ODbL', 'Inter', 'Marcellus', 'MIT']
test('no English sentence stands in these pages outside the word lists', () => {
  for (const f of READ) {
    const s = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/^import .*$/gm, '').replace(/console\.\w+\([^\n]*?\)/g, '')
    const between = [...s.matchAll(/>([^<>{}=;()]*[A-Za-z]{2}[^<>{}=;()]*)<\//g)].map((m) => m[1].trim())
    const said = [...s.matchAll(/(?:aria-label|label|alt|title|description|placeholder)(?:=|: )(["'`])([^"'`\n]*[A-Za-z]{3}[^"'`\n]*)\1/g)].map((m) => m[2]), sentences = [...s.matchAll(/(["'`])([A-Z][a-z’]+(?: [^"'`\n{}$]+)+)\1/g)].map((m) => m[2])
    assert.deepEqual([...between, ...said, ...sentences].filter((x) => !MAY.includes(x)), [], f)
    assert.doesNotMatch(s, /href="\/(?!admin)/, `${f}: a link that loses the language`)
  }
})
test('every one of these pages takes its title and its language from the address', () => {
  for (const f of READ.filter((p) => p.endsWith('page.tsx') && !p.includes('[slug]'))) { const s = read(f); assert.match(s, /generateMetadata\([^)]*searchParams/, f); assert.match(s, /titled\(w, /, f) }
  for (const f of ['app/bazaar/Shell.tsx', 'app/privacy/page.tsx', 'app/Missing.tsx', 'app/gallery/error.tsx', 'app/gallery/[slug]/page.tsx', 'app/makers/[id]/page.tsx', 'app/qr/[kind]/[id]/page.tsx']) assert.match(read(f), /st-tongue[`"]\}? lang=\{bcp47\((s\.|w\.)?lang\)\} dir=\{(s\.w|w|tongue)\.dir\}/, f)
})
test("the bazaar's parts borrow no other word of the museum than those that are sent along", () => {
  const used = new Set(PARTS.concat(BAZAAR.at(-1)!).flatMap((f) => [...read(f).matchAll(/\b(?:w|tongue)\.t\('([\w.]+)'/g)].map((m) => m[1]))); assert.deepEqual([...used].sort(), [...LENT].sort())
})
test('a page in Urdu: its words, its title and its links', async () => {
  const s = await spoken(Promise.resolve({ lang: 'ur' })), en = await spoken(Promise.resolve({ lang: 'xx' }))
  assert.equal(s.lang, 'ur'); assert.equal(s.w.dir, 'rtl'); assert.equal(s.g.lang, 'ur'); assert.equal(s.p('privacy.title'), (await pagesIn('ur'))('privacy.title')); assert.notEqual(s.g('pay.open'), en.g('pay.open'))
  assert.equal(s.to('/bazaar'), '/bazaar?lang=ur'); assert.equal(s.to('/gallery#object=x'), '/gallery?lang=ur#object=x'); assert.equal(s.to('/bazaar/pay/x?back=1'), '/bazaar/pay/x?back=1&lang=ur'); assert.equal(s.to('https://example.org/'), 'https://example.org/'); assert.equal(en.to('/bazaar'), '/bazaar'); assert.equal(linkIn(null)('/'), '/')
  assert.deepEqual(titled(en.w, 'Payment'), { absolute: 'Payment · The Great Bell' }); assert.match(JSON.stringify(titled(s.w, s.g('basket.title'))), /[\u0600-\u06ff].* · /)
  assert.equal(Object.keys(alternates('/bazaar', s.rows)!.languages!).length, LANGS.length)
  const given = await forBazaar(s); assert.deepEqual(Object.keys(given.lent).sort(), [...LENT].sort()); assert.ok(given.own?.['market.find']); assert.equal((await forBazaar(en)).own, null)
})
