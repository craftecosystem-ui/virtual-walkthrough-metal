import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { FILM } from '../../src/metal/i18n/en'
import { bcp47, dirOf, ENGLISH, isLang, LANGS, tongue, wordsOf, WORDS } from '../../src/metal/i18n/core'
import en from '../../src/metal/i18n/labels/en.json'
import { bodyOf, bookIn, type Written } from '../../src/metal/i18n/labels'
import { WORKS } from '../../src/metal/i18n/labels/more'
import { languageOf, LANGUAGES } from '../../src/metal/i18n/languages'
import { TYPEFACES } from '../../src/metal/i18n/typefaces'
import { MORE } from '../../src/metal/i18n/words'
import { faults } from '../../scripts/languages/check.mjs'
// @ts-expect-error a plain script
import { faults as textFaults } from '../../scripts/languages/faults.mjs'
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
  // The sign at the path of the sun waits for somebody who writes these two languages; until then it is shown in English there.
  const waits: Partial<Record<keyof typeof MORE, string[]>> = { mni: ['text / ours.path: missing'], sat: ['text / ours.path: missing'] }
  for (const l of Object.keys(MORE) as (keyof typeof MORE)[]) assert.deepEqual(lacks((await MORE[l]!()) as never), waits[l] ?? [], l)
})
test('the film speaks every one of its lines in all twenty-two languages, and each line is sound', async () => {
  for (const l of LANGUAGES) { if (l.id === 'en') continue; const film = (await wordsOf(l.id as keyof typeof WORDS)).film as Record<string, string>; assert.deepEqual(Object.keys(film), [...FILM], l.id); for (const e of FILM) assert.deepEqual(textFaults(e, film[e], l), [], `${l.id}: ${e}`) }
})
test('a language without labels shows those of the works in English and says so in its own words', async () => {
  for (const l of Object.keys(MORE) as (keyof typeof MORE)[]) { const w = await wordsOf(l), b = await bookIn(l), id = '6862a3c6'; if (!WORKS[l]) { assert.deepEqual(w.works, {}); if (b.work(id)) assert.equal(b.work(id)!.title!.lang, 'en') } assert.equal(b.word('head.sources').lang, l); assert.notEqual(tongue(l, w).t('lang.follows'), ENGLISH.text['lang.follows']) }
  assert.match(css('src/metal/ui/LabelText.tsx'), /t\('lang\.follows'\)/)
})
test('the labels of the works are sound in every language that has them, and each file is in the list', async () => {
  assert.deepEqual(Object.keys(WORKS).sort(), fs.readdirSync('src/metal/i18n/labels').filter((f) => f.endsWith('.json') && !['en.json', 'facts.json'].includes(f)).map((f) => f.slice(0, -5)).sort())
  const all = en.works as Record<string, Written>
  for (const [l, load] of Object.entries(WORKS)) { const seen = new Set<string>(); for (const [id, w] of Object.entries((await load()).works)) { assert.ok(all[id], `${l} ${id}: no such work`); for (const [k, s] of Object.entries(w) as [keyof Written, string][]) { const e = all[id][k]; assert.ok(e, `${l} ${id}.${k}: not in the English label`); if (!seen.has(`${e}\n${s}`)) assert.deepEqual(faults(l, e, s), [], `${l} ${id}.${k}`); seen.add(`${e}\n${s}`) } } }
})
test('a sign of another script may stand in a text when the English shows it, and only then', () => {
  const en = '好 is the sign on this seal, and it means good.', said = 'इस मुहर पर 好 चिह्न है, जिसका अर्थ है अच्छा।'
  for (const of of [(e: string, s: string) => faults('hi', e, s), (e: string, s: string) => textFaults(e, s, languageOf('hi')) as string[]]) {
    assert.deepEqual(of(en, said), []); assert.match(of('This seal means good.', said).join(), /letters of another script: 好/); assert.match(of(en, said.replace('好', '愛')).join(), /letters of another script: 愛/)
  }
})
test('a label that is half translated shows its own words where it has them and English for the rest', async () => {
  for (const [l, load] of Object.entries(WORKS)) { const own = (await load()).works, b = await bookIn(l as keyof typeof WORKS), w = await wordsOf(l as keyof typeof WORKS), all = en.works as Record<string, Written>
    for (const [id, e] of Object.entries(all)) { for (const [k, v] of Object.entries(b.work(id)!)) assert.equal(v.lang, own[id]?.[k as keyof Written] ? l : 'en', `${l} ${id}.${k}`); const o = own[id]; if (bodyOf(e) && !!e.making === !!o?.making && !!e.text === !!o?.text) assert.ok((w.works as Record<string, string>)[bodyOf(e)], `${l} ${id}: the voice has the whole text`) } }
})
test('labels that are a first translation say so and offer the English, one flag for each language', async () => {
  assert.deepEqual(LANGUAGES.filter((l) => 'rough' in l && l.rough).map((l) => l.id).sort(), ['brx', 'ks', 'mni', 'sat'])
  const t = css('src/metal/ui/WorkLabel.tsx'); assert.match(t, /languageOf\(w\.lang\)\.rough && w\.draft/); assert.match(t, /w\.t\('lang\.draft'\)/); assert.match(t, /aria-pressed=\{plain\}/); assert.match(t, /lang=\{bcp47\('en'\)\} dir="ltr"/)
  for (const l of ['brx', 'ks', 'mni', 'sat'] as const) assert.ok((await MORE[l]!()).text['lang.draft'], l)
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
