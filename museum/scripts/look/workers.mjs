/** Does the second kind of worker in one page answer as itself? The kinds are read from the build; each opening is a new window that has nothing kept.
 *    node scripts/look/workers.mjs <address of the site> <folder of the build, .next/static> [openings] */
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import { ownAddress } from '../../src/admin/pipeline/ownWorkers.ts'

const [base, dir, times = '20'] = process.argv.slice(2), files = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(dir, f), 'utf8'))
const kinds = {}; for (const t of files) for (const [, start, l] of t.matchAll(/\.f\("(static\/chunks\/turbopack-worker-[^"]+)",\[([^\]]*)\]/g)) { const own = JSON.parse(`[${l}]`), text = own.map((f) => fs.readFileSync(path.join(dir, f.replace(/^static\//, '')), 'utf8')).join(''), name = /"tile"/.test(text) && /credits|"ack"/.test(text) ? 'tiles' : /"log"/.test(text) ? 'scan' : 'light'; kinds[name] = `${base}/_next/${start}#params=${encodeURIComponent(JSON.stringify([own.map((f) => `/_next/${f}`).reverse(), '', '/_next/']))}` }
console.log('kinds in the build:', Object.keys(kinds).join(', ')); if (!kinds.tiles || !kinds.scan) { console.log('WRONG the two kinds of the admin are not found'); process.exit(1) }
const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--mute-audio'] })
/** Asks the one kind, waits until it has answered, then the other. Each question is one that only its own kind answers so. */
const ask = async (order, own) => {
  const c = await b.createBrowserContext(), p = await c.newPage(); await p.goto(`${base}/guide`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  const said = await p.evaluate(async (l) => { const out = []; for (const [name, address] of l) { const w = new Worker(address), k = new OffscreenCanvas(32, 32); k.getContext('2d').fillRect(0, 0, 9, 9); const file = await k.convertToBlob(); out.push(await new Promise((done) => { const bell = setTimeout(() => done('nothing'), 6000), told = (x) => { clearTimeout(bell); done(x) }; w.onerror = (e) => told(`broke ${e.message}`); w.onmessage = ({ data }) => told(name === 'tiles' ? (data.type === 'info' ? 'as asked' : JSON.stringify(data).slice(0, 80)) : data.type === 'error' || data.type === 'log' ? 'as asked' : JSON.stringify(data).slice(0, 80)); w.postMessage(name === 'tiles' ? { type: 'start', file, options: { tileSize: 254, overlap: 1, format: 'jpg', quality: 0.8 } } : { type: 'ack', n: 1 }) })) } return out }, order.map((n) => [n, own ? String(ownAddress(kinds[n])) : kinds[n]]))
  await c.close(); return said
}
let bad = 0; for (const own of [true, false]) for (const order of [['tiles', 'scan'], ['scan', 'tiles']]) { let right = 0; const wrong = new Map(); for (let k = 0; k < +times; k++) { const l = await ask(order, own); if (l.every((q) => q === 'as asked')) right++; else wrong.set(l.join(' / '), (wrong.get(l.join(' / ')) ?? 0) + 1) } if (own && right < +times) bad++; console.log(`${own ? 'own addresses' : 'as the build has them'}: ${order.join(' then ')}: ${right} of ${times} as asked`, [...wrong].map(([q, n]) => `${n} × ${q}`).join('; ')) }
await b.close(); console.log(bad ? 'WRONG' : 'ok'); process.exit(bad)
