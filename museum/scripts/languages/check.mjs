/**
 * Whether the labels of one language are sound. Needs nothing but Node, so it also goes along with the pack for the translators.
 *   node check.mjs <language> <labels.<language>.json> [more files …]      beside labels.json, as `works.mts pack` writes it
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** The script of each language, and the first of its own digits where it writes with them. */
export const SCRIPT = { as: ['Beng', 0x9e6], bn: ['Beng', 0x9e6], brx: ['Deva'], doi: ['Deva'], gu: ['Gujr'], hi: ['Deva'], kn: ['Knda'], kok: ['Deva'], ks: ['Arab'], mai: ['Deva'], ml: ['Mlym'], mni: ['Mtei', 0xabf0], mr: ['Deva', 0x966], ne: ['Deva', 0x966], or: ['Orya'], pa: ['Guru'], sa: ['Deva', 0x966], sat: ['Olck', 0x1c50], sd: ['Arab'], ta: ['Taml'], te: ['Telu'], ur: ['Arab'] }
/** Digits of every script become 0 to 9; a comma between them falls away. */
export const plainDigits = (s) => s.replace(/\p{Nd}/gu, (c) => { let z = c.codePointAt(0); const at = z; while (/\p{Nd}/u.test(String.fromCodePoint(z - 1)) && at - z < 9) z--; return String(at - z) }).replace(/(\d)[,٬](?=\d)/g, '$1').replace(/(\d)٫(?=\d)/g, '$1.')
const numbers = (s) => (plainDigits(s).match(/\d+(?:\.\d+)?/g) ?? []).sort()
/** Ordinals written as words, by script, from the first on; `|` parts the forms of one number. Without endings, so that they are found in every case and gender. */
const ORDINALS = {
  Deva: 'पहल|पहिल|पैह्ल|प्रथम दूसर|दुसर|दोसर|दोस्र|द्वितीय तीसर|तिसर|तेसर|तेस्र|तृतीय चौथ|चारिम|चतुर्थ पाँचव|पांचव|पाचव|पाँचौ|पाँचम|पञ्चम|पंचम छठ|छैट|सहाव|षष्ठ सातव|सातौ|सातम|सप्तम आठव|आठौ|आठम|अष्टम नौव|नवव|नवौ|नवम दसव|दहाव|दसौ|दसम|दशम ग्यारहव|एकादश बारहव|द्वादश तेरहव|त्रयोदश चौदहव|चतुर्दश पंद्रहव|पन्द्रहव|पञ्चदश सोलहव|षोडश सत्रहव|सप्तदश अठारहव|अष्टादश उन्नीसव|ऊनविंश बीसव|विंश इक्कीसव|एकविंश',
  Beng: 'প্রথম|প্ৰথম দ্বিতীয় তৃতীয় চতুর্থ|চতুৰ্থ পঞ্চম ষষ্ঠ সপ্তম অষ্টম নবম দশম একাদশ দ্বাদশ ত্রয়োদশ|ত্ৰয়োদশ চতুর্দশ|চতুৰ্দশ পঞ্চদশ ষোড়শ সপ্তদশ অষ্টাদশ ঊনবিংশ|উনবিংশ|উনিশ|ঊনৈশ বিংশ|বিশ একবিংশ|একুশ',
  Gujr: 'પહેલ|પ્રથમ બીજ ત્રીજ ચોથ પાંચમ છઠ્ઠ સાતમ આઠમ નવમ દસમ', Guru: 'ਪਹਿਲ ਦੂਜ|ਦੂਸਰ ਤੀਜ|ਤੀਸਰ ਚੌਥ ਪੰਜਵ ਛੇਵ ਸੱਤਵ ਅੱਠਵ ਨੌਵ ਦਸਵ', Orya: 'ପ୍ରଥମ ଦ୍ୱିତୀୟ|ଦ୍ବିତୀୟ ତୃତୀୟ ଚତୁର୍ଥ ପଞ୍ଚମ ଷଷ୍ଠ ସପ୍ତମ ଅଷ୍ଟମ ନବମ ଦଶମ',
  Taml: 'முதல|முதலா இரண்டா மூன்றா நான்கா ஐந்தா ஆறா ஏழா எட்டா ஒன்பதா பத்தா', Telu: 'మొదట|ఒకటవ|ఒకటో రెండవ|రెండో మూడవ|మూడో నాల్గవ|నాలుగవ|నాలుగో ఐదవ|ఐదో ఆరవ|ఆరో ఏడవ|ఏడో ఎనిమిదవ|ఎనిమిదో తొమ్మిదవ|తొమ్మిదో పదవ|పదో',
  Knda: 'ಮೊದಲ|ಒಂದನೇ|ಒಂದನೆಯ ಎರಡನ ಮೂರನ ನಾಲ್ಕನ ಐದನ ಆರನ ಏಳನ ಎಂಟನ ಒಂಬತ್ತನ ಹತ್ತನ', Mlym: 'ഒന്നാ രണ്ടാ മൂന്നാ നാലാ അഞ്ചാ ആറാ ഏഴാ എട്ടാ ഒമ്പതാ|ഒൻപതാ പത്താ', Arab: 'پہل|پهري دوسر|ٻي|ٻئي تیسر|ٽي چوتھ|چوٿ پانچو|پنجي چھٹ|ڇهي ساتو|ستي آٹھو|اٺي نوی|نائي دسو|ڏهي',
}
/** Whether the number of an English ordinal (`2nd`) stands in the text as a word. */
const inWords = (script, en, s, n) => { const forms = new RegExp(`(?<![\\d.])${n}(?:st|nd|rd|th)\\b`).test(en) && ORDINALS[script]?.split(' ')[n - 1]; return !!forms && forms.normalize('NFC').split('|').some((w) => s.normalize('NFC').includes(w)) }
/** What a list has more than another, each as often as it stands there. */
const more = (a, b) => { const rest = [...b]; return a.filter((n) => { const at = rest.indexOf(n); if (at < 0) return true; rest.splice(at, 1); return false }) }
/** Without what stands on the object itself: capitals with a number as the English has them (ANNO 1637, TS1123), and quotations with no letter of the language. Their digits stay as they are there. */
const withoutInscriptions = (script, en, s) => (en.match(/\p{Lu}[\p{Lu}. ]*\d+/gu) ?? []).reduce((t, i) => t.replaceAll(i, ' '), s).replace(/“[^”]*”|‘[^’]*’|«[^»]*»|"[^"]*"/g, (q) => (letterOf('Script', script).test(q.replace(/\p{Nd}/gu, '')) ? q : ' '))
/** Latin letters are allowed in brackets, in quotation marks and in capitals, and only if the English has them too. */
const bare = (s) => s.replace(/\([^()]*\)|“[^”]*”|‘[^’]*’|«[^»]*»|"[^"]*"/g, ' '), latin = (s) => s.match(/\p{Script=Latin}[\p{Script=Latin}\p{M}'’-]*/gu) ?? []

