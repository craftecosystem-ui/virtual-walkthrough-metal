/**
 * One part of the pack to read and translate, about 9,000 characters of English: key, field, English, what it stands on, and how Hindi or Bengali says it.
 *   node part.mjs                 how many parts there are
 *   node part.mjs <n> [hi|bn]     part n
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const all = Object.entries(JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'labels.json'), 'utf8'))), parts = [[]]; let n = 0
for (const e of all) { if (n + e[1].en.length > 9000 && n) { parts.push([]); n = 0 } parts.at(-1).push(e); n += e[1].en.length + 12 }
const [at, near] = process.argv.slice(2), part = parts[at - 1]
if (!part) console.log(`${all.length} texts in ${parts.length} parts`)
else console.log(part.map(([k, q]) => `${k} [${q.field}] ${q.en}\n   on: ${q.about}${near && q[near] ? `\n   ${near}: ${q[near]}` : ''}`).join('\n'))
