/**
 * What another hour costs a visitor: for each room the files of the evening that an hour replaces, against its own. Read from the heads of the packed files.
 *   node scripts/look/weights.mjs
 * Whole files, then without their finest level (and without two), for the machines that are given smaller ones. Memory: what the levels take once they are unpacked.
 */
import fs from 'node:fs'
const { rooms } = JSON.parse(fs.readFileSync('public/rooms/index.json', 'utf8')), mb = (n) => (n / 1048576).toFixed(1)
/** [bytes to fetch, bytes in memory] of the levels from `skip` on. A file has two or more levels or is taken whole. */
const weigh = (url, skip) => {
  const file = `public${url}`, f = fs.openSync(file, 'r'), head = Buffer.alloc(80); fs.readSync(f, head, 0, 80, 0); const n = Math.max(1, head.readUInt32LE(40)), table = Buffer.alloc(24 * n); fs.readSync(f, table, 0, table.length, 80); fs.closeSync(f)
  let fetched = 0, held = 0; for (let k = Math.min(skip, n - 1); k < n; k++) { fetched += Number(table.readBigUInt64LE(24 * k + 8)); held += Number(table.readBigUInt64LE(24 * k + 16)) } return [fetched, held]
}
const add = (urls, skip) => urls.reduce((s, u) => { const [a, b] = weigh(u, skip); return [s[0] + a, s[1] + b] }, [0, 0])
for (const [skip, name] of [[0, 'whole'], [1, 'without the finest level'], [2, 'without the two finest']]) {
  console.log(`\n### ${name}\n\n| Room | Hour | Pictures | Evening, MB to fetch | The hour's, MB to fetch | Evening, MB in memory | The hour's, MB in memory |\n|---|---|---|---|---|---|---|`); const all = {}
  for (const [id, r] of Object.entries(rooms)) for (const [h, m] of Object.entries(r.hours ?? {})) {
    const was = add(Object.keys(m), skip), own = add(Object.values(m), skip), t = (all[h] ??= [0, 0, 0, 0, 0]); [Object.keys(m).length, was[0], own[0], was[1], own[1]].forEach((x, k) => { t[k] += x })
    console.log(`| ${id} | ${h} | ${Object.keys(m).length} | ${mb(was[0])} | ${mb(own[0])} | ${mb(was[1])} | ${mb(own[1])} |`)
  }
  for (const [h, t] of Object.entries(all)) console.log(`| **all** | ${h} | ${t[0]} | ${mb(t[1])} | ${mb(t[2])} | ${mb(t[3])} | ${mb(t[4])} |`)
}
