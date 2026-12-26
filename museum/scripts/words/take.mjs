import fs from 'node:fs'

const [, , lang, from] = process.argv, ROOT = new URL('../../', import.meta.url), at = (p) => new URL(p, ROOT)
if (!['hi', 'bn'].includes(lang) || !from) { console.log('node scripts/words/take.mjs <hi|bn> <words.hi.json>'); process.exit(1) }
const lines = (file, pad) => [...fs.readFileSync(at(file), 'utf8').matchAll(new RegExp(`^${pad}'([^']+)': (.+?),?$`, 'gm'))].map((m) => [m[1], m[2]])
const quote = (s) => (s.includes("'") || s.includes('\n') ? JSON.stringify(s) : `'${s.replaceAll('\\', '\\\\')}'`)
const plain = (s) => (s[0] === '"' ? JSON.parse(s) : s.slice(1, -1).replaceAll("\\'", "'").replaceAll('\\\\', '\\'))
const braces = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join(' '), keysIn = (s) => (s.match(/\[[A-Z][\w ]*\]/g) ?? []).sort().join(' ')
const given = JSON.parse(fs.readFileSync(from, 'utf8')), wrong = []
const EN = new Map(lines('src/metal/i18n/en.ts', '  ').map(([k, v]) => [k, plain(v)])), MAP = new Map(lines('src/metal/ui/Map.en.ts', '  ').map(([k, v]) => [k, plain(v)]))
const same = (k, en, s) => { if (typeof s !== 'string' || !s.trim()) wrong.push(`${k}: empty`); else if (braces(en) !== braces(s)) wrong.push(`${k}: ${braces(en)} became ${braces(s)}`); else if (keysIn(en) !== keysIn(s)) wrong.push(`${k}: ${keysIn(en)} became ${keysIn(s)}`) }
const file = `src/metal/i18n/${lang}.ts`, have = new Map(lines(file, '    ')), mapFile = `src/metal/ui/Map.${lang}.ts`
for (const [k, v] of Object.entries(given.text ?? {})) { const s = typeof v === 'string' ? v : v?.[lang]; if (!EN.has(k)) { wrong.push(`${k}: not a key`); continue } same(k, EN.get(k), s); have.set(k, quote(s ?? '')) }
let map = fs.readFileSync(at(mapFile), 'utf8')
for (const [k, v] of Object.entries(given.map ?? {})) { const s = typeof v === 'string' ? v : v?.[lang]; if (!MAP.has(k)) { wrong.push(`${k}: not a key of the map`); continue } same(k, MAP.get(k), s); map = map.replace(new RegExp(`^  '${k.replaceAll('.', '\\.')}': .+$`, 'm'), () => `  '${k}': ${quote(s)},`) }
const rooms = Object.entries(given.rooms ?? {}).map(([id, r]) => { for (const p of ['name', 'line', 'about']) if (!r[p]?.trim?.()) wrong.push(`${id}.${p}: empty`); return `    ${id}: { name: ${quote(r.name)}, line: ${quote(r.line)}, about: ${quote(r.about)} },` })
const film = Object.entries(given.film ?? {}).map(([en, s]) => `    ${quote(en)}: ${quote(s)},`)
if (wrong.length) { console.log(wrong.join('\n')); process.exit(1) }
const now = fs.readFileSync(at(file), 'utf8'), block = (name) => now.match(new RegExp(`^  ${name}: \\{\\n([\\s\\S]*?)^  \\},$`, 'm'))?.[1].trimEnd().split('\n').filter(Boolean) ?? []
const text = [...EN.keys()].filter((k) => have.has(k)).map((k) => `    '${k}': ${have.get(k)},`), put = (name, l) => (l.length ? `  ${name}: {\n${l.join('\n')}\n  },` : `  ${name}: {},`)
fs.writeFileSync(at(file), `import { MAP_WORDS } from '../ui/Map.${lang}'\nimport type { Words } from './core'\n\nexport const ${lang}: Words = {\n  text: {\n    ...MAP_WORDS,\n${text.join('\n')}\n  },\n${put('rooms', rooms.length ? rooms : block('rooms'))}\n${put('stations', block('stations'))}\n${put('film', film.length ? film : block('film'))}\n${put('works', block('works'))}\n}\n`)
fs.writeFileSync(at(mapFile), map)
console.log(`${lang}: ${text.length} of ${EN.size} words, ${rooms.length} rooms, ${film.length} lines of the arrival`)
const left = [...EN.keys()].filter((k) => !have.has(k)); if (left.length) console.log(`still English: ${left.length}: ${left.slice(0, 12).join(' ')}${left.length > 12 ? ' …' : ''}`)
