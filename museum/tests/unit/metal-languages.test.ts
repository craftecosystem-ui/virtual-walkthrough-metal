import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { bcp47, dirOf, ENGLISH, isLang, LANGS, tongue, wordsOf, WORDS } from '../../src/metal/i18n/core'
import { bookIn } from '../../src/metal/i18n/labels'
import { languageOf, LANGUAGES } from '../../src/metal/i18n/languages'
import { TYPEFACES } from '../../src/metal/i18n/typefaces'
import { MORE } from '../../src/metal/i18n/words'
import { lacks, sorted } from '../../scripts/languages/take.mts'
import { source } from '../../scripts/languages/source.mts'

const css = (f: string) => fs.readFileSync(f, 'utf8')
test('English and the twenty-two scheduled languages are known, and those that have their words can be chosen', () => {
  assert.equal(LANGUAGES.length, 23); assert.equal(new Set(LANGUAGES.map((l) => l.id)).size, 23); assert.deepEqual(LANGUAGES.filter((l) => l.dir === 'rtl').map((l) => l.id).sort(), ['ks', 'sd', 'ur'])
  assert.deepEqual(LANGS.map((l) => l.id), LANGUAGES.map((l) => l.id).filter((l) => l === 'en' || l in WORDS)); for (const l of ['en', 'hi', 'bn']) assert.ok(isLang(l)); assert.equal(isLang('fr'), false)
  assert.deepEqual(Object.keys(MORE).sort(), fs.readdirSync('src/metal/i18n/words').filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort(), 'each file is in the list')
})
test('every language has its letters, one face for headings and one to read', () => {
  const t = css('src/metal/i18n/fonts.css'); for (const f of t.matchAll(/url\('\.\/fonts\/([^']+)'\)/g)) assert.ok(fs.existsSync(`src/metal/i18n/fonts/${f[1]}`), f[1])
  const faces = new Set([...t.matchAll(/font-family: '([^']+)'; src/g)].map((m) => m[1])); for (const l of LANGUAGES) if (l.id !== 'en') { const at = t.split('\n').find((x) => x.includes('--own-cut') && x.includes(`:lang(${l.id})`)); assert.ok(at, l.id); for (const m of at.matchAll(/--own-\w+: '([^']+)'/g)) assert.ok(faces.has(m[1]), m[1]); assert.ok(TYPEFACES.some((f) => f.for.includes(l.id)), l.id) }
})
test('a language comes in whole or not at all', async () => {
  const all = source(), own = JSON.parse(JSON.stringify(all), (_, v) => (typeof v === 'string' ? `ж ${v}` : v)); assert.deepEqual(lacks(own), []); assert.deepEqual(sorted(own), own)
  const broken = structuredClone(own); delete broken.text['lang.follows']; broken.text['land.works'] = 'ж'; broken.rooms.copper.about = all.rooms.copper.about; broken.text.other = 'ж'
  const said = lacks(broken).join('\n'); for (const s of ['lang.follows: missing', 'land.works: the blanks are none, not {n}', 'copper / about: still English', 'other: unknown']) assert.ok(said.includes(s), s)
  for (const l of Object.keys(MORE) as (keyof typeof MORE)[]) assert.deepEqual(lacks((await MORE[l]!()) as never), [], l)
})
test('a language without labels shows those of the works in English and says so in its own words', async () => {
  for (const l of Object.keys(MORE) as (keyof typeof MORE)[]) { const w = await wordsOf(l), b = await bookIn(l), id = '6862a3c6'; assert.deepEqual(w.works, {}); if (b.work(id)) assert.equal(b.work(id)!.title!.lang, 'en'); assert.equal(b.word('head.sources').lang, l); assert.notEqual(tongue(l, w).t('lang.follows'), ENGLISH.text['lang.follows']) }
  assert.match(css('src/metal/ui/LabelText.tsx'), /t\('lang\.follows'\)/)
})
test('the pages say which language they are in and which way it runs', () => {
  assert.equal(bcp47('ur'), 'ur-IN'); assert.equal(dirOf('ur'), 'rtl'); assert.equal(dirOf('hi'), 'ltr'); assert.equal(tongue('ks', ENGLISH).dir, 'rtl'); assert.equal(languageOf('sd').tag, 'sd-Arab-IN')
  for (const f of ['app/page.tsx', 'app/about/page.tsx', 'app/credits/page.tsx', 'app/guide/page.tsx', 'src/metal/ui/StoneApp.tsx', 'src/metal/ui/Threshold.tsx']) assert.match(css(f), /lang=\{bcp47\(lang\)\} dir=\{dirOf\(lang\)\}/, f)
  for (const f of ['stone-ui', 'GongCard', 'Strike', 'entry', 'atmosphere', 'a11y', 'WorkLabel']) assert.doesNotMatch(css(`src/metal/ui/${f}.css`), /text-align: (left|right)|(margin|padding)-(left|right):/, `${f}.css speaks of start and end`)
})
test('numbers stand in the figures the language is read in, inside a text too', async () => {
  const of = async (l: 'hi' | 'bn' | 'ur' | 'en') => tongue(l, await wordsOf(l)), digits = { deva: '\u096d', beng: '\u09ed', latn: '7' } as Record<string, string>
  for (const l of ['hi', 'bn', 'ur', 'en'] as const) { const w = await of(l), seven = digits[languageOf(l).digits]; if (!seven) continue; assert.equal(w.num(7), seven, l); assert.equal(w.figures('7'), seven, l); assert.equal(w.num(7, { minimumIntegerDigits: 2 }).length, 2, l) }
})
