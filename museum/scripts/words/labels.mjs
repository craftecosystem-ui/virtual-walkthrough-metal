import fs from 'node:fs'
import { heldBack, licenceFaults, PERMITTED } from '../pieces/licence.mjs'

const [, , lang, ...from] = process.argv, OUT = new URL('../../src/metal/i18n/labels/', import.meta.url), at = (f) => new URL(f, OUT)
if (!['en', 'hi', 'bn'].includes(lang) || !from.length) { console.log('node scripts/words/labels.mjs <en|hi|bn> <labels.json | labels.hi.json | labels.bn.json> [another lot of the same language ...]: all lots in one call, for each call writes the labels anew'); process.exit(1) }
/** Lots that come in files of their own are read as one. What two of them tell differently stops the import. */
const twice = [], join = (files) => files.map((f) => JSON.parse(fs.readFileSync(f, 'utf8'))).reduce((all, lot) => { for (const part of ['words', 'works', 'facts']) for (const [k, v] of Object.entries(lot[part] ?? {})) { if (Object.hasOwn(all[part], k) && JSON.stringify(all[part][k]) !== JSON.stringify(v)) twice.push(`${k}: told in two ways in the ${part} of these files`); all[part][k] = v } return all }, { words: {}, works: {}, facts: {} })
const FIELDS = ['title', 'making', 'text', 'found', 'unknown', 'maker', 'date', 'place', 'material', 'changed'], given = join(from), wrong = [...twice], look = [], OWED = ['credit', 'licence', 'licenceLink', 'link']
/** What we built ourselves has no holder, no author and no licence: none may be named beside it, and it says where its form comes from. */
const oursFaults = (id, w, f) => [...['holder', 'number', 'author', 'licence', 'licenceLink', 'link', 'size', 'case'].filter((k) => f[k]).map((k) => `${id}: ours, but its facts name “${k}”`), ...['maker', 'date', 'place', 'found'].filter((k) => w[k]).map((k) => `${id}: ours, but its label names “${k}”`), ...(f.credit ? [] : [`${id}: no credit`]), ...(f.sources?.length ? [] : [`${id}: ours, but without a source`]), ...(f.sacred || f.weapon || f.game !== false ? [`${id}: ours, and yet marked for games or as sacred or a weapon`] : [])]
const save = (f, v) => fs.writeFileSync(at(f), JSON.stringify(v, null, 0).replace(/("[^"]+":\{"(?:title|size|ours)")/g, '\n$1') + '\n')
const only = (o, keys) => Object.fromEntries(keys.filter((k) => o[k]).map((k) => [k, o[k]]))
if (lang === 'en') {
  const cases = new Set(Object.values(given.facts).map((f) => f.case).filter(Boolean)) // a case that several works share has a label of its own, and no facts
  for (const c of cases) if (!given.works[c]?.title) wrong.push(`${c}: a case without a label`)
  const kept = [...new Set([...Object.keys(given.works), ...Object.keys(given.facts)])].flatMap((id) => { const [why] = heldBack(id, given.works[id], given.facts[id]); if (!why) return []; delete given.works[id]; delete given.facts[id]; return [why] })
  for (const [id, w] of Object.entries(given.works)) { const f = given.facts[id]; for (const k of Object.keys(w)) if (k !== 'note' && !FIELDS.includes(k)) wrong.push(`${id}: “${k}” is not a field the page knows`); if (!f) { if (!cases.has(id)) wrong.push(`${id}: no facts`) } else if (f.ours === true) wrong.push(...oursFaults(id, w, f)); else for (const k of OWED) if (!f[k] && !(k === 'licenceLink' && f.licence === PERMITTED)) wrong.push(`${id}: no ${k}`); if (f?.licence && !f.ours) wrong.push(...licenceFaults(id, f)); for (const c of f?.changes ?? []) if (!given.words[`change.${c}`]) wrong.push(`${id}: no word for the change “${c}”`) }
  if (wrong.length) { console.log(wrong.join('\n')); process.exit(1) }
  save('en.json', { words: Object.fromEntries(Object.entries(given.words).map(([k, v]) => [k, v.en])), works: Object.fromEntries(Object.entries(given.works).map(([id, w]) => [id, only(w, FIELDS)])) })
  save('facts.json', Object.fromEntries(Object.entries(given.facts).map(([id, f]) => [id, f.ours ? { ours: true, credit: f.credit, sources: f.sources, sacred: false, weapon: false, game: false } : { size: f.size, holder: f.holder, ...(f.untold === true ? { untold: true } : {}), number: f.number, author: f.author, changes: f.changes, sources: f.sources, ...Object.fromEntries(['sacred', 'weapon', 'grave'].filter((k) => typeof f[k] === 'boolean').map((k) => [k, f[k]])), ...(f.game === false && { game: false }), ...(f.case && { case: f.case }), ...Object.fromEntries(OWED.map((k) => [k, f[k]])) }])))
  console.log(`en: ${Object.keys(given.works).length} labels, ${Object.keys(given.words).length} words`); if (kept.length) console.log(kept.join('\n'))
} else {
  const EN = JSON.parse(fs.readFileSync(at('en.json'), 'utf8')), braces = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join(' '), out = { words: {}, works: {} }
  /** Texts that were mended after their lot was written (scripts/words/mended): where a lot still has the old wording, the mended one stands. A new wording in the lot goes through. */
  const kept = new URL(`mended/${lang}.json`, import.meta.url), MENDED = fs.existsSync(kept) ? JSON.parse(fs.readFileSync(kept, 'utf8')) : {}, own = (s) => (lang === 'bn' && typeof s === 'string' ? s.replaceAll('3D', '৩ডি') : s); let again = 0
  const mended = (k, s) => { const m = MENDED[k]; if (!m?.was.includes(own(s))) return own(s); again++; return m.is }
  const digits = (s) => (s.replace(/[०-९]/g, (c) => c.charCodeAt(0) - 0x966).replace(/[০-৯]/g, (c) => c.charCodeAt(0) - 0x9e6).replace(/(\d)[,](?=\d)/g, '$1').match(/\d+(?:\.\d+)?/g) ?? []).sort().join(' '), text = (v) => own(typeof v === 'string' ? v : v?.[lang])
  const same = (k, en, s) => { if (typeof s !== 'string' || !s.trim()) wrong.push(`${k}: empty`); else if (braces(en) !== braces(s)) wrong.push(`${k}: ${braces(en) || 'no braces'} became ${braces(s) || 'nothing'}`); else if (digits(en) !== digits(s)) look.push(`${k}: numbers ${digits(en) || 'none'} | ${digits(s) || 'none'}`) }
  for (const [k, v] of Object.entries(given.words ?? {})) { if (!(k in EN.words)) { wrong.push(`${k}: not a word of the labels`); continue } same(k, EN.words[k], text(v)); out.words[k] = text(v) }
  for (const [id, w] of Object.entries(given.works ?? {})) {
    const en = EN.works[id]; if (heldBack(id, w).length) { console.log(heldBack(id, w)[0]); continue } if (!en) { wrong.push(`${id}: no such work`); continue }
    for (const k of Object.keys(w)) if (k !== 'note' && !(k in en)) wrong.push(`${id}.${k}: not in the English label`)
    for (const k of Object.keys(w)) w[k] = mended(`${id}.${k}`, w[k])
    for (const k of Object.keys(en)) if (!(k in w)) wrong.push(`${id}.${k}: missing`); else same(`${id}.${k}`, en[k], w[k])
    out.works[id] = only(w, FIELDS)
  }
  if (wrong.length) { console.log(wrong.slice(0, 60).join('\n')); console.log(`${wrong.length} faults, nothing written`); process.exit(1) }
  save(`${lang}.json`, out)
  const left = Object.keys(EN.works).filter((id) => !out.works[id]).length, words = Object.keys(EN.words).filter((k) => !out.words[k]).length
  console.log(`${lang}: ${Object.keys(out.works).length} labels, ${Object.keys(out.words).length} words; still English: ${left} labels, ${words} words${again ? `; ${again} mended texts kept` : ''}`); if (look.length) console.log(`numbers to look at (${look.length}):\n${look.join('\n')}`)
}
