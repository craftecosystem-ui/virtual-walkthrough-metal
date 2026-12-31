import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { AHEAD, LETTERS } from '../../src/metal/i18n/ahead'
import { LANGUAGES } from '../../src/metal/i18n/languages'
import { LATEST, waitsFor } from '../../src/metal/ui/letters'

test('the opening page waits for the letters of a language once, and never for ever', () => {
  const first = new Map<string, number>(); assert.equal(waitsFor('ne', 1000, first), LATEST); assert.equal(waitsFor('ne', 4000, first), LATEST - 3000, 'the page that takes over goes on with the same wait'); assert.equal(waitsFor('ne', 60000, first), 0); assert.equal(waitsFor('ta', 60000, first), LATEST)
})
test('while the letters are on their way the words are laid out unseen, and the mark, the logos and the bar are there', () => {
  const page = fs.readFileSync('src/metal/ui/Threshold.tsx', 'utf8'), css = fs.readFileSync('src/metal/ui/entry.css', 'utf8'); assert.match(page, /useLetters\(lang, inner\)/); const rule = css.match(/\.ui-entry\.is-lettering :is\(([^)]*)\) \{ opacity: 0; animation: none; transition: none; \}/); assert.ok(rule); assert.equal(css.match(/is-lettering/g)!.length, 1); const l = rule[1].split(', '); for (const k of ['.ui-entry__title', '.ui-entry__subtitle', '.ui-progress__meta', '.ui-entry__tip']) assert.ok(l.includes(k), k); for (const k of ['.ui-entry__inner', '.ui-entry__brand', '.ui-progress', '.ui-progress__track', '.mk']) assert.ok(!l.includes(k), k)
})
test('the page asks in its head for the letters of the right language, by the names the styles give them', () => {
  const css = fs.readFileSync('src/metal/i18n/fonts.css', 'utf8'), rules = [...css.matchAll(/^:is\(html, [^)]*\)(.*?) \{ --own-cut: '([^']+)'; --own-read: '([^']+)'; \}/gm)]
  for (const { id } of LANGUAGES) if (id !== 'en') { const r = rules.find((q) => q[1].includes(`:lang(${id})`)); assert.ok(r, id); assert.deepEqual([...new Set(LETTERS[id])], [...new Set([r[2], r[3]])], id) }
  const run = (search: string, kept: string | null) => { const asked: string[] = []; new Function('location', 'localStorage', 'document', 'URLSearchParams', AHEAD)({ search }, { getItem: () => kept }, { fonts: { load: (f: string) => { asked.push(f); return Promise.resolve([]) } } }, URLSearchParams); return asked }
  assert.deepEqual(run('?lang=ne', null), ['400 16px "Stone Deva Cut"', '500 16px "Stone Deva Cut"', '400 16px "Stone Deva"', '500 16px "Stone Deva"']); assert.deepEqual(run('', '{"lang":"sat"}'), ['400 16px "Stone Olck"', '500 16px "Stone Olck"']); assert.equal(run('?lang=ta', '{"lang":"ne"}')[0], '400 16px "Stone Taml Cut"')
  assert.deepEqual(run('?lang=en', '{"lang":"ne"}'), []); assert.deepEqual(run('?lang=xx', '{'), []); assert.deepEqual(run('', null), [])
  for (const f of ['app/gallery/page.tsx', 'app/gallery/[slug]/page.tsx']) assert.match(fs.readFileSync(f, 'utf8'), /<Letters \/><StoneClient /, f); assert.ok(fs.readFileSync('src/metal/ui/prefs.ts', 'utf8').includes("KEY = 'metal.prefs'")); assert.ok(!AHEAD.includes('</'))
})