const kept = new Map(), letterOf = (kind, script) => { const k = `${kind}=${script}`; if (!kept.has(k)) kept.set(k, new RegExp(`\\p{${k}}`, 'u')); return kept.get(k) }

/** What is wrong with one text, or nothing. */
export function faults(lang, en, s) {
  if (typeof s !== 'string' || !s.trim()) return ['empty']
  const [script, zero] = SCRIPT[lang], out = [], own = letterOf('Script', script).test(s)
  if (s !== s.trim() || /\s{2}/.test(s)) out.push('spaces too many')
  if (s.split('\n').length > en.split('\n').length) out.push('line breaks that the English has not')
  const was = numbers(en), is = numbers(s); if (more(is, was).length || more(was, is).some((n) => !inWords(script, en, s, n))) out.push(`numbers ${was.join(' ') || 'none'} became ${is.join(' ') || 'none'}`)
  if (/\p{L}/u.test(en) && !own) out.push('nothing in the script of the language')
  const foreign = [...s].filter((c) => /\p{L}/u.test(c) && !/\p{Script=Latin}|\p{Script=Common}|\p{Script=Inherited}/u.test(c) && !letterOf('Script_Extensions', script).test(c) && !en.includes(c)); if (foreign.length) out.push(`letters of another script: ${[...new Set(foreign)].join('')}`)
  const known = new Set(latin(en).map((w) => w.toLowerCase())), left = latin(bare(s)).filter((w) => !/^\p{Lu}+$/u.test(w)), added = latin(s).filter((w) => !known.has(w.toLowerCase()))
  if (left.length) out.push(`left in Latin letters: ${left.join(' ')}`); if (added.length) out.push(`Latin letters that the English has not: ${added.join(' ')}`)
  const digits = [...withoutInscriptions(script, en, s)].filter((c) => /\p{Nd}/u.test(c)), first = zero ?? 0x30; if (digits.some((c) => c.codePointAt(0) < first || c.codePointAt(0) > first + 9)) out.push(`digits of another script: this language writes ${String.fromCodePoint(first, first + 1, first + 2)}`)
  if (/[<>{}]/.test(s)) out.push('a tag or a brace')
  return out
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const [lang, ...files] = process.argv.slice(2); if (!SCRIPT[lang] || !files.length) { console.log('node check.mjs <language> <file.json> [more files …]'); process.exit(1) }
  const all = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'labels.json'), 'utf8')), given = Object.assign({}, ...files.map((f) => JSON.parse(fs.readFileSync(f, 'utf8'))))
  const wrong = Object.entries(given).flatMap(([k, s]) => (all[k] ? faults(lang, all[k].en, s).map((w) => `${k}: ${w}`) : [`${k}: no such key`])), left = Object.keys(all).filter((k) => !(k in given))
  console.log(wrong.join('\n') || 'no faults'); console.log(`${lang}: ${Object.keys(given).length} texts, ${wrong.length} faults, ${left.length} of ${Object.keys(all).length} still to do${left.length && left.length < 12 ? `: ${left.join(' ')}` : ''}`); process.exit(wrong.length ? 1 : 0)
}
