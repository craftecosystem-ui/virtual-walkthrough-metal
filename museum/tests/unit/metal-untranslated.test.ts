import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { ENGLISH, tongue, wordsOf, type Lang } from '../../src/metal/i18n/core'
import { bookIn } from '../../src/metal/i18n/labels'
import { wordsAt, type Place } from '../../src/metal/tour/stops'
import { PIECES } from '../../src/metal/world/collection'

const [done, bare] = PIECES, HI = { title: 'शीर्षक', text: 'पाठ।', place: 'जगह', date: 'तारीख', material: 'धातु' }
/** Hindi in which the first work is translated and the second is not. */
const some = tongue('hi', { ...ENGLISH, works: Object.fromEntries((['title', 'text', 'place', 'date', 'material'] as const).filter((k) => done[k]).map((k) => [done[k], HI[k]])) })
const at = (id: string) => ({ piece: id, zone: 'copper', stop: { id: 'x', work: true, looks: [] } }) as unknown as Place

test('no language shows an empty line where the English label has one', async () => {
  for (const l of ['en', 'hi', 'bn'] as Lang[]) {
    const w = tongue(l, await wordsOf(l)), book = await bookIn(l)
    for (const p of PIECES) {
      const q = w.work(p), said = book.work(p.id)!; for (const k of ['title', 'text', 'place', 'date', 'material'] as const) if (p[k]) { assert.ok(q[k].trim(), `${l} ${p.id} ${k}`); if (q[k] !== p[k]) assert.equal(w.reads(p[k]), l, `${l} ${p.id} ${k}`) }
      for (const [k, v] of Object.entries(said)) assert.ok(v.s.trim() && (v.lang === 'en' || v.lang === l), `${l} ${p.id} ${k}`)
    }
  }
})
test('a label that is not translated is shown in English and says so', () => {
  assert.equal(some.work(bare).title, bare.title); assert.equal(some.reads(bare.title), 'en'); assert.equal(some.work(done).title, HI.title); assert.equal(some.reads(done.title), 'hi')
  const text = fs.readFileSync('src/metal/ui/LabelText.tsx', 'utf8'); for (const k of ['making', 'text', 'changed']) assert.ok(text.includes(`lang={said.${k}.lang}>{said.${k}.s}`), k)
  assert.match(text, /lang=\{w\.reads\(p\.text\)\}/); assert.match(text, /lang=\{said\[k\]\.lang\}/); assert.match(text, /lang=\{w\.reads\(p\[k\]\)\}/)
})
test('the voice reads a whole text in the language it is written in', () => {
  const a = wordsAt(at(done.id), some, PIECES), b = wordsAt(at(bare.id), some, PIECES)
  assert.deepEqual(a.langs, { title: 'hi', text: 'hi' }); assert.deepEqual(a.aloud, { lang: 'hi', text: `${HI.title}. ${HI.text}` })
  assert.deepEqual(b.langs, { title: 'en', text: 'en' }); assert.deepEqual(b.aloud, { lang: 'en', text: `${bare.title}. ${bare.text}` })
  const half = tongue('hi', { ...ENGLISH, works: { [bare.title]: HI.title } }), c = wordsAt(at(bare.id), half, PIECES); assert.equal(c.title, HI.title); assert.deepEqual(c.langs, { title: 'hi', text: 'en' }); assert.deepEqual(c.aloud, b.aloud)
  assert.match(fs.readFileSync('src/metal/tour/guide.ts', 'utf8'), /w\.aloud\?\.text \?\? .*w\.aloud\?\.lang \?\? tr\(\)\.lang/)
})
test('wherever the name of a work is shown, its language stands beside it', () => {
  const src = (f: string) => fs.readFileSync(`src/metal/${f}`, 'utf8')
  for (const f of ['ui/Inspect.tsx', 'closer/Closer.tsx', 'staff/StaffSheet.tsx']) for (const m of src(f).matchAll(/(.{60})\{(?:w\.)?work\([^{}]*\)\.title\}/g)) assert.match(m[1], /lang=\{(?:w\.)?reads\([^}]*\.title\)\}>$/, `${f}: ${m[0]}`)
  assert.match(src('ui/Sheets.tsx'), /ui-favs__title" lang=\{reads\(q\.title\)\}/); assert.match(src('ui/Map.tsx'), /lang=\{w\.lang\}>\{w\.title\}/); assert.match(src('ui/Hud.tsx'), /ui-prompt__title" lang=\{show\.lang\}/); assert.match(src('tour/GuideCard.tsx'), /lang=\{langs\?\.text\}/)
})
