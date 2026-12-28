/** Counts what the museum shows, from its own list (museum/src/metal/world/collection.json), and writes the counts and the credits between the marks in README.md and docs/. The weights come from outbox/9/design/works.json. `--check` only compares. */
import fs from 'node:fs'
const root = new URL('../../', import.meta.url), read = (f) => fs.readFileSync(new URL(f, root), 'utf8').replace(/\r\n/g, '\n')
const { totals } = JSON.parse(read('outbox/9/design/works.json')), waiting = new Set(JSON.parse(read('museum/src/metal/content/waiting.json'))), list = JSON.parse(read('museum/src/metal/world/collection.json')).filter((w) => !w.held && !waiting.has(w.id))
const source = read('museum/src/metal/world/collection.ts'), NATURE = new Set([.../NATURE[^=]*= \[([^\]]*)\]/.exec(source)[1].matchAll(/'([^']+)'/g)].map((m) => m[1])) // made by nature and not by hand; counted apart, as on the home page
const NAMES = { copper: 'Copper Bell', bronze: 'Bronze Bell', brass: 'Brass Bell', thread: 'Thread Bell', iron: 'Iron Bell', bidri: 'Bidri Bell', silver: 'Silver Bell', gold: 'Gold Bell', round: 'Round', hold: 'The Hold', lip: 'Lip', fire: 'Fire', house: 'House', market: 'Market', field: 'Field', voice: 'Voice', body: 'Body', sky: 'Sky', lamp: 'Lamp', crown: 'The Dancer, crown' }
const room = (w) => { const r = w.slot.split('-')[0]; return r === 'making' ? 'fire' : r }, free = (w) => w.license === 'CC0', by = (w) => w.license === 'CC BY 4.0', mark = (w) => w.license === 'Public domain', lent = (w) => w.license === 'Shown by permission of the owner'
const odd = list.filter((w) => !NAMES[room(w)] || !(free(w) || by(w) || mark(w) || lent(w)))
if (odd.length) throw new Error(`another room or licence: ${odd.map((w) => `${w.id} ${w.slot} ${w.license}`).join(', ')}`)
const row = (...c) => `| ${c.join(' | ')} |`, n = (v) => Math.round(v).toLocaleString('en'), cell = (s) => String(s).replace(/\|/g, '/').trim(), natural = list.filter((w) => NATURE.has(w.id)).length
const credit = (w) => { const m = /^(.*?)\. 3D model: (.*), CC BY 4\.0/.exec(w.credit); if (!m) throw new Error(`no author read for ${w.id}: ${w.credit}`); return { holder: m[1], author: m[2] } }
const line = (name, q) => [name, q.length, q.filter(free).length, q.filter(by).length, q.filter(mark).length, q.filter(lent).length, q.filter((w) => w.sacred).length]
const parts = {
  readme: [`The museum shows **${list.length} works**: ${list.length - natural} made by people and ${natural} pieces of ore, native metal and meteorite, which nature made.`, `${list.filter(free).length} are under CC0 1.0 and ${list.filter(by).length} under CC BY 4.0, ${list.filter(mark).length} are marked as public domain by their museum, and ${list.filter(lent).length} is shown by permission of its owner.`].join('\n'),
  count: [row('Room', 'Works', 'CC0 1.0', 'CC BY 4.0', 'Public domain', 'By permission', 'Sacred'), '|---|---:|---:|---:|---:|---:|---:|', ...Object.entries(NAMES).map(([k, name]) => row(...line(name, list.filter((w) => room(w) === k)))), row(...line('All', list).map((v) => `**${v}**`))].join('\n'),
  by: [row('Where', 'Work', 'Author of the scan', 'Holder, number'), '|---|---|---|---|', ...list.filter(by).map((w) => { const c = credit(w); return row(NAMES[room(w)], `[${cell(w.title)}](${w.source})`, cell(c.author), cell(c.holder)) })].join('\n'),
  weight: [row('Shape of a work', 'Triangles on average', `The ${totals.near.works} works of the design list together`), '|---|---:|---:|', ...[['far', 'From afar'], ['near', 'From near'], ['full', 'Right before the eyes']].map(([k, name]) => row(name, n(totals[k].triangles / totals[k].works), `${n(totals[k].bytes / 1e6)} MB`))].join('\n'),
}
for (const f of ['README.md', 'docs/WORKS-AND-LICENCES.md', 'docs/BUDGETS.md']) {
  const old = read(f), now = old.replace(/<!-- works:(\w+) -->\n[\s\S]*?<!-- \/works:\1 -->/g, (_, k) => `<!-- works:${k} -->\n\n${parts[k]}\n\n<!-- /works:${k} -->`)
  if (now === old) continue
  if (process.argv.includes('--check')) { console.error(`${f} is behind works.json: node docs/tools/works.mjs`); process.exitCode = 1 } else { fs.writeFileSync(new URL(f, root), now); console.log(`${f} written`) }
}
