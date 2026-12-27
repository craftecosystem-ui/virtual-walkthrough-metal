/** Counts the works of outbox/9/design/works.json and writes the counts between the marks in README.md and docs/. `--check` only compares. */
import fs from 'node:fs'
const root = new URL('../../', import.meta.url), read = (f) => fs.readFileSync(new URL(f, root), 'utf8').replace(/\r\n/g, '\n')
const { works, totals } = JSON.parse(read('outbox/9/design/works.json')), rows = works.filter((w) => !w.part_of && !w.held && w.scan !== false && w.files?.near), list = [...new Map(rows.map((w) => [w.id, w])).values()] // a work whose files are still to come, that is held back, or that is no scan but a computer model, is not counted, and one that lies in two rooms counts once; small coins have no far shape and count all the same
const NAMES = { copper: 'Copper Bell', bronze: 'Bronze Bell', brass: 'Brass Bell', thread: 'Thread Bell', iron: 'Iron Bell', bidri: 'Bidri Bell', silver: 'Silver Bell', gold: 'Gold Bell', lamp: 'Lamp', crown: 'The Dancer, crown', house: 'House', market: 'Market', field: 'Field', fire: 'Fire', body: 'Body', sky: 'Sky', voice: 'Voice', round: 'Round', lip: 'Lip' }
const free = (w) => w.licence.startsWith('CC0'), by = (w) => w.licence === 'CC BY 4.0', mark = (w) => w.licence === 'Public domain', odd = list.filter((w) => !free(w) && !by(w) && !mark(w))
if (odd.length) throw new Error(`another licence: ${odd.map((w) => `${w.id} ${w.licence}`).join(', ')}`)
const row = (...c) => `| ${c.join(' | ')} |`, n = (v) => Math.round(v).toLocaleString('en'), cell = (s) => String(s).replace(/\|/g, '/').trim()
const holders = Map.groupBy(list.filter((w) => w.holder && !/not named|not told/i.test(w.holder)), (w) => w.holder), most = [...holders].sort((a, b) => b[1].length - a[1].length).slice(0, 3)
const parts = {
  readme: [`The list has **${list.length} works** from ${holders.size} named holders: ${list.filter(free).length} under CC0 1.0, ${list.filter(by).length} under CC BY 4.0 and ${list.filter(mark).length} marked as public domain by their museum.`, `Most come from ${most.slice(0, 2).map(([h, w]) => `the ${h.replace(/^The /, "")} (${w.length})`).join(', ')} and the ${most[2][0].replace(/^The /, "")} (${most[2][1].length}).`].join('\n'),
  count: [row('Room', 'Works', 'CC0 1.0', 'CC BY 4.0', 'Public domain', 'Sacred'), '|---|---:|---:|---:|---:|---:|', ...Object.entries(NAMES).map(([k, name]) => { const q = rows.filter((w) => w.room === k); return row(name, q.length, q.filter(free).length, q.filter(by).length, q.filter(mark).length, q.filter((w) => w.sacred).length) }), row('**All**', `**${list.length}**`, `**${list.filter(free).length}**`, `**${list.filter(by).length}**`, `**${list.filter(mark).length}**`, `**${list.filter((w) => w.sacred).length}**`), ...(rows.length > list.length ? ['', `Works that lie in two rooms: ${rows.length - list.length}. They stand in the row of each room and count once in all.`] : [])].join('\n'),
  by: [row('Where', 'Work', 'Author of the scan', 'Holder'), '|---|---|---|---|', ...list.filter(by).map((w) => row(NAMES[w.room], `[${cell(w.title)}](${w.link})`, cell(w.author), cell(w.holder ?? 'not told')))].join('\n'),
  weight: [row('Shape of a work', 'Triangles on average', 'All works together'), '|---|---:|---:|', ...[['far', 'From afar'], ['near', 'From near'], ['full', 'Right before the eyes']].map(([k, name]) => row(name, n(totals[k].triangles / totals[k].works), `${n(totals[k].bytes / 1e6)} MB`))].join('\n'),
}
if (totals.near.works !== list.length) throw new Error(`the totals say ${totals.near.works} works, the list has ${list.length}`)
for (const f of ['README.md', 'docs/WORKS-AND-LICENCES.md', 'docs/BUDGETS.md']) {
  const old = read(f), now = old.replace(/<!-- works:(\w+) -->\n[\s\S]*?<!-- \/works:\1 -->/g, (_, k) => `<!-- works:${k} -->\n\n${parts[k]}\n\n<!-- /works:${k} -->`)
  if (now === old) continue
  if (process.argv.includes('--check')) { console.error(`${f} is behind works.json: node docs/tools/works.mjs`); process.exitCode = 1 } else { fs.writeFileSync(new URL(f, root), now); console.log(`${f} written`) }
}
